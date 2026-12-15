import { describe, it, expect } from 'vitest';
import { evaluateResponse, huntCheck, sanitizeFala, matchPlayer } from '../src/ghost/engine.js';
import { BAL } from '../src/config.js';

function ctx(over = {}) {
  return {
    now: 300, gameStart: 0, raiva: 30, avgSanity: 80, hunting: false, lastHuntEnd: -1e9,
    cooldownUntil: {}, ghostRoom: 'quarto',
    lights: { sala: true, cozinha: false, quarto: true, corredor: false },
    players: [
      { id: 'a', name: 'Ana', alive: true, room: 'corredor' },
      { id: 'b', name: 'Beto Silva', alive: true, room: 'sala' },
      { id: 'c', name: 'Caio', alive: false, room: 'quarto' },
    ],
    objectsInRoom: { sala: 3, cozinha: 3, quarto: 2, corredor: 1 },
    bal: BAL,
    ...over,
  };
}

const ev = (acoes, over, extra = {}) =>
  evaluateResponse({ fala: 'oi', acoes, raiva_delta: 0, pensamento: '', ...extra }, ctx(over));

describe('motor do fantasma', () => {
  it('aceita ações válidas', () => {
    const r = ev([{ tipo: 'apagar_luz', alvo: 'quarto' }, { tipo: 'piscar_lanterna', alvo: 'ana' }]);
    expect(r.accepted.map((a) => a.tipo)).toEqual(['apagar_luz', 'piscar_lanterna']);
    expect(r.accepted[1].targetId).toBe('a');
    expect(r.rejected).toEqual([]);
  });

  it('no máximo 2 ações', () => {
    const r = ev([
      { tipo: 'apagar_luz', alvo: 'quarto' },
      { tipo: 'tocar_temperatura', alvo: 'quarto' },
      { tipo: 'jogar_objeto', alvo: 'quarto' },
    ]);
    expect(r.accepted).toHaveLength(2);
    expect(r.rejected[0].motivo).toMatch(/limite/);
  });

  it('respeita cooldown', () => {
    const r = ev([{ tipo: 'bater_porta', alvo: 'quarto' }], { cooldownUntil: { bater_porta: 310 } });
    expect(r.accepted).toHaveLength(0);
    expect(r.rejected[0].motivo).toMatch(/espera/);
  });

  it('ignora ação desconhecida, alvo inválido e resposta quebrada', () => {
    const r = ev([{ tipo: 'explodir', alvo: 'sala' }, { tipo: 'mover', alvo: 'porão' }, null, 'lixo']);
    expect(r.accepted).toHaveLength(0);
    expect(r.rejected.map((x) => x.motivo)).toEqual(['ação desconhecida', 'cômodo inválido', 'ação desconhecida', 'ação desconhecida']);
    expect(evaluateResponse('{nao é json', ctx()).rejected[0].motivo).toBe('resposta inválida');
    expect(evaluateResponse(null, ctx()).accepted).toEqual([]);
  });

  it('mover muda o cômodo usado pela ação seguinte', () => {
    const r = ev([{ tipo: 'mover', alvo: 'sala' }, { tipo: 'jogar_objeto', alvo: 'sala' }]);
    expect(r.accepted.map((a) => a.alvo)).toEqual(['sala', 'sala']);
    const longe = ev([{ tipo: 'jogar_objeto', alvo: 'sala' }]); // fantasma no quarto, sala não é vizinha
    expect(longe.rejected[0].motivo).toMatch(/longe/);
  });

  it('não apaga luz já apagada nem mira jogador morto ou longe', () => {
    const r = ev([{ tipo: 'apagar_luz', alvo: 'corredor' }], {});
    expect(r.rejected[0].motivo).toMatch(/já está apagada/);
    expect(ev([{ tipo: 'sussurrar', alvo: 'Caio' }]).rejected[0].motivo).toMatch(/morto/);
    expect(ev([{ tipo: 'sussurrar', alvo: 'Beto' }]).rejected[0].motivo).toMatch(/longe/);
  });

  it('caçada só com raiva > 70 ou sanidade < 40, e 60 s entre caçadas', () => {
    const hunt = [{ tipo: 'iniciar_cacada', alvo: null }];
    expect(ev(hunt).accepted).toHaveLength(0);
    expect(ev(hunt, { raiva: 75 }).accepted).toHaveLength(1);
    expect(ev(hunt, { avgSanity: 35 }).accepted).toHaveLength(1);
    // o delta da própria resposta conta
    expect(ev(hunt, { raiva: 60 }, { raiva_delta: 15 }).accepted).toHaveLength(1);
    expect(ev(hunt, { raiva: 90, lastHuntEnd: 270 }).rejected[0].motivo).toMatch(/recente/);
    expect(ev(hunt, { raiva: 90, now: 30 }).rejected[0].motivo).toMatch(/começou/);
    expect(ev(hunt, { raiva: 90, hunting: true }).accepted).toHaveLength(0);
  });

  it('durante a caçada recusa outras ações', () => {
    const r = ev([{ tipo: 'apagar_luz', alvo: 'quarto' }], { hunting: true });
    expect(r.rejected[0].motivo).toMatch(/caçada/);
  });

  it('limita raiva_delta e corta a fala', () => {
    expect(evaluateResponse({ raiva_delta: 99 }, ctx()).raivaDelta).toBe(15);
    expect(evaluateResponse({ raiva_delta: -50 }, ctx()).raivaDelta).toBe(-10);
    expect(evaluateResponse({ raiva_delta: 'muito' }, ctx()).raivaDelta).toBe(0);
    expect(sanitizeFala('um dois três quatro cinco seis sete oito nove dez onze doze treze')).toBe(
      'um dois três quatro cinco seis sete oito nove dez onze doze'
    );
    expect(sanitizeFala('*ri baixinho* Ana...')).toBe('Ana...');
    expect(sanitizeFala('   ')).toBeNull();
    expect(sanitizeFala(42)).toBeNull();
  });

  it('acha jogador pelo primeiro nome, sem acento', () => {
    const ps = [{ id: 'x', name: 'José Antônio' }];
    expect(matchPlayer('jose', ps).id).toBe('x');
    expect(matchPlayer('ninguem', ps)).toBeNull();
  });

  it('huntCheck explica o motivo', () => {
    expect(huntCheck(ctx()).motivo).toMatch(/raiva/);
  });
});

describe('cômodos e aparição', () => {
  it('entende o nome do cômodo de vários jeitos', async () => {
    const { matchRoom } = await import('../src/ghost/engine.js');
    expect(matchRoom('sala de jantar')).toBe('jantar');
    expect(matchRoom('Sala de Estar')).toBe('sala');
    expect(matchRoom('quarto das crianças')).toBe('quartinho');
    expect(matchRoom('hall')).toBe('entrada');
    expect(matchRoom('escritório')).toBe('escritorio');
    expect(matchRoom('porão')).toBe(null);
  });

  it('aparecer funciona fora da caçada e respeita cooldown', () => {
    const r = ev([{ tipo: 'aparecer' }]);
    expect(r.accepted.map((a) => a.tipo)).toEqual(['aparecer']);
    expect(r.accepted[0].room).toBe('quarto');
    const cd = ev([{ tipo: 'aparecer' }], { cooldownUntil: { aparecer: 400 } });
    expect(cd.accepted).toHaveLength(0);
    const hunt = ev([{ tipo: 'aparecer' }], { hunting: true });
    expect(hunt.accepted).toHaveLength(0);
  });

  it('bater porta só em cômodo com porta', () => {
    const r = ev([{ tipo: 'mover', alvo: 'jantar' }, { tipo: 'bater_porta', alvo: 'jantar' }], { slamRooms: ['quarto', 'corredor'] });
    expect(r.accepted.map((a) => a.tipo)).toEqual(['mover']);
    expect(r.rejected[0].motivo).toMatch(/porta/);
  });
});
