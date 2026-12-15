// Voz do fantasma. Hoje usa speechSynthesis do navegador; a interface já prevê um TTS externo
// (que devolve áudio de verdade e permite aplicar efeitos com Web Audio).
import { setWhisperLayer } from './ambience.js';

/**
 * Interface comum:
 *   speak(texto, { volume 0..1, whisper bool, genero 'feminino'|'masculino' }) -> Promise<void>
 *   onStart(fn), onEnd(fn): usados para pausar o reconhecimento de fala enquanto o fantasma fala.
 */
class BaseVoice {
  constructor() {
    this._start = [];
    this._end = [];
  }
  onStart(fn) { this._start.push(fn); }
  onEnd(fn) { this._end.push(fn); }
  _emitStart() { for (const f of this._start) f(); }
  _emitEnd() { for (const f of this._end) f(); }
}

const FEMALE = /maria|francisca|thalita|luciana|vitoria|google português|feminin|female/i;
const MALE = /daniel|antonio|ant[oô]nio|donato|fabio|felipe|ricardo|masculin|male/i;

export class WebSpeechVoice extends BaseVoice {
  constructor() {
    super();
    this.voices = [];
    const load = () => {
      this.voices = speechSynthesis.getVoices().filter((v) => /^pt(-|_)?BR/i.test(v.lang) || /^pt/i.test(v.lang));
    };
    load();
    speechSynthesis.addEventListener?.('voiceschanged', load);
  }

  pickVoice(genero) {
    const br = this.voices.filter((v) => /BR/i.test(v.lang));
    const pool = br.length ? br : this.voices;
    const re = genero === 'feminino' ? FEMALE : MALE;
    return pool.find((v) => re.test(v.name)) || pool[0] || null;
  }

  speak(text, { volume = 1, whisper = false, genero = 'masculino' } = {}) {
    if (!('speechSynthesis' in window) || !text) return Promise.resolve();
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'pt-BR';
      const v = this.pickVoice(genero);
      if (v) u.voice = v;
      const fem = genero === 'feminino';
      u.pitch = whisper ? (fem ? 0.6 : 0.3) : fem ? 0.45 : 0.05;
      u.rate = whisper ? 0.65 : 0.72;
      u.volume = Math.max(0, Math.min(1, volume * (whisper ? 0.6 : 1)));
      const layerVol = whisper ? 1.6 : volume;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        setWhisperLayer(false);
        this._emitEnd();
        resolve();
      };
      u.onstart = () => setWhisperLayer(true, layerVol);
      u.onend = finish;
      u.onerror = finish;
      // segurança: o Chrome às vezes não dispara onend
      setTimeout(finish, 2500 + text.length * 160);
      this._emitStart();
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    });
  }
}

// Esqueleto do modo com TTS externo. Plano: POST {WORKER_URL}/ghost/tts com { texto, genero }
// recebe audio/mpeg, decodifica com AudioContext.decodeAudioData e toca por uma cadeia de efeitos
// (pitch shift, reverb com ConvolverNode, distorção leve, panner posicional).
// A rota no Worker já existe e hoje responde 501.
export class ExternalTtsVoice extends BaseVoice {
  constructor(workerUrl) {
    super();
    this.workerUrl = workerUrl;
  }
  async speak() {
    throw new Error('TTS externo ainda não implementado');
  }
}

export function createGhostVoice(kind = 'webspeech', opts = {}) {
  if (kind === 'externo') return new ExternalTtsVoice(opts.workerUrl);
  return new WebSpeechVoice();
}
