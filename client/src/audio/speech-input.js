// Reconhecimento de fala contínuo (Web Speech API, pt-BR). Só funciona bem no Chrome e no Edge.
// Cada frase final vira um callback onPhrase(texto).
export function createSpeechInput({ onPhrase, onState }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const api = {
    supported: !!SR,
    state: SR ? 'parado' : 'sem suporte',
    muted: false,
    start,
    pause,
    resume,
    setMuted,
  };
  if (!SR) return api;

  const rec = new SR();
  rec.lang = 'pt-BR';
  rec.continuous = true;
  rec.interimResults = false;
  rec.maxAlternatives = 1;

  let wanted = false; // queremos ouvir?
  let paused = false; // pausado enquanto o fantasma fala
  let running = false;

  const setState = (s) => {
    api.state = s;
    onState?.(s);
  };

  rec.onstart = () => {
    running = true;
    setState('ouvindo');
  };
  rec.onend = () => {
    running = false;
    // O Chrome encerra sozinho depois de um tempo em silêncio: reinicia.
    if (wanted && !paused && !api.muted) setTimeout(tryStart, 250);
    else setState(api.muted ? 'mudo' : paused ? 'pausado' : 'parado');
  };
  rec.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      wanted = false;
      setState('microfone negado');
    } else if (e.error !== 'no-speech' && e.error !== 'aborted') {
      console.warn('[fala] erro', e.error);
    }
  };
  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) {
        const text = r[0].transcript.trim();
        if (text) onPhrase?.(text);
      }
    }
  };

  function tryStart() {
    if (running || !wanted || paused || api.muted) return;
    try {
      rec.start();
    } catch {
      /* já iniciado */
    }
  }
  function start() {
    wanted = true;
    tryStart();
  }
  function pause() {
    paused = true;
    if (running) rec.abort();
  }
  function resume() {
    paused = false;
    tryStart();
  }
  function setMuted(m) {
    api.muted = m;
    if (m && running) rec.abort();
    else if (!m) tryStart();
    setState(m ? 'mudo' : running ? 'ouvindo' : 'parado');
  }
  return api;
}
