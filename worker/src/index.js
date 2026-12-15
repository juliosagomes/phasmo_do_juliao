import { isRoomCode } from '../../shared/game-defs.js';
import { isValidFicha } from './schemas.js';
import { createGhost, thinkGhost, describeMode, classifyError } from './ghost.js';
import { mockFicha, mockThink } from './mock.js';

const MAX_BODY = 16 * 1024; // 16 KB bastam para estado + 10 falas
const LOCAL_LIMIT = { limit: 20, windowMs: 60_000 };
const localHits = new Map(); // reserva, caso o binding de rate limit não exista

export function isAllowedOrigin(origin, env) {
  if (!origin) return false;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  const list = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const allowed of list) {
    if (origin === allowed) return true;
    // Libera também as prévias do Pages: https://<hash>.phasmo-do-juliao.pages.dev
    const host = allowed.replace(/^https:\/\//, '');
    if (host.endsWith('.pages.dev') && origin.startsWith('https://') && origin.endsWith('.' + host)) return true;
  }
  return false;
}

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...(origin ? cors(origin) : {}) },
  });
}

async function rateLimited(env, sala) {
  if (env.RATE_LIMITER?.limit) {
    const { success } = await env.RATE_LIMITER.limit({ key: sala });
    return !success;
  }
  const now = Date.now();
  const hits = (localHits.get(sala) || []).filter((t) => now - t < LOCAL_LIMIT.windowMs);
  hits.push(now);
  localHits.set(sala, hits);
  return hits.length > LOCAL_LIMIT.limit;
}

async function readBody(request) {
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > MAX_BODY) return { error: 'corpo grande demais', status: 413 };
  const text = await request.text();
  if (text.length > MAX_BODY) return { error: 'corpo grande demais', status: 413 };
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { error: 'JSON inválido', status: 400 };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    const allowed = isAllowedOrigin(origin, env) ? origin : null;
    const modo = describeMode(env);
    const mock = modo.modo === 'teste';

    if (request.method === 'OPTIONS') {
      return allowed ? new Response(null, { status: 204, headers: cors(allowed) }) : new Response(null, { status: 403 });
    }
    if (url.pathname === '/health') {
      return json({ ok: true, ...modo }, 200, allowed);
    }
    if (request.method !== 'POST') return json({ erro: 'rota não encontrada' }, 404, allowed);
    if (!allowed) return json({ erro: 'origem não permitida' }, 403, null);

    const { body, error, status } = await readBody(request);
    if (error) return json({ erro: error }, status, allowed);
    if (!isRoomCode(body?.sala)) return json({ erro: 'código de sala inválido' }, 400, allowed);
    if (await rateLimited(env, body.sala)) {
      console.log(`[limite] sala=${body.sala} passou de 20 req/min`);
      return json({ erro: 'muitas requisições, espere um pouco' }, 429, allowed);
    }

    try {
      if (url.pathname === '/ghost/create') {
        if (mock) return json({ ficha: mockFicha(), modo: 'teste' }, 200, allowed);
        const { ficha, uso } = await createGhost(env, body.sala);
        return json({ ficha, uso, modo: modo.modo }, 200, allowed);
      }

      if (url.pathname === '/ghost/think') {
        if (!isValidFicha(body.ficha)) return json({ erro: 'ficha inválida' }, 400, allowed);
        if (mock) return json({ ...mockThink(body), modo: 'teste' }, 200, allowed);
        const r = await thinkGhost(env, body);
        return json({ ...r, modo: modo.modo }, 200, allowed);
      }

      // Reservado para o TTS externo (voz com áudio de verdade). Ainda não implementado.
      if (url.pathname === '/ghost/tts') {
        return json({ erro: 'TTS externo ainda não implementado' }, 501, allowed);
      }

      return json({ erro: 'rota não encontrada' }, 404, allowed);
    } catch (err) {
      const kind = classifyError(env, err);
      if (kind === 'ocupado') {
        console.log(`[${modo.modo}] limite de uso da API atingido`);
        return json({ erro: 'API ocupada' }, 503, allowed);
      }
      if (kind === 'chave') {
        console.log(`[${modo.modo}] chave da API inválida: ${err.message}`);
        return json({ erro: 'chave da API inválida no Worker' }, 500, allowed);
      }
      if (kind === 'api') {
        console.log(`[${modo.modo}] erro: ${err.message}`);
        return json({ erro: 'erro na API' }, 502, allowed);
      }
      console.log('[worker] erro:', err?.message || err);
      return json({ erro: 'erro interno' }, 500, allowed);
    }
  },
};
