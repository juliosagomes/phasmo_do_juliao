import { describe, it, expect, vi, afterEach } from 'vitest';
import { pickProvider, describeMode, thinkGhost } from '../src/ghost.js';
import { toGeminiSchema, generate as geminiGenerate, classifyError, GeminiError } from '../src/providers/gemini.js';
import { THINK_SCHEMA } from '../src/schemas.js';
import { mockFicha } from '../src/mock.js';

afterEach(() => vi.unstubAllGlobals());

describe('escolha do provedor', () => {
  it('sem chave = modo de teste', () => {
    expect(pickProvider({})).toBeNull();
    expect(describeMode({}).modo).toBe('teste');
  });
  it('usa o que tiver chave', () => {
    expect(pickProvider({ ANTHROPIC_API_KEY: 'x' }).name).toBe('claude');
    expect(pickProvider({ GEMINI_API_KEY: 'x' }).name).toBe('gemini');
  });
  it('com as duas, Claude por padrão e PROVIDER escolhe', () => {
    const both = { ANTHROPIC_API_KEY: 'a', GEMINI_API_KEY: 'g' };
    expect(pickProvider(both).name).toBe('claude');
    expect(pickProvider({ ...both, PROVIDER: 'gemini' }).name).toBe('gemini');
    expect(pickProvider({ ...both, PROVIDER: ' Gemini ' }).name).toBe('gemini');
  });
  it('PROVIDER sem a chave correspondente cai no que existe', () => {
    expect(pickProvider({ GEMINI_API_KEY: 'g', PROVIDER: 'claude' }).name).toBe('gemini');
  });
  it('mostra o modelo configurado', () => {
    expect(describeMode({ GEMINI_API_KEY: 'g' }).modelo).toBe('gemini-3.5-flash-lite');
    expect(describeMode({ GEMINI_API_KEY: 'g', GEMINI_MODEL: 'gemini-3.1-flash-lite' }).modelo).toBe('gemini-3.1-flash-lite');
  });
});

describe('Gemini', () => {
  it('converte campos que aceitam null para type: [x, "null"]', () => {
    const s = toGeminiSchema(THINK_SCHEMA);
    expect(s.properties.fala).toEqual({ type: ['string', 'null'] });
    expect(s.properties.acoes.items.properties.alvo).toEqual({ type: ['string', 'null'] });
    expect(s.properties.acoes.items.properties.tipo.enum).toContain('iniciar_cacada');
    expect(JSON.stringify(s)).not.toContain('anyOf');
  });

  it('monta o pedido e lê a resposta da Interactions API', async () => {
    const resp = { fala: 'Saiam.', acoes: [{ tipo: 'bater_porta', alvo: 'quarto' }], raiva_delta: 5, pensamento: 'irritado' };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      object: 'interaction', status: 'completed',
      steps: [
        { type: 'thought', content: [] },
        { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(resp) }] },
      ],
      usage: { total_input_tokens: 2000, total_cached_tokens: 1500, total_output_tokens: 40, total_thought_tokens: 10 },
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const r = await thinkGhost({ GEMINI_API_KEY: 'g' }, {
      sala: 'ABCD', ficha: mockFicha(), gatilho: 'fala', estado: { comodo_fantasma: 'quarto' }, falas: [],
    });
    expect(r.fala).toBe('Saiam.');
    expect(r.uso).toMatchObject({ entrada: 500, cache_lido: 1500, saida: 50 });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/interactions');
    expect(init.headers['x-goog-api-key']).toBe('g');
    const body = JSON.parse(init.body);
    expect(body.model).toBe('gemini-3.5-flash-lite');
    expect(body.store).toBe(false);
    expect(body.generation_config.thinking_level).toBe('minimal');
    expect(body.response_format.mime_type).toBe('application/json');
    expect(body.system_instruction).toContain('FICHA SECRETA');
    expect(body.input).toContain('ESTADO DO JOGO');
  });

  it('resposta sem texto vira silêncio, sem quebrar', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ status: 'failed', steps: [] }), { status: 200 })));
    const r = await thinkGhost({ GEMINI_API_KEY: 'g' }, { sala: 'ABCD', ficha: mockFicha(), estado: {}, falas: [] });
    expect(r.fala).toBeNull();
    expect(r.acoes).toEqual([]);
  });

  it('classifica erros HTTP', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: { message: 'quota' } }), { status: 429 })));
    const err = await geminiGenerate({ GEMINI_API_KEY: 'g' }, { system: ['x'], user: 'y', schema: {}, maxTokens: 10 }).catch((e) => e);
    expect(err).toBeInstanceOf(GeminiError);
    expect(classifyError(err)).toBe('ocupado');
    expect(classifyError(new GeminiError(403, 'x'))).toBe('chave');
    expect(classifyError(new Error('outra coisa'))).toBeNull();
  });
});
