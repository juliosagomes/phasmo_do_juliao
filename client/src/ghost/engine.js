// Motor de regras do fantasma. A LLM só propõe; aqui se decide o que acontece.
// Funções puras: recebem o contexto e devolvem o que foi aceito e o que foi recusado (com motivo).

import {
  ACTION_TYPES, ROOMS, ROOM_LABELS, MAX_ACTIONS, MAX_FALA_WORDS,
  RAIVA_DELTA_MIN, RAIVA_DELTA_MAX, canHear,
} from '../../../shared/game-defs.js';

const strip = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// Nomes que a LLM pode usar para cada cômodo: o id, o rótulo e o rótulo sem "sala de"/"quarto do".
const ROOM_NAMES = ROOMS.flatMap((r) => {
  const label = strip(ROOM_LABELS[r]);
  return [...new Set([r, label, label.replace(/^(sala|quarto) d[aeo]s? /, '')])].map((n) => [n, r]);
}).concat([['hall', 'entrada'], ['casal', 'quarto'], ['criancas', 'quartinho'], ['estar', 'sala']]).sort((a, b) => b[0].length - a[0].length);

export function matchRoom(alvo) {
  const a = strip(alvo).replace(/_/g, ' ');
  if (!a) return null;
  if (ROOMS.includes(a)) return a;
  const exact = ROOM_NAMES.find(([n]) => n === a);
  if (exact) return exact[1];
  // o nome mais comprido contido no texto ganha ("sala de jantar" é jantar, não sala)
  const hit = ROOM_NAMES.find(([n]) => n.length >= 4 && a.includes(n));
  return hit ? hit[1] : null;
}

export function matchPlayer(alvo, players) {
  const a = strip(alvo);
  if (!a) return null;
  return (
    players.find((p) => strip(p.name) === a) ||
    players.find((p) => strip(p.name).split(/\s+/)[0] === a.split(/\s+/)[0]) ||
    null
  );
}

export function sanitizeFala(fala) {
  if (typeof fala !== 'string') return null;
  const clean = fala
    .replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, ' ')
    .replace(/["“”]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return null;
  const words = clean.split(' ');
  return words.length > MAX_FALA_WORDS ? words.slice(0, MAX_FALA_WORDS).join(' ') : clean;
}

export function clampDelta(d) {
  const n = Math.round(Number(d));
  if (!Number.isFinite(n)) return 0;
  return Math.max(RAIVA_DELTA_MIN, Math.min(RAIVA_DELTA_MAX, n));
}

// Pode começar uma caçada agora? ctx.raiva já deve incluir o delta desta resposta.
export function huntCheck(ctx) {
  const { bal } = ctx;
  if (ctx.hunting) return { ok: false, motivo: 'já está caçando' };
  if (ctx.now - ctx.gameStart < bal.huntGraceSecs) return { ok: false, motivo: 'partida começou há pouco' };
  if (ctx.now - ctx.lastHuntEnd < bal.huntGapSecs) {
    return { ok: false, motivo: `caçada recente (faltam ${Math.ceil(bal.huntGapSecs - (ctx.now - ctx.lastHuntEnd))}s)` };
  }
  if (!ctx.players.some((p) => p.alive && p.room !== 'fora')) return { ok: false, motivo: 'ninguém dentro da casa' };
  if (!(ctx.raiva > bal.huntMinRaiva || ctx.avgSanity < bal.huntMaxSanity)) {
    return { ok: false, motivo: `raiva ${Math.round(ctx.raiva)} ≤ ${bal.huntMinRaiva} e sanidade ${Math.round(ctx.avgSanity)} ≥ ${bal.huntMaxSanity}` };
  }
  return { ok: true, motivo: '' };
}

/**
 * @param {any} resp resposta crua da LLM (pode ser lixo)
 * @param {object} ctx { now, gameStart, raiva, avgSanity, hunting, lastHuntEnd, cooldownUntil,
 *                       ghostRoom, lights, players:[{id,name,alive,room}], objectsInRoom, bal }
 */
export function evaluateResponse(resp, ctx) {
  const result = { fala: null, raivaDelta: 0, accepted: [], rejected: [], pensamento: '' };
  if (!resp || typeof resp !== 'object' || Array.isArray(resp)) {
    result.rejected.push({ tipo: '(resposta)', alvo: null, motivo: 'resposta inválida' });
    return result;
  }

  result.fala = sanitizeFala(resp.fala);
  result.raivaDelta = clampDelta(resp.raiva_delta);
  result.pensamento = typeof resp.pensamento === 'string' ? resp.pensamento.slice(0, 200) : '';

  const raivaAfter = Math.max(0, Math.min(100, ctx.raiva + result.raivaDelta));
  let room = ctx.ghostRoom;
  let count = 0;
  const usedTypes = new Set();
  const acoes = Array.isArray(resp.acoes) ? resp.acoes : [];

  for (const raw of acoes) {
    const tipo = raw && typeof raw.tipo === 'string' ? raw.tipo.trim() : String(raw?.tipo ?? '');
    const alvo = raw?.alvo ?? null;
    const reject = (motivo) => result.rejected.push({ tipo, alvo, motivo });

    if (!(tipo in ACTION_TYPES)) { reject('ação desconhecida'); continue; }
    if (tipo === 'nada') continue;
    if (count >= MAX_ACTIONS) { reject(`limite de ${MAX_ACTIONS} ações por resposta`); continue; }
    if (usedTypes.has(tipo)) { reject('ação repetida na mesma resposta'); continue; }
    if (ctx.hunting) { reject('durante a caçada o motor controla o fantasma'); continue; }
    const until = ctx.cooldownUntil[tipo] || 0;
    if (ctx.now < until) { reject(`em espera (${Math.ceil(until - ctx.now)}s)`); continue; }

    const kind = ACTION_TYPES[tipo];
    let accepted = null;

    if (kind === 'comodo') {
      const r = matchRoom(alvo);
      if (!r) { reject('cômodo inválido'); continue; }
      if (tipo === 'mover') {
        if (r === room) { reject('já está nesse cômodo'); continue; }
        accepted = { tipo, alvo: r };
        room = r;
      } else {
        if (r !== room && !canHear(room, r)) { reject('cômodo longe do fantasma'); continue; }
        if (tipo === 'apagar_luz' && !ctx.lights[r]) { reject('a luz já está apagada'); continue; }
        if (tipo === 'jogar_objeto' && !(ctx.objectsInRoom[r] > 0)) { reject('nenhum objeto nesse cômodo'); continue; }
        if (tipo === 'bater_porta' && ctx.slamRooms && !ctx.slamRooms.includes(r)) { reject('esse cômodo não tem porta'); continue; }
        accepted = { tipo, alvo: r };
      }
    } else if (kind === 'jogador') {
      const p = matchPlayer(alvo, ctx.players);
      if (!p) { reject('jogador desconhecido'); continue; }
      if (!p.alive) { reject('jogador morto'); continue; }
      if (!canHear(room, p.room)) { reject('jogador longe do fantasma'); continue; }
      accepted = { tipo, alvo: p.name, targetId: p.id };
    } else if (tipo === 'aparecer') {
      accepted = { tipo, alvo: null, room };
    } else if (tipo === 'iniciar_cacada') {
      const h = huntCheck({ ...ctx, raiva: raivaAfter });
      if (!h.ok) { reject(h.motivo); continue; }
      accepted = { tipo, alvo: null };
    }

    result.accepted.push(accepted);
    usedTypes.add(tipo);
    count++;
  }
  return result;
}
