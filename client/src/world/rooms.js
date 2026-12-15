// Planta da casa em dados puros (sem three.js), usada pelo host, pelo cenário e pelos testes.
// Eixos: x para leste, z para sul, metros. Vista de cima (a van fica a leste, x ~ 29):
//
//  z=-7 +--------+---------+-------+----------+----------+
//       | Quarto |Quartinho|Banheiro|Escritório|  Hall de |
//       |  [GR]  |  [arm]  |       |          | entrada  D frente -> van
//  z=-2 +---D----+----D----+---D---+----D-----+          |
//       |               Corredor                D        |
//  z=0  +----D----+----arco----+------------------+--D----+
//       | Cozinha D   Jantar   arco           Sala         |
//  fundos D [desp]|            |                           |
//  z=7  +---------+------------+---------------------------+
//      x=0       x=5          x=10       x=12   x=16      x=20

import { ADJACENCY } from '../../../shared/game-defs.js';

export const WALL_H = 2.8;
export const WALL_T = 0.2;
export const DOOR_W = 1.0;
export const DOOR_H = 2.1;
export const EYE_H = 1.6;
export const PLAYER_R = 0.3;

export const HOUSE = { x0: 0, x1: 20, z0: -7, z1: 7 };
export const OUTSIDE = { x0: -8, x1: 35, z0: -15, z1: 15 };

export const ROOM_RECTS = {
  quarto: { x0: 0, x1: 5, z0: -7, z1: -2 },
  quartinho: { x0: 5, x1: 9, z0: -7, z1: -2 },
  banheiro: { x0: 9, x1: 12, z0: -7, z1: -2 },
  escritorio: { x0: 12, x1: 16, z0: -7, z1: -2 },
  corredor: { x0: 0, x1: 16, z0: -2, z1: 0 },
  entrada: { x0: 16, x1: 20, z0: -7, z1: 0 },
  sala: { x0: 10, x1: 20, z0: 0, z1: 7 },
  jantar: { x0: 5, x1: 10, z0: 0, z1: 7 },
  cozinha: { x0: 0, x1: 5, z0: 0, z1: 7 },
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

// Portas. wall 'h' = parede horizontal (z constante, o vão corre em x); 'v' = parede vertical
// (x constante, o vão corre em z). arch = passagem sem folha (não fecha nem tranca).
// swing = cômodo para onde a folha abre.
export const DOORS = [
  { id: 'quarto', wall: 'h', x: 3.8, z: -2, rooms: ['quarto', 'corredor'], swing: 'quarto' },
  { id: 'quartinho', wall: 'h', x: 7.8, z: -2, rooms: ['quartinho', 'corredor'], swing: 'quartinho' },
  { id: 'banheiro', wall: 'h', x: 10.5, z: -2, rooms: ['banheiro', 'corredor'], swing: 'banheiro' },
  { id: 'escritorio', wall: 'h', x: 14.6, z: -2, rooms: ['escritorio', 'corredor'], swing: 'escritorio' },
  { id: 'hall', wall: 'v', x: 16, z: -1, rooms: ['corredor', 'entrada'], swing: 'entrada' },
  { id: 'cozinha', wall: 'h', x: 3.0, z: 0, rooms: ['cozinha', 'corredor'], swing: 'cozinha' },
  { id: 'copa', wall: 'v', x: 5, z: 2.0, rooms: ['cozinha', 'jantar'], swing: 'cozinha' },
  { id: 'sala', wall: 'h', x: 18, z: 0, rooms: ['sala', 'entrada'], swing: 'sala' },
  { id: 'arco_jantar', wall: 'h', x: 7.5, z: 0, w: 1.4, rooms: ['jantar', 'corredor'], arch: true },
  { id: 'arco_sala', wall: 'v', x: 10, z: 3.5, w: 1.8, rooms: ['jantar', 'sala'], arch: true },
  { id: 'frente', wall: 'v', x: 20, z: -3.5, w: 1.1, rooms: ['entrada', 'fora'], swing: 'entrada', outer: true },
  { id: 'fundos', wall: 'v', x: 0, z: 5, rooms: ['cozinha', 'fora'], swing: 'cozinha', outer: true },
].map((d) => ({ w: DOOR_W, ...d }));

export const DOOR_BY_ID = Object.fromEntries(DOORS.map((d) => [d.id, d]));

// Ângulo (rad, em torno de y) da folha totalmente aberta.
export function doorOpenAngle(d) {
  const [cx, cz] = d.swing === 'fora' ? [d.x + 1, d.z] : roomCenter(d.swing);
  return d.wall === 'v' ? Math.sign(cx - d.x) * (Math.PI / 2) : -Math.sign(cz - d.z) * (Math.PI / 2);
}

export function doorsOfRoom(room) {
  return DOORS.filter((d) => d.rooms.includes(room));
}

export function doorBetween(a, b) {
  return DOORS.find((d) => d.rooms.includes(a) && d.rooms.includes(b));
}

// Janelas (só visual; a parede continua bloqueando).
export const WINDOWS = [
  { wall: 'v', x: 0, z: -5.0, w: 1.0, room: 'quarto' },
  { wall: 'h', z: -7, x: 7.1, w: 1.1, room: 'quartinho' },
  { wall: 'h', z: -7, x: 11.4, w: 0.6, y0: 1.5, room: 'banheiro' },
  { wall: 'h', z: -7, x: 13.8, w: 1.2, room: 'escritorio' },
  { wall: 'v', x: 20, z: -1.3, w: 0.9, room: 'entrada' },
  { wall: 'h', z: 7, x: 11.6, w: 1.3, room: 'sala' },
  { wall: 'h', z: 7, x: 17.2, w: 1.3, room: 'sala' },
  { wall: 'v', x: 20, z: 4.6, w: 1.2, room: 'sala' },
  { wall: 'h', z: 7, x: 7.5, w: 1.3, room: 'jantar' },
  { wall: 'h', z: 7, x: 1.9, w: 1.0, y0: 1.5, room: 'cozinha' },
].map((w) => ({ y0: 0.9, y1: 2.15, ...w }));

// Paredes como linhas; os vãos das portas viram buracos na colisão.
export const WALL_LINES = [
  { wall: 'h', z: -7, a: 0, b: 20, outer: true },
  { wall: 'h', z: 7, a: 0, b: 20, outer: true },
  { wall: 'v', x: 0, a: -7, b: 7, outer: true },
  { wall: 'v', x: 20, a: -7, b: 7, outer: true },
  { wall: 'h', z: -2, a: 0, b: 16 },
  { wall: 'h', z: 0, a: 0, b: 20 },
  { wall: 'v', x: 5, a: -7, b: -2 },
  { wall: 'v', x: 9, a: -7, b: -2 },
  { wall: 'v', x: 12, a: -7, b: -2 },
  { wall: 'v', x: 16, a: -7, b: 0 },
  { wall: 'v', x: 5, a: 0, b: 7 },
  { wall: 'v', x: 10, a: 0, b: 7 },
];

const EPS = 1e-6;
const along = (o) => (o.wall === 'h' ? o.x : o.z);
const fixedOf = (o) => (o.wall === 'h' ? o.z : o.x);

// Portas e janelas que ficam numa linha de parede, dentro do trecho [a,b].
export function openingsOn(wall, fixed, a, b, { windows = true } = {}) {
  const list = [];
  for (const d of DOORS) {
    if (d.wall === wall && Math.abs(fixedOf(d) - fixed) < EPS && along(d) > a && along(d) < b) {
      list.push({ c: along(d), w: d.w, y0: 0, y1: DOOR_H, door: d });
    }
  }
  if (windows) {
    for (const w of WINDOWS) {
      if (w.wall === wall && Math.abs(fixedOf(w) - fixed) < EPS && along(w) > a && along(w) < b) {
        list.push({ c: along(w), w: w.w, y0: w.y0, y1: w.y1, window: w });
      }
    }
  }
  return list.sort((p, q) => p.c - q.c);
}

function lineBoxes(line) {
  const h = WALL_T / 2;
  const cuts = openingsOn(line.wall, fixedOf(line), line.a, line.b, { windows: false });
  const pieces = [];
  let start = line.a - h;
  for (const o of cuts) {
    pieces.push([start, o.c - o.w / 2]);
    start = o.c + o.w / 2;
  }
  pieces.push([start, line.b + h]);
  return pieces
    .filter(([p0, p1]) => p1 - p0 > 0.01)
    .map(([p0, p1]) =>
      line.wall === 'v'
        ? { x0: line.x - h, x1: line.x + h, z0: p0, z1: p1, h: WALL_H }
        : { x0: p0, x1: p1, z0: line.z - h, z1: line.z + h, h: WALL_H }
    );
}

export const WALLS = WALL_LINES.flatMap(lineBoxes);

export function doorClosedBox(d) {
  return d.wall === 'v'
    ? { x0: d.x - 0.06, x1: d.x + 0.06, z0: d.z - d.w / 2, z1: d.z + d.w / 2, h: DOOR_H }
    : { x0: d.x - d.w / 2, x1: d.x + d.w / 2, z0: d.z - 0.06, z1: d.z + 0.06, h: DOOR_H };
}

// Móveis. face = para onde fica a frente do móvel (n = -z, s = +z, e = +x, w = -x).
// collide: false para tapetes e coisas que não seguram ninguém.
export const FURNITURE = [
  // Quarto do casal
  { id: 'cama', type: 'bed', room: 'quarto', x0: 1.4, z0: -6.9, x1: 3.2, z1: -4.8, h: 1.15, face: 's' },
  { id: 'criado1', type: 'nightstand', room: 'quarto', x0: 0.82, z0: -6.9, x1: 1.32, z1: -6.45, h: 0.55, face: 's' },
  { id: 'criado2', type: 'nightstand', room: 'quarto', x0: 3.28, z0: -6.9, x1: 3.78, z1: -6.45, h: 0.55, face: 's' },
  { id: 'guarda_roupa', type: 'wardrobe', room: 'quarto', x0: 4.35, z0: -6.75, x1: 4.9, z1: -4.85, h: 2.2, face: 'w' },
  { id: 'comoda', type: 'dresser', room: 'quarto', x0: 0.1, z0: -3.9, x1: 0.6, z1: -2.7, h: 0.9, face: 'e' },
  { id: 'tapete_q', type: 'rug', room: 'quarto', x0: 1.0, z0: -5.4, x1: 3.6, z1: -3.0, h: 0.01, collide: false, opts: { tone: 0 } },

  // Quarto das crianças
  { id: 'caminha', type: 'bed', room: 'quartinho', x0: 5.15, z0: -6.9, x1: 6.15, z1: -5.1, h: 0.9, face: 's', opts: { kid: true } },
  { id: 'bau', type: 'toychest', room: 'quartinho', x0: 6.7, z0: -6.95, x1: 7.5, z1: -6.5, h: 0.5, face: 's' },
  { id: 'armario_kid', type: 'wardrobe', room: 'quartinho', x0: 8.4, z0: -5.6, x1: 8.9, z1: -4.1, h: 1.9, face: 'w', opts: { kid: true } },
  { id: 'cavalinho', type: 'rockinghorse', room: 'quartinho', x0: 6.85, z0: -4.4, x1: 7.15, z1: -3.6, h: 0.75, face: 'e' },
  { id: 'mesinha_kid', type: 'kidtable', room: 'quartinho', x0: 5.3, z0: -3.9, x1: 6.1, z1: -3.1, h: 0.5, face: 's' },
  { id: 'tapete_k', type: 'rug', room: 'quartinho', x0: 5.8, z0: -5.2, x1: 7.9, z1: -3.0, h: 0.01, collide: false, opts: { tone: 2, round: true } },

  // Banheiro
  { id: 'banheira', type: 'bathtub', room: 'banheiro', x0: 9.15, z0: -6.9, x1: 10.85, z1: -6.15, h: 0.62, face: 's' },
  { id: 'privada', type: 'toilet', room: 'banheiro', x0: 11.35, z0: -5.25, x1: 11.9, z1: -4.6, h: 0.8, face: 'w' },
  { id: 'pia', type: 'sink', room: 'banheiro', x0: 9.1, z0: -4.45, x1: 9.6, z1: -3.8, h: 0.88, face: 'e' },

  // Escritório
  { id: 'escrivaninha', type: 'desk', room: 'escritorio', x0: 13.0, z0: -6.9, x1: 14.6, z1: -6.2, h: 0.78, face: 's' },
  { id: 'cadeira_esc', type: 'chair', room: 'escritorio', x0: 13.55, z0: -6.0, x1: 14.05, z1: -5.5, h: 0.95, face: 'n' },
  { id: 'estante_e1', type: 'bookshelf', room: 'escritorio', x0: 15.5, z0: -6.7, x1: 15.9, z1: -4.4, h: 2.1, face: 'w' },
  { id: 'estante_e2', type: 'bookshelf', room: 'escritorio', x0: 12.1, z0: -5.8, x1: 12.5, z1: -3.7, h: 2.1, face: 'e' },
  { id: 'poltrona_esc', type: 'armchair', room: 'escritorio', x0: 12.9, z0: -3.4, x1: 13.7, z1: -2.6, h: 0.95, face: 'e', opts: { color: 0x3c2a22 } },

  // Corredor
  { id: 'mesa_tel', type: 'sidetable', room: 'corredor', x0: 0.1, z0: -1.5, x1: 0.5, z1: -0.5, h: 0.8, face: 'e' },
  { id: 'passadeira', type: 'rug', room: 'corredor', x0: 1.0, z0: -1.35, x1: 15.2, z1: -0.65, h: 0.01, collide: false, opts: { tone: 1, runner: true } },

  // Hall de entrada
  { id: 'relogio', type: 'clock', room: 'entrada', x0: 17.7, z0: -6.95, x1: 18.3, z1: -6.5, h: 2.15, face: 's' },
  { id: 'cabideiro', type: 'coatrack', room: 'entrada', x0: 16.45, z0: -6.75, x1: 16.85, z1: -6.35, h: 1.8, face: 's' },
  { id: 'banco', type: 'bench', room: 'entrada', x0: 16.1, z0: -5.6, x1: 16.55, z1: -3.8, h: 0.48, face: 'e' },
  { id: 'console', type: 'console', room: 'entrada', x0: 19.55, z0: -6.4, x1: 19.95, z1: -5.2, h: 0.82, face: 'w' },
  { id: 'tapete_h', type: 'rug', room: 'entrada', x0: 17.0, z0: -5.0, x1: 19.4, z1: -2.0, h: 0.01, collide: false, opts: { tone: 3 } },

  // Sala de estar
  { id: 'lareira', type: 'fireplace', room: 'sala', x0: 13.4, z0: 6.45, x1: 15.0, z1: 6.95, h: 1.25, face: 'n' },
  { id: 'sofa', type: 'sofa', room: 'sala', x0: 13.0, z0: 3.6, x1: 15.4, z1: 4.5, h: 0.9, face: 's', opts: { color: 0x4a2a2a } },
  { id: 'mesa_centro', type: 'coffeetable', room: 'sala', x0: 13.6, z0: 4.9, x1: 14.8, z1: 5.5, h: 0.45, face: 's' },
  { id: 'poltrona1', type: 'armchair', room: 'sala', x0: 11.6, z0: 4.9, x1: 12.4, z1: 5.7, h: 0.95, face: 'e', opts: { color: 0x2f3a2a } },
  { id: 'poltrona2', type: 'armchair', room: 'sala', x0: 16.0, z0: 4.9, x1: 16.8, z1: 5.7, h: 0.95, face: 'w', opts: { color: 0x2f3a2a } },
  { id: 'piano', type: 'piano', room: 'sala', x0: 11.0, z0: 0.1, x1: 12.5, z1: 0.7, h: 1.25, face: 's' },
  { id: 'estante_s', type: 'bookshelf', room: 'sala', x0: 14.2, z0: 0.1, x1: 15.8, z1: 0.5, h: 2.0, face: 's' },
  { id: 'cadeira_balanco', type: 'rockingchair', room: 'sala', x0: 18.7, z0: 5.7, x1: 19.5, z1: 6.5, h: 1.1, face: 'w' },
  { id: 'tv', type: 'tv', room: 'sala', x0: 19.4, z0: 2.6, x1: 19.95, z1: 3.6, h: 1.05, face: 'w' },
  { id: 'tapete_s', type: 'rug', room: 'sala', x0: 12.4, z0: 3.2, x1: 16.2, z1: 6.0, h: 0.01, collide: false, opts: { tone: 0 } },

  // Sala de jantar
  { id: 'mesa_jantar', type: 'diningtable', room: 'jantar', x0: 6.1, z0: 2.7, x1: 8.9, z1: 4.9, h: 0.78, face: 's' },
  { id: 'cristaleira', type: 'chinacabinet', room: 'jantar', x0: 9.45, z0: 5.0, x1: 9.9, z1: 6.6, h: 2.0, face: 'w' },
  { id: 'aparador', type: 'sideboard', room: 'jantar', x0: 5.1, z0: 3.5, x1: 5.55, z1: 5.5, h: 0.85, face: 'e' },
  { id: 'tapete_j', type: 'rug', room: 'jantar', x0: 5.9, z0: 2.4, x1: 9.1, z1: 5.2, h: 0.01, collide: false, opts: { tone: 1 } },

  // Cozinha
  { id: 'bancada', type: 'counter', room: 'cozinha', x0: 0.1, z0: 6.35, x1: 3.5, z1: 6.95, h: 0.92, face: 'n', opts: { sinkAt: 1.9, uppers: [[0.15, 1.25], [2.55, 3.45]] } },
  { id: 'fogao', type: 'stove', room: 'cozinha', x0: 3.55, z0: 6.35, x1: 4.25, z1: 6.95, h: 0.92, face: 'n' },
  { id: 'geladeira', type: 'fridge', room: 'cozinha', x0: 4.25, z0: 5.35, x1: 4.95, z1: 6.05, h: 1.75, face: 'w' },
  { id: 'mesa_coz', type: 'kitchentable', room: 'cozinha', x0: 1.5, z0: 2.7, x1: 3.2, z1: 4.3, h: 0.77, face: 's' },
  { id: 'despensa', type: 'pantry', room: 'cozinha', x0: 0.05, z0: 0.6, x1: 0.6, z1: 1.8, h: 2.1, face: 'e' },
];

// Armários onde dá para se esconder. front = onde o jogador precisa estar; inside = câmera
// escondida; yaw = para onde a câmera olha lá dentro.
export const CLOSETS = [
  { id: 'guarda_roupa', room: 'quarto', label: 'guarda-roupa', front: [3.9, -5.8], inside: [4.62, -5.8], exit: [3.85, -5.8], yaw: Math.PI / 2 },
  { id: 'armario_kid', room: 'quartinho', label: 'armário', front: [7.95, -4.85], inside: [8.65, -4.85], exit: [7.9, -4.85], yaw: Math.PI / 2 },
  { id: 'despensa', room: 'cozinha', label: 'despensa', front: [1.05, 1.2], inside: [0.33, 1.2], exit: [1.1, 1.2], yaw: -Math.PI / 2 },
];
export const CLOSET_BY_ID = Object.fromEntries(CLOSETS.map((c) => [c.id, c]));

// Objetos que o fantasma pode arremessar. size = [largura, altura, profundidade].
export const OBJECTS = [
  { id: 'livro_q', kind: 'book', room: 'quarto', pos: [1.05, 0.58, -6.68], size: [0.2, 0.05, 0.15], color: 0x6a2a20 },
  { id: 'boneca', kind: 'doll', room: 'quarto', pos: [2.7, 0.62, -5.3], size: [0.14, 0.3, 0.1], color: 0xc89a8a },
  { id: 'porta_retrato', kind: 'frame', room: 'quarto', pos: [0.35, 0.99, -3.5], size: [0.05, 0.18, 0.14], color: 0x6a5a3a },
  { id: 'ursinho', kind: 'teddy', room: 'quartinho', pos: [5.65, 0.6, -6.3], size: [0.22, 0.26, 0.16], color: 0x8a6a48 },
  { id: 'bola', kind: 'ball', room: 'quartinho', pos: [6.4, 0.11, -3.2], size: [0.22, 0.22, 0.22], color: 0xa02a22 },
  { id: 'cubo', kind: 'block', room: 'quartinho', pos: [5.6, 0.55, -3.5], size: [0.08, 0.08, 0.08], color: 0x3a6aa0 },
  { id: 'sabonete', kind: 'soap', room: 'banheiro', pos: [9.4, 0.9, -4.3], size: [0.08, 0.03, 0.05], color: 0xe8d8b0 },
  { id: 'frasco', kind: 'bottle', room: 'banheiro', pos: [10.6, 0.7, -6.75], size: [0.07, 0.18, 0.07], color: 0x3a6a5a },
  { id: 'livro_e', kind: 'book', room: 'escritorio', pos: [13.3, 0.81, -6.5], size: [0.22, 0.05, 0.16], color: 0x22304a },
  { id: 'xicara', kind: 'mug', room: 'escritorio', pos: [14.3, 0.83, -6.45], size: [0.08, 0.09, 0.08], color: 0xe8e0d0 },
  { id: 'telefone', kind: 'phone', room: 'corredor', pos: [0.3, 0.86, -1.2], size: [0.2, 0.1, 0.18], color: 0x111111 },
  { id: 'vaso_c', kind: 'vase', room: 'corredor', pos: [0.3, 0.95, -0.75], size: [0.14, 0.3, 0.14], color: 0x5a6a7a },
  { id: 'chapeu', kind: 'hat', room: 'entrada', pos: [16.32, 0.53, -4.4], size: [0.3, 0.12, 0.3], color: 0x2a2420 },
  { id: 'vaso_h', kind: 'vase', room: 'entrada', pos: [19.75, 0.98, -5.6], size: [0.15, 0.32, 0.15], color: 0x8a7a50 },
  { id: 'livro_s', kind: 'book', room: 'sala', pos: [14.0, 0.48, 5.15], size: [0.22, 0.05, 0.16], color: 0x7a2a20 },
  { id: 'controle', kind: 'remote', room: 'sala', pos: [14.45, 0.47, 5.3], size: [0.05, 0.03, 0.16], color: 0x111111 },
  { id: 'castical', kind: 'candle', room: 'sala', pos: [14.6, 1.33, 6.68], size: [0.08, 0.25, 0.08], color: 0xb08a40 },
  { id: 'prato_j', kind: 'plate', room: 'jantar', pos: [7.0, 0.79, 3.3], size: [0.24, 0.02, 0.24], color: 0xe8e2d0 },
  { id: 'taca', kind: 'glass', room: 'jantar', pos: [7.9, 0.83, 4.3], size: [0.07, 0.15, 0.07], color: 0xaabbcc },
  { id: 'castical_j', kind: 'candle', room: 'jantar', pos: [7.5, 0.91, 3.8], size: [0.08, 0.25, 0.08], color: 0xb08a40 },
  { id: 'panela', kind: 'pan', room: 'cozinha', pos: [3.9, 1.0, 6.62], size: [0.3, 0.14, 0.3], color: 0x555555 },
  { id: 'caneca', kind: 'mug', room: 'cozinha', pos: [2.0, 0.82, 3.3], size: [0.09, 0.11, 0.09], color: 0xdddddd },
  { id: 'prato_c', kind: 'plate', room: 'cozinha', pos: [2.6, 0.78, 3.8], size: [0.24, 0.02, 0.24], color: 0xe8e2d0 },
];

// Interruptores: um por cômodo, ao lado de uma porta. n = para onde a placa aponta.
export const SWITCHES = [
  { room: 'quarto', x: 2.8, z: -2.115, n: [0, -1] },
  { room: 'quartinho', x: 6.9, z: -2.115, n: [0, -1] },
  { room: 'banheiro', x: 9.6, z: -2.115, n: [0, -1] },
  { room: 'escritorio', x: 13.7, z: -2.115, n: [0, -1] },
  { room: 'corredor', x: 15.5, z: -1.885, n: [0, 1] },
  { room: 'entrada', x: 19.885, z: -2.5, n: [-1, 0] },
  { room: 'cozinha', x: 3.9, z: 0.115, n: [0, 1] },
  { room: 'jantar', x: 8.7, z: 0.115, n: [0, 1] },
  { room: 'sala', x: 17.1, z: 0.115, n: [0, 1] },
];

// Lâmpadas de cada cômodo (um interruptor acende todas).
export const LIGHTS = {
  quarto: [[2.5, -4.5]],
  quartinho: [[7, -4.5]],
  banheiro: [[10.5, -4.5]],
  escritorio: [[14, -4.5]],
  corredor: [[3.5, -1], [12.5, -1]],
  entrada: [[18, -3.5]],
  sala: [[12.6, 3.6], [17, 3.6]],
  jantar: [[7.5, 3.8]],
  cozinha: [[2.5, 3.5]],
};

// Van: comprida em x, traseira (portas abertas) virada para a casa.
export const VAN = { x: 29, z: -3.5, l: 5.0, w: 2.2, h: 2.3 };
export const SPAWNS = [
  [25.0, -4.4], [25.0, -2.6], [25.8, -4.0], [25.8, -3.0],
];

// Varanda da frente e quintal.
export const PORCH = { x0: 20, x1: 22.6, z0: -6.0, z1: -1.0 };
export const WELL = { x: -4.2, z: 3.2, r: 0.75 };
export const TREES = [
  { x: -4.5, z: -10.5, kind: 'dead', s: 1.1 },
  { x: 3.5, z: -11.5, kind: 'pine', s: 1.0 },
  { x: 11.5, z: -12.0, kind: 'dead', s: 1.3 },
  { x: 19.5, z: -11.0, kind: 'pine', s: 1.2 },
  { x: 27.5, z: -11.5, kind: 'dead', s: 1.0 },
  { x: 32.5, z: -7.5, kind: 'pine', s: 1.1 },
  { x: 32.0, z: 9.0, kind: 'dead', s: 1.2 },
  { x: 25.0, z: 8.0, kind: 'pine', s: 1.3 },
  { x: 15.5, z: 11.5, kind: 'dead', s: 1.0 },
  { x: 5.5, z: 12.0, kind: 'pine', s: 1.1 },
  { x: -3.5, z: 11.0, kind: 'dead', s: 1.2 },
  { x: -5.5, z: -3.5, kind: 'pine', s: 0.9 },
  { x: 24.0, z: 3.0, kind: 'dead', s: 0.9 },
];

// Caixas de colisão fixas (paredes, móveis, van, árvores, poço, cerca).
const FENCE_T = 0.6;
export const STATIC_COLLIDERS = [
  ...WALLS,
  ...FURNITURE.filter((f) => f.collide !== false),
  { x0: VAN.x - VAN.l / 2, x1: VAN.x + VAN.l / 2, z0: VAN.z - VAN.w / 2, z1: VAN.z + VAN.w / 2, h: VAN.h },
  { x0: WELL.x - WELL.r, x1: WELL.x + WELL.r, z0: WELL.z - WELL.r, z1: WELL.z + WELL.r, h: 1 },
  ...TREES.map((t) => ({ x0: t.x - 0.3, x1: t.x + 0.3, z0: t.z - 0.3, z1: t.z + 0.3, h: 4 })),
  { x0: PORCH.x1 - 0.3, x1: PORCH.x1 - 0.1, z0: PORCH.z0, z1: PORCH.z0 + 0.2, h: 2.5 },
  { x0: PORCH.x1 - 0.3, x1: PORCH.x1 - 0.1, z0: PORCH.z1 - 0.2, z1: PORCH.z1, h: 2.5 },
  { x0: OUTSIDE.x1, x1: OUTSIDE.x1 + FENCE_T, z0: OUTSIDE.z0, z1: OUTSIDE.z1, h: 3 },
  { x0: OUTSIDE.x0 - FENCE_T, x1: OUTSIDE.x0, z0: OUTSIDE.z0, z1: OUTSIDE.z1, h: 3 },
  { x0: OUTSIDE.x0, x1: OUTSIDE.x1, z0: OUTSIDE.z0 - FENCE_T, z1: OUTSIDE.z0, h: 3 },
  { x0: OUTSIDE.x0, x1: OUTSIDE.x1, z0: OUTSIDE.z1, z1: OUTSIDE.z1 + FENCE_T, h: 3 },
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

// Caminho entre cômodos pelas portas (busca em largura no grafo de vizinhança).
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

// Pontos por onde o fantasma passa: o meio de cada porta no caminho, depois o destino.
// Todo cômodo é um retângulo, então dentro dele a linha reta não atravessa parede.
export function waypointsTo(fromX, fromZ, toX, toZ) {
  const a = roomAt(fromX, fromZ);
  const b = roomAt(toX, toZ);
  const rooms = roomPath(a === 'fora' ? 'entrada' : a, b === 'fora' ? 'entrada' : b) || [a];
  const pts = [];
  for (let i = 0; i < rooms.length - 1; i++) {
    const d = doorBetween(rooms[i], rooms[i + 1]);
    if (d) pts.push([d.x, d.z]);
  }
  pts.push([toX, toZ]);
  return pts;
}

// Distância percorrendo as portas (para o fantasma escolher quem caçar).
export function pathLength(fromX, fromZ, toX, toZ) {
  let len = 0;
  let px = fromX;
  let pz = fromZ;
  for (const [x, z] of waypointsTo(fromX, fromZ, toX, toZ)) {
    len += Math.hypot(x - px, z - pz);
    px = x;
    pz = z;
  }
  return len;
}
