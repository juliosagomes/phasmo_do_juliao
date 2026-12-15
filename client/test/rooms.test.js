import { describe, it, expect } from 'vitest';
import { roomAt, moveWithCollision, STATIC_COLLIDERS, waypointsTo, roomPath, WALLS } from '../src/world/rooms.js';
import { canHear, normalizeName } from '../../shared/game-defs.js';

describe('planta da casa', () => {
  it('identifica o cômodo', () => {
    expect(roomAt(2, -2)).toBe('quarto');
    expect(roomAt(2, 2)).toBe('cozinha');
    expect(roomAt(5, 0)).toBe('corredor');
    expect(roomAt(8, 1)).toBe('sala');
    expect(roomAt(14, 0)).toBe('fora');
  });

  it('o fantasma ouve o cômodo e os vizinhos', () => {
    expect(canHear('quarto', 'quarto')).toBe(true);
    expect(canHear('quarto', 'corredor')).toBe(true);
    expect(canHear('quarto', 'sala')).toBe(false);
    expect(canHear('corredor', 'sala')).toBe(true);
    expect(canHear('sala', 'fora')).toBe(false);
  });

  it('parede bloqueia, vão da porta deixa passar', () => {
    // andando para oeste a partir do corredor, na altura de uma parede (z=-4): bloqueia em x=4
    const [x1] = moveWithCollision(4.6, -4, -1, 0, WALLS);
    expect(x1).toBeGreaterThan(4.3);
    // na altura da porta do quarto (z=-2.5): passa
    const [x2] = moveWithCollision(4.6, -2.5, -1, 0, WALLS);
    expect(x2).toBeCloseTo(3.6, 5);
  });

  it('caminho do fantasma passa pelas portas', () => {
    expect(roomPath('quarto', 'sala')).toEqual(['quarto', 'corredor', 'sala']);
    const pts = waypointsTo(2, -2, 8, 1);
    expect(pts).toEqual([[4, -2.5], [6, 0], [8, 1]]);
  });

  it('colisores existem', () => {
    expect(STATIC_COLLIDERS.length).toBeGreaterThan(20);
  });

  it('normaliza nome do diário', () => {
    expect(normalizeName('  Antônio Ribeiro')).toBe('antonio');
    expect(normalizeName('JOSÉ')).toBe('jose');
  });
});
