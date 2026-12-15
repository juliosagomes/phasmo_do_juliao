// Provedor Gemini (Google), pela Interactions API em REST (sem SDK).
// Documentação conferida em 15/12/2026: https://aistudio.google.com/api-reference/interactions-api

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const API_REVISION = '2026-05-20';

// US$ por milhão de tokens, só para a estimativa no log. Confira em https://aistudio.google.com/docs/pricing
const PRICES = {
  'gemini-3.5-flash-lite': { input: 0.3, cached: 0.03, output: 2.5 },
  'gemini-3.1-flash-lite': { input: 0.25, cached: 0.025, output: 1.5 },
  'gemini-3.8-flash': { input: 0.75, cached: 0.075, output: 3.75 },
};

export const name = 'gemini';

export class GeminiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function isConfigured(env) {
  return !!env.GEMINI_API_KEY;
}

export function modelOf(env) {
  return env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
}

// O schema da Claude usa anyOf [string, null]; aqui viramos type: ["string", "null"],
// que é a forma que a documentação do Gemini mostra para campos que aceitam null.
export function toGeminiSchema(s) {
  if (Array.isArray(s)) return s.map(toGeminiSchema);
  if (!s || typeof s !== 'object') return s;
  if (Array.isArray(s.anyOf) && s.anyOf.every((x) => x && typeof x.type === 'string' && Object.keys(x).length === 1)) {
    const { anyOf, ...rest } = s;
    return { ...rest, type: anyOf.map((x) => x.type) };
  }
  const out = {};
  for (const [k, v] of Object.entries(s)) out[k] = toGeminiSchema(v);
  return out;
}

export async function generate(env, req) {
  const model = modelOf(env);
  const body = {
    model,
    // Blocos fixos primeiro: o Gemini faz cache automático do começo do pedido que se repete.
    system_instruction: req.system.join('\n\n'),
    input: req.user,
    store: false, // não guardar a conversa no servidor do Google
    generation_config: {
      // conta junto com o raciocínio; "minimal" é o nível mais baixo dos modelos Flash-Lite
      max_output_tokens: req.maxTokens + 200,
      thinking_level: env.GEMINI_THINKING || 'minimal',
    },
    response_format: { type: 'text', mime_type: 'application/json', schema: toGeminiSchema(req.schema) },
  };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20_000);
  let r;
  try {
    r = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.GEMINI_API_KEY,
        'Api-Revision': API_REVISION,
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } finally {
    clearTimeout(timer);
  }
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    const msg = data?.error?.message || JSON.stringify(data)?.slice(0, 300) || '';
    throw new GeminiError(r.status, `Gemini ${r.status}: ${msg}`);
  }

  const text = (data?.steps || [])
    .filter((s) => s.type === 'model_output')
    .flatMap((s) => s.content || [])
    .filter((c) => c.type === 'text')
    .map((c) => c.text)
    .join('');

  const u = data?.usage || {};
  const cached = u.total_cached_tokens || 0;
  const usage = {
    entrada: Math.max(0, (u.total_input_tokens || 0) - cached),
    cache_lido: cached,
    cache_gravado: 0,
    saida: (u.total_output_tokens || 0) + (u.total_thought_tokens || 0),
  };
  const p = PRICES[model] || PRICES['gemini-3.5-flash-lite'];
  usage.usd = (usage.entrada * p.input + cached * p.cached + usage.saida * p.output) / 1e6;

  const status = data?.status;
  const stop = status === 'completed' && text ? 'ok'
    : status === 'incomplete' ? 'max_tokens'
    : !text ? 'refusal' : 'other';
  return { text, stop, usage, raw_stop: status };
}

export function classifyError(err) {
  if (!(err instanceof GeminiError)) return null;
  if (err.status === 429) return 'ocupado';
  if (err.status === 401 || err.status === 403) return 'chave';
  if (err.status === 400 && /api key/i.test(err.message)) return 'chave';
  return 'api';
}
