// Monta os pedidos do fantasma e escolhe o provedor (Claude ou Gemini).
import ghostPrompt from '../prompts/ghost-prompt.md';
import createPrompt from '../prompts/create-prompt.md';
import { CAUSES } from '../../shared/game-defs.js';
import { THINK_SCHEMA, FICHA_SCHEMA } from './schemas.js';
import { formatFicha, formatTurno } from './format.js';
import * as claude from './providers/claude.js';
import * as gemini from './providers/gemini.js';

const PROVIDERS = { claude, gemini };
const SILENCE = { fala: null, acoes: [], raiva_delta: 0, pensamento: '' };

/**
 * Qual provedor usar:
 * - PROVIDER = "claude" ou "gemini" escolhe, se a chave dele estiver configurada;
 * - sem PROVIDER, usa o que tiver chave (Claude primeiro, se houver as duas);
 * - sem chave nenhuma, null (o Worker cai no modo de teste).
 */
export function pickProvider(env) {
  const wanted = String(env.PROVIDER || '').toLowerCase().trim();
  if (PROVIDERS[wanted]?.isConfigured(env)) return PROVIDERS[wanted];
  if (claude.isConfigured(env)) return claude;
  if (gemini.isConfigured(env)) return gemini;
  return null;
}

export function describeMode(env) {
  const p = pickProvider(env);
  return p ? { modo: p.name, modelo: p.modelOf(env) } : { modo: 'teste', modelo: null };
}

export function classifyError(env, err) {
  return pickProvider(env)?.classifyError(err) || null;
}

function log(rota, sala, p, env, r, ms) {
  const u = r.usage;
  console.log(
    `[${rota}] ${p.name}/${p.modelOf(env)} sala=${sala} entrada=${u.entrada} cache_lido=${u.cache_lido} ` +
    `cache_gravado=${u.cache_gravado} saida=${u.saida} stop=${r.raw_stop} ${ms}ms ~US$${u.usd.toFixed(6)}`
  );
}

const pick = (a) => a[Math.floor(Math.random() * a.length)];

export async function createGhost(env, sala) {
  const p = pickProvider(env);
  // Sementes aleatórias: a variedade das fichas vem daqui (os modelos novos não aceitam mudar a temperature).
  const decada = pick([1890, 1910, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000]);
  const sementes = {
    genero: pick(['feminino', 'masculino']),
    decada: `${decada}s`,
    causa: pick(Object.keys(CAUSES)),
    faixa_etaria: pick(['criança', 'adolescente', 'adulto jovem', 'adulto', 'idoso']),
    temperamento: pick(['triste', 'raivoso', 'brincalhão', 'ciumento', 'orgulhoso', 'assustado', 'vingativo', 'carente']),
  };
  const t0 = Date.now();
  const r = await p.generate(env, {
    system: [createPrompt],
    user: `Sementes: ${JSON.stringify(sementes)}`,
    schema: FICHA_SCHEMA,
    maxTokens: 700,
    cache: false,
  });
  log('ghost/create', sala, p, env, r, Date.now() - t0);
  if (r.stop === 'refusal') throw new Error('o modelo recusou criar a ficha');
  const ficha = JSON.parse(r.text);
  return { ficha, uso: r.usage };
}

export async function thinkGhost(env, body) {
  const p = pickProvider(env);
  const t0 = Date.now();
  const r = await p.generate(env, {
    // do mais fixo para o menos fixo: prompt (igual sempre) e ficha (igual na partida)
    system: [ghostPrompt, formatFicha(body.ficha)],
    user: formatTurno(body),
    schema: THINK_SCHEMA,
    maxTokens: 300,
    cache: true,
  });
  log('ghost/think', body.sala, p, env, r, Date.now() - t0);
  if (r.stop === 'refusal') return { ...SILENCE, pensamento: '(recusa ou bloqueio do modelo)', uso: r.usage };
  try {
    return { ...JSON.parse(r.text), uso: r.usage };
  } catch {
    return { ...SILENCE, pensamento: `(JSON inválido, stop=${r.raw_stop})`, uso: r.usage };
  }
}
