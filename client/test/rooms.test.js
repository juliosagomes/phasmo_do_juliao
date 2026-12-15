import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  roomAt, moveWithCollision, STATIC_COLLIDERS, waypointsTo, roomPath, pathLength, WALLS, DOORS, ROOM_RECTS,
  CLOSETS, SWITCHES, LIGHTS, OBJECTS, randomPointInRoom, roomCenter,
} from '../src/world/rooms.js';
import { canHear, normalizeName, ROOMS, ROOM_LABELS, ADJACENCY } from '../../shared/game-defs.js';

describe('planta da casa', () => {
  it('identifica o cômodo', () => {
    expect(roomAt(2, -4)).toBe('quarto');
    expect(roomAt(7, -4)).toBe('quartinho');
    expect(roomAt(10.5, -4)).toBe('banheiro');
    expect(roomAt(14, -4)).toBe('escritorio');
    expect(roomAt(8, -1)).toBe('corredor');
    expect(roomAt(18, -4)).toBe('entrada');
    expect(roomAt(15, 4)).toBe('sala');
    expect(roomAt(7, 4)).toBe('jantar');
    expect(roomAt(2, 4)).toBe('cozinha');
    expect(roomAt(25, 0)).toBe('fora');
  });

  it('todo cômodo tem retângulo, rótulo, luz e interruptor', () => {
    for (const r of ROOMS) {
      expect(ROOM_RECTS[r], r).toBeTruthy();
      expect(ROOM_LABELS[r], r).toBeTruthy();
      expect(LIGHTS[r]?.length, r).toBeGreaterThan(0);
      expect(SWITCHES.some((s) => s.room === r), r).toBe(true);
      expect(roomAt(...roomCenter(r))).toBe(r);
      for (let i = 0; i < 20; i++) expect(roomAt(...randomPointInRoom(r, 0.5))).toBe(r);
    }
  });

  it('vizinhança bate com as portas', () => {
    for (const d of DOORS) {
      const [a, b] = d.rooms;
      if (a === 'fora' || b === 'fora') continue;
      expect(ADJACENCY[a], d.id).toContain(b);
      expect(ADJACENCY[b], d.id).toContain(a);
    }
    for (const [a, list] of Object.entries(ADJACENCY)) {
      for (const b of list) {
        expect(ADJACENCY[b], `${a}-${b}`).toContain(a);
        expect(DOORS.some((d) => d.rooms.includes(a) && d.rooms.includes(b)), `${a}-${b}`).toBe(true);
      }
    }
  });

  it('o fantasma ouve o cômodo e os vizinhos', () => {
    expect(canHear('quarto', 'quarto')).toBe(true);
    expect(canHear('quarto', 'corredor')).toBe(true);
    expect(canHear('quarto', 'sala')).toBe(false);
    expect(canHear('sala', 'jantar')).toBe(true);
    expect(canHear('sala', 'fora')).toBe(false);
  });

  it('parede bloqueia, vão da porta deixa passar', () => {
    // do corredor para o norte, longe de porta (x=6): a parede em z=-2 segura
    const [, z1] = moveWithCollision(6, -1, 0, -1, WALLS);
    expect(z1).toBeGreaterThan(-1.8);
    // na porta do quarto (x=3.8): passa
    const [, z2] = moveWithCollision(3.8, -1, 0, -1.2, WALLS);
    expect(z2).toBeCloseTo(-2.2, 5);
  });

  it('caminho do fantasma passa pelas portas', () => {
    expect(roomPath('quarto', 'sala')).toEqual(['quarto', 'corredor', 'entrada', 'sala']);
    expect(roomPath('cozinha', 'sala')).toEqual(['cozinha', 'jantar', 'sala']);
    const pts = waypointsTo(2, -4, 2, 4);
    expect(pts[pts.length - 1]).toEqual([2, 4]);
    expect(pts).toHaveLength(3); // porta do quarto, porta da cozinha, destino
    expect(pathLength(2, -4, 2, 4)).toBeGreaterThan(8);
  });

  it('esconderijos ficam no cômodo certo e fora da parede', () => {
    for (const c of CLOSETS) {
      expect(roomAt(...c.front), c.id).toBe(c.room);
      expect(roomAt(...c.exit), c.id).toBe(c.room);
      expect(roomAt(...c.inside), c.id).toBe(c.room);
    }
  });

  it('objetos estão nos cômodos declarados', () => {
    for (const o of OBJECTS) expect(roomAt(o.pos[0], o.pos[2]), o.id).toBe(o.room);
  });

  it('colisores existem', () => {
    expect(STATIC_COLLIDERS.length).toBeGreaterThan(40);
  });

  it('o prompt do fantasma cita todos os cômodos', () => {
    const prompt = readFileSync(new URL('../../worker/prompts/ghost-prompt.md', import.meta.url), 'utf8');
    for (const r of ROOMS) expect(prompt, r).toContain(r);
  });

  it('normaliza nome do diário', () => {
    expect(normalizeName('  Antônio Ribeiro')).toBe('antonio');
    expect(normalizeName('JOSÉ')).toBe('jose');
  });
});
