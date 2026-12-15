import { describe, it, expect } from 'vitest';
import worker, { isAllowedOrigin } from '../src/index.js';
import { formatFicha, formatTurno } from '../src/format.js';
import { mockFicha } from '../src/mock.js';

const env = { ALLOWED_ORIGINS: 'https://phasmo-do-juliao.pages.dev' }; // sem chave = modo de teste
const ORIGIN = 'http://localhost:5173';

function post(path, body, origin = ORIGIN) {
  return worker.fetch(
    new Request('http://w' + path, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    env
  );
}

const estado = {
  comodo_fantasma: 'quarto',
  raiva: 30,
  sanidade_media: 80,
  tempo_partida_s: 130,
  cacada: { ativa: false, disponivel: false, motivo: 'raiva baixa' },
  luzes: { sala: true, cozinha: false },
  jogadores: [
    { nome: 'Ana', comodo: 'corredor', sanidade: 80, vivo: true, escondido: false, lanterna: true, ouve: true },
    { nome: 'Beto', comodo: 'fora', sanidade: 90, vivo: true, escondido: false, lanterna: false, ouve: false },
  ],
  eventos: ['há 20s: você bateu a porta da cozinha'],
};

describe('CORS', () => {
  it('libera localhost, o domínio do jogo e as prévias do Pages', () => {
    expect(isAllowedOrigin('http://localhost:5173', env)).toBe(true);
    expect(isAllowedOrigin('http://127.0.0.1:4173', env)).toBe(true);
    expect(isAllowedOrigin('https://phasmo-do-juliao.pages.dev', env)).toBe(true);
    expect(isAllowedOrigin('https://abc123.phasmo-do-juliao.pages.dev', env)).toBe(true);
  });
  it('bloqueia outros sites', () => {
    expect(isAllowedOrigin('https://evil.com', env)).toBe(false);
    expect(isAllowedOrigin('https://phasmo-do-juliao.pages.dev.evil.com', env)).toBe(false);
    expect(isAllowedOrigin(null, env)).toBe(false);
  });
  it('responde 403 para origem desconhecida', async () => {
    const r = await post('/ghost/create', { sala: 'ABCD' }, 'https://evil.com');
    expect(r.status).toBe(403);
  });
});

describe('rotas em modo de teste', () => {
  it('cria uma ficha', async () => {
    const r = await post('/ghost/create', { sala: 'ABCD' });
    expect(r.status).toBe(200);
    const d = await r.json();
    expect(d.ficha.nome).toBeTruthy();
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
  });
  it('responde no formato combinado', async () => {
    const r = await post('/ghost/think', {
      sala: 'ABCE', ficha: mockFicha(), gatilho: 'fala', estado,
      falas: [{ quem: 'Ana', comodo: 'corredor', texto: 'qual é o seu nome?', alto: false, ha_s: 0 }],
    });
    expect(r.status).toBe(200);
    const d = await r.json();
    expect(d).toHaveProperty('fala');
    expect(Array.isArray(d.acoes)).toBe(true);
    expect(typeof d.raiva_delta).toBe('number');
  });
  it('recusa sala inválida, JSON quebrado e corpo grande', async () => {
    expect((await post('/ghost/create', { sala: 'abc' })).status).toBe(400);
    expect((await post('/ghost/create', '{quebrado')).status).toBe(400);
    expect((await post('/ghost/create', { sala: 'ABCD', x: 'a'.repeat(20000) })).status).toBe(413);
  });
  it('recusa ficha inválida', async () => {
    const r = await post('/ghost/think', { sala: 'ABCF', ficha: { nome: 'x' }, estado, falas: [] });
    expect(r.status).toBe(400);
  });
  it('limita a 20 requisições por minuto por sala', async () => {
    const codes = [];
    for (let i = 0; i < 22; i++) codes.push((await post('/ghost/create', { sala: 'ZZZZ' })).status);
    expect(codes.slice(0, 20).every((c) => c === 200)).toBe(true);
    expect(codes[20]).toBe(429);
  });
});

describe('formatação do prompt', () => {
  it('ficha não muda entre chamadas (para o cache funcionar)', () => {
    const f = mockFicha();
    expect(formatFicha(f)).toBe(formatFicha(f));
    expect(formatFicha(f)).toContain(f.nome);
  });
  it('turno inclui estado, falas e marca gritos', () => {
    const t = formatTurno({
      gatilho: 'fala', estado,
      falas: [
        { quem: 'Ana', comodo: 'corredor', texto: 'APARECE!', alto: true, ha_s: 0 },
        { quem: 'Fantasma', texto: 'Ana...', alvo: 'Ana', ha_s: 10 },
      ],
    });
    expect(t).toContain('Você está em: Quarto');
    expect(t).toContain('Beto: na van');
    expect(t).toContain('GRITANDO');
    expect(t).toContain('sussurrando para Ana');
  });
});
