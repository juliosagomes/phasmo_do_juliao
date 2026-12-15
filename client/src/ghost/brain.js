// Cérebro do fantasma (só roda no host). Decide QUANDO chamar a LLM e monta o pedido.
// O que fazer com a resposta é problema do motor (engine.js) e do host (host.js).
import { WORKER_URL, BAL } from '../config.js';

export class GhostBrain {
  /**
   * @param {object} o
   * @param {string} o.sala código da sala
   * @param {object} o.ficha ficha secreta
   * @param {() => object} o.getEstado estado resumido do jogo
   * @param {(resp: object, gatilho: string) => void} o.onResponse
   * @param {(msg: string) => void} o.onLog
   */
  constructor({ sala, ficha, getEstado, onResponse, onLog, fetchImpl }) {
    this.sala = sala;
    this.ficha = ficha;
    this.getEstado = getEstado;
    this.onResponse = onResponse;
    this.onLog = onLog || (() => {});
    this.fetch = fetchImpl || ((...a) => fetch(...a));
    this.history = []; // { quem, comodo, texto, alto, at, alvo }
    this.inFlight = false;
    this.pending = false; // chegou fala enquanto esperava resposta
    this.debounce = null;
    this.lastCallAt = performance.now();
    this.backoffUntil = 0;
    this.stats = { chamadas: 0, erros: 0, ultimoUso: null, modo: '?' };
    this.enabled = true;
  }

  // Um jogador falou algo que o fantasma consegue ouvir.
  hear({ quem, comodo, texto, alto }) {
    this._push({ quem, comodo, texto, alto: !!alto });
    if (this.inFlight) {
      this.pending = true;
      return;
    }
    clearTimeout(this.debounce);
    this.debounce = setTimeout(() => this.call('fala'), BAL.speechDebounceMs);
  }

  // O que o próprio fantasma disse também entra no histórico.
  said(texto, alvo = null) {
    this._push({ quem: 'Fantasma', texto, alvo });
  }

  _push(item) {
    this.history.push({ ...item, at: performance.now() });
    if (this.history.length > 10) this.history.splice(0, this.history.length - 10);
  }

  // Chamado pelo loop do host. Dispara o tick de silêncio.
  update() {
    if (!this.enabled || this.inFlight || this.debounce) return;
    if (performance.now() - this.lastCallAt >= BAL.thinkTickSecs * 1000) this.call('silencio');
  }

  async call(gatilho) {
    clearTimeout(this.debounce);
    this.debounce = null;
    const now = performance.now();
    if (!this.enabled) return;
    if (this.inFlight) {
      this.pending = true;
      return;
    }
    if (now < this.backoffUntil || now - this.lastCallAt < BAL.minCallGapMs) {
      // cedo demais: tenta de novo daqui a pouco
      this.debounce = setTimeout(() => this.call(gatilho), Math.max(this.backoffUntil - now, BAL.minCallGapMs - (now - this.lastCallAt), 300));
      return;
    }
    this.inFlight = true;
    this.lastCallAt = now;
    this.stats.chamadas++;
    const body = {
      sala: this.sala,
      ficha: this.ficha,
      gatilho,
      estado: this.getEstado(),
      falas: this.history.map((h) => ({
        quem: h.quem,
        comodo: h.comodo,
        texto: h.texto,
        alto: h.alto,
        alvo: h.alvo,
        ha_s: Math.round((now - h.at) / 1000),
      })),
    };
    try {
      const r = await this.fetch(`${WORKER_URL}/ghost/think`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (r.status === 429) {
        this.backoffUntil = performance.now() + 10_000;
        throw new Error('limite de requisições (429), esperando 10 s');
      }
      const data = await r.json().catch(() => null);
      if (!r.ok) throw new Error(`Worker respondeu ${r.status}: ${data?.erro || ''}`);
      this.stats.ultimoUso = data?.uso || null;
      this.stats.modo = data?.modo || '?';
      this.onResponse(data, gatilho);
    } catch (err) {
      this.stats.erros++;
      this.onLog(`erro no cérebro: ${err.message}`);
    } finally {
      this.inFlight = false;
      this.lastCallAt = performance.now();
      if (this.pending) {
        this.pending = false;
        this.debounce = setTimeout(() => this.call('fala'), BAL.speechDebounceMs);
      }
    }
  }

  stop() {
    this.enabled = false;
    clearTimeout(this.debounce);
  }
}

export async function createFicha(sala) {
  const r = await fetch(`${WORKER_URL}/ghost/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sala }),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data?.ficha) throw new Error(data?.erro || `Worker respondeu ${r.status}`);
  return data;
}

export async function workerHealth() {
  try {
    const r = await fetch(`${WORKER_URL}/health`);
    return await r.json();
  } catch {
    return null;
  }
}
