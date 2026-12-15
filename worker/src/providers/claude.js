// Provedor Claude (Anthropic), pelo SDK oficial.
import Anthropic from '@anthropic-ai/sdk';

// US$ por milhão de tokens do Haiku 5.5, só para a estimativa no log.
const PRICE = { input: 0.1, cacheRead: 0.01, cacheWrite: 0.125, output: 0.5 };

export const name = 'claude';

export function isConfigured(env) {
  return !!env.ANTHROPIC_API_KEY;
}

export function modelOf(env) {
  return env.MODEL || 'claude-haiku-5-5';
}

/**
 * @param {object} env
 * @param {{ system: string[], user: string, schema: object, maxTokens: number, cache: boolean }} req
 *   system: blocos fixos, do mais estável para o menos estável (cada um vira um ponto de cache)
 * @returns {Promise<{ text: string, stop: 'ok'|'refusal'|'max_tokens'|'other', usage: object }>}
 */
export async function generate(env, req) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 20_000 });
  const msg = await client.messages.create({
    model: modelOf(env),
    max_tokens: req.maxTokens,
    // O Haiku 5.5 raciocina por padrão; sem "disabled" os tokens iriam para o raciocínio.
    thinking: { type: 'disabled' },
    output_config: { effort: 'low', format: { type: 'json_schema', schema: req.schema } },
    system: req.system.map((text) => ({
      type: 'text',
      text,
      ...(req.cache ? { cache_control: { type: 'ephemeral' } } : {}),
    })),
    messages: [{ role: 'user', content: req.user }],
  });

  const u = msg.usage || {};
  const usage = {
    entrada: u.input_tokens || 0,
    cache_lido: u.cache_read_input_tokens || 0,
    cache_gravado: u.cache_creation_input_tokens || 0,
    saida: u.output_tokens || 0,
  };
  usage.usd =
    (usage.entrada * PRICE.input + usage.cache_lido * PRICE.cacheRead +
      usage.cache_gravado * PRICE.cacheWrite + usage.saida * PRICE.output) / 1e6;

  const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const stop = msg.stop_reason === 'end_turn' ? 'ok'
    : msg.stop_reason === 'refusal' ? 'refusal'
    : msg.stop_reason === 'max_tokens' ? 'max_tokens' : 'other';
  return { text, stop, usage, raw_stop: msg.stop_reason };
}

// Traduz erros do SDK para algo que o index.js entende.
export function classifyError(err) {
  if (err instanceof Anthropic.RateLimitError) return 'ocupado';
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) return 'chave';
  if (err instanceof Anthropic.APIError) return 'api';
  return null;
}
