// Planta da casa em dados puros (sem three.js), usada pelo host e pelo cenário.
// Eixos: x para leste, z para sul, metros. Vista de cima:
//
//   z=-5 +---------+-----+-----------+
//        | Quarto  |     |           |
//        |  [arm.] D  C  |           |
//   z=0  +---------+  o  D   Sala    D  -> Van (x ~ 16)
//        | Cozinha D  r  |           |
//   z=5  +---------+-----+-----------+
//       x=0       x=4   x=6         x=11

import { ADJACENCY } from '../../../shared/game-defs.js';

export const WALL_H = 2.6;
export const WALL_T = 0.2;
export const DOOR_W = 1.0;
export const DOOR_H = 2.1;
export const EYE_H = 1.6;
export const PLAYER_R = 0.3;

export const HOUSE = { x0: 0, x1: 11, z0: -5, z1: 5 };
export const OUTSIDE = { x0: 11, x1: 21, z0: -9, z1: 9 };

export const ROOM_RECTS = {
  quarto: { x0: 0, x1: 4, z0: -5, z1: 0 },
  cozinha: { x0: 0, x1: 4, z0: 0, z1: 5 },
  corredor: { x0: 4, x1: 6, z0: -5, z1: 5 },
  sala: { x0: 6, x1: 11, z0: -5, z1: 5 },
};

export function roomAt(x, z) {
  for (const [id, r] of Object.entries(ROOM_RECTS)) {
    if (x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return id;
  }
  return 'fora';
}

export function roomCenter(id) {
  const r = ROOM_RECTS[id];
  return [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2];
}

export function randomPointInRoom(id, margin = 0.7, rnd = Math.random) {
  const r = ROOM_RECTS[id];
  return [
    r.x0 + margin + rnd() * (r.x1 - r.x0 - 2 * margin),
    r.z0 + margin + rnd() * (r.z1 - r.z0 - 2 * margin),
  ];
}

// Portas: todas ficam em paredes com x constante. A folha gira em torno da dobradiça (z mínimo).
export const DOORS = [
  { id: 'quarto', x: 4, z: -2.5, rooms: ['quarto', 'corredor'] },
  { id: 'cozinha', x: 4, z: 2.5, rooms: ['cozinha', 'corredor'] },
  { id: 'sala', x: 6, z: 0, rooms: ['sala', 'corredor'] },
  { id: 'frente', x: 11, z: 0, rooms: ['sala', 'fora'] },
];

export function doorsOfRoom(room) {
  return DOORS.filter((d) => d.rooms.includes(room));
}

export function doorBetween(a, b) {
  return DOORS.find((d) => d.rooms.includes(a) && d.rooms.includes(b));
}

// Paredes: segmentos com vãos de porta. Viram caixas (AABB) para colisão e para o cenário.
const SEGMENTS = [
  { a: [0, -5], b: [11, -5] },
  { a: [0, 5], b: [11, 5] },
  { a: [0, -5], b: [0, 5] },
  { a: [11, -5], b: [11, 5], doors: [0] },
  { a: [4, -5], b: [4, 5], doors: [-2.5, 2.5] },
  { a: [0, 0], b: [4, 0] },
  { a: [6, -5], b: [6, 5], doors: [0] },
];

function segmentBoxes(seg) {
  const h = WALL_T / 2;
  const vertical = seg.a[0] === seg.b[0];
  const [s0, s1] = vertical ? [seg.a[1], seg.b[1]] : [seg.a[0], seg.b[0]];
  const cuts = (seg.doors || []).map((c) => [c - DOOR_W / 2, c + DOOR_W / 2]).sort((p, q) => p[0] - q[0]);
  const pieces = [];
  let start = s0 - h;
  for (const [g0, g1] of cuts) {
    pieces.push([start, g0]);
    start = g1;
  }
  pieces.push([start, s1 + h]);
  return pieces
    .filter(([p0, p1]) => p1 - p0 > 0.01)
    .map(([p0, p1]) =>
      vertical
        ? { x0: seg.a[0] - h, x1: seg.a[0] + h, z0: p0, z1: p1, h: WALL_H }
        : { x0: p0, x1: p1, z0: seg.a[1] - h, z1: seg.a[1] + h, h: WALL_H }
    );
}

export const WALLS = SEGMENTS.flatMap(segmentBoxes);

// Vigas acima das portas (só visual).
export const LINTELS = DOORS.map((d) => ({
  x0: d.x - WALL_T / 2, x1: d.x + WALL_T / 2,
  z0: d.z - DOOR_W / 2, z1: d.z + DOOR_W / 2,
  y0: DOOR_H, h: WALL_H - DOOR_H,
}));

export function doorClosedBox(d) {
  return { x0: d.x - 0.06, x1: d.x + 0.06, z0: d.z - DOOR_W / 2, z1: d.z + DOOR_W / 2, h: DOOR_H };
}

// Móveis (colidem). cor em hex.
export const FURNITURE = [
  { id: 'cama', room: 'quarto', x0: 0.2, z0: -4.8, x1: 2.0, z1: -2.7, h: 0.5, color: 0x5a3f3a },
  { id: 'armario', room: 'quarto', x0: 2.5, z0: -4.95, x1: 3.7, z1: -4.35, h: 2.1, color: 0x3b2a1e },
  { id: 'criado', room: 'quarto', x0: 0.2, z0: -2.6, x1: 0.7, z1: -2.1, h: 0.55, color: 0x3b2a1e },
  { id: 'balcao', room: 'cozinha', x0: 0.1, z0: 0.9, x1: 0.7, z1: 4.1, h: 0.95, color: 0x6d6a60 },
  { id: 'geladeira', room: 'cozinha', x0: 0.1, z0: 4.2, x1: 0.85, z1: 4.9, h: 1.9, color: 0xb8b8b0 },
  { id: 'mesa', room: 'cozinha', x0: 1.8, z0: 2.2, x1: 3.0, z1: 3.2, h: 0.75, color: 0x4a3426 },
  { id: 'aparador', room: 'corredor', x0: 5.55, z0: -4.6, x1: 5.95, z1: -3.8, h: 0.8, color: 0x3b2a1e },
  { id: 'sofa', room: 'sala', x0: 9.8, z0: -3.0, x1: 10.8, z1: -0.8, h: 0.8, color: 0x3d4a3a },
  { id: 'mesinha', room: 'sala', x0: 8.2, z0: -2.6, x1: 9.2, z1: -1.6, h: 0.45, color: 0x4a3426 },
  { id: 'rack', room: 'sala', x0: 7.5, z0: -4.9, x1: 9.5, z1: -4.5, h: 0.6, color: 0x2e2620 },
  { id: 'poltrona', room: 'sala', x0: 9.6, z0: 2.0, x1: 10.6, z1: 3.0, h: 0.8, color: 0x5a3030 },
  { id: 'estante', room: 'sala', x0: 6.25, z0: 3.0, x1: 6.65, z1: 4.8, h: 1.8, color: 0x2e2620 },
];

// Armário onde dá para se esconder.
export const CLOSET = {
  front: [3.1, -4.0], // onde o jogador precisa estar para entrar
  inside: [3.1, -4.65], // posição da câmera escondida
  exit: [3.1, -3.75],
};

// Objetos que o fantasma pode arremessar.
export const OBJECTS = [
  { id: 'livro', room: 'sala', pos: [8.6, 0.5, -2.1], size: [0.22, 0.05, 0.16], color: 0x7a2a20 },
  { id: 'vaso', room: 'sala', pos: [8.0, 0.75, -4.7], size: [0.15, 0.3, 0.15], color: 0x8a7a50 },
  { id: 'controle', room: 'sala', pos: [8.9, 0.48, -2.3], size: [0.05, 0.03, 0.16], color: 0x111111 },
  { id: 'caneca', room: 'cozinha', pos: [2.3, 0.82, 2.6], size: [0.09, 0.11, 0.09], color: 0xdddddd },
  { id: 'panela', room: 'cozinha', pos: [0.4, 1.02, 2.0], size: [0.3, 0.14, 0.3], color: 0x555555 },
  { id: 'prato', room: 'cozinha', pos: [2.6, 0.77, 2.9], size: [0.24, 0.02, 0.24], color: 0xe8e2d0 },
  { id: 'boneca', room: 'quarto', pos: [1.0, 0.62, -3.5], size: [0.14, 0.3, 0.1], color: 0xc89a8a },
  { id: 'livro2', room: 'quarto', pos: [0.45, 0.6, -2.35], size: [0.2, 0.05, 0.15], color: 0x2a3a6a },
  { id: 'retrato', room: 'corredor', pos: [5.75, 0.95, -4.2], size: [0.2, 0.25, 0.03], color: 0x6a5a3a },
];

// Interruptores: um por cômodo, na parede ao lado da porta. normal = para onde a placa aponta.
export const SWITCHES = [
  { room: 'quarto', x: 3.89, z: -1.8, normal: -1 },
  { room: 'cozinha', x: 3.89, z: 1.8, normal: -1 },
  { room: 'corredor', x: 5.89, z: -0.8, normal: -1 },
  { room: 'sala', x: 6.11, z: 0.8, normal: 1 },
];

export const LIGHTS = Object.fromEntries(Object.keys(ROOM_RECTS).map((r) => [r, [...roomCenter(r)]]));

export const VAN = { x: 16.5, z: 0, w: 2.2, h: 2.1, l: 4.6 };
export const SPAWNS = [
  [13.6, -1.2], [13.6, 1.2], [14.2, -0.4], [14.2, 0.4],
];

// Caixas de colisão fixas do cenário (paredes + móveis + van + limites do quintal).
export const STATIC_COLLIDERS = [
  ...WALLS,
  ...FURNITURE,
  { x0: VAN.x - VAN.w / 2, x1: VAN.x + VAN.w / 2, z0: VAN.z - VAN.l / 2, z1: VAN.z + VAN.l / 2, h: VAN.h },
  { x0: OUTSIDE.x1, x1: OUTSIDE.x1 + 1, z0: OUTSIDE.z0, z1: OUTSIDE.z1, h: 3 },
  { x0: OUTSIDE.x0, x1: OUTSIDE.x1, z0: OUTSIDE.z0 - 1, z1: OUTSIDE.z0, h: 3 },
  { x0: OUTSIDE.x0, x1: OUTSIDE.x1, z0: OUTSIDE.z1, z1: OUTSIDE.z1 + 1, h: 3 },
];

// Move um círculo (jogador) de (x,z) por (dx,dz), deslizando nas caixas. Eixo por eixo,
// em passos de até 10 cm para não atravessar parede fina num quadro lento.
export function moveWithCollision(x, z, dx, dz, boxes, r = PLAYER_R) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.1));
  for (let i = 0; i < steps; i++) [x, z] = moveStep(x, z, dx / steps, dz / steps, boxes, r);
  return [x, z];
}

function moveStep(x, z, dx, dz, boxes, r) {
  let nx = x + dx;
  for (const b of boxes) {
    if (z + r > b.z0 && z - r < b.z1 && nx + r > b.x0 && nx - r < b.x1) {
      nx = dx > 0 ? b.x0 - r - 1e-4 : dx < 0 ? b.x1 + r + 1e-4 : nx;
    }
  }
  let nz = z + dz;
  for (const b of boxes) {
    if (nx + r > b.x0 && nx - r < b.x1 && nz + r > b.z0 && nz - r < b.z1) {
      nz = dz > 0 ? b.z0 - r - 1e-4 : dz < 0 ? b.z1 + r + 1e-4 : nz;
    }
  }
  return [nx, nz];
}

// Caminho do fantasma até um ponto: passa pelo meio das portas quando muda de cômodo.
export function roomPath(from, to) {
  if (from === to) return [from];
  const prev = { [from]: null };
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of ADJACENCY[cur] || []) {
      if (!(n in prev)) {
        prev[n] = cur;
        queue.push(n);
      }
    }
  }
  if (!(to in prev)) return null;
  const path = [];
  for (let c = to; c; c = prev[c]) path.unshift(c);
  return path;
}

export function waypointsTo(fromX, fromZ, toX, toZ) {
  const a = roomAt(fromX, fromZ);
  const b = roomAt(toX, toZ);
  const rooms = roomPath(a === 'fora' ? 'sala' : a, b === 'fora' ? 'sala' : b) || [a];
  const pts = [];
  for (let i = 0; i < rooms.length - 1; i++) {
    const d = doorBetween(rooms[i], rooms[i + 1]);
    if (d) pts.push([d.x, d.z]);
  }
  pts.push([toX, toZ]);
  return pts;
}
