// Monta a casa (pisos, paredes, telhado, móveis, portas, luzes) e cuida do que se mexe nela.
import * as THREE from 'three';
import {
  WALL_LINES, DOORS, WINDOWS, FURNITURE, OBJECTS, SWITCHES, LIGHTS, HOUSE, CLOSETS,
  WALL_H, WALL_T, DOOR_H, ROOM_RECTS, STATIC_COLLIDERS, doorClosedBox, doorsOfRoom, openingsOn, doorOpenAngle,
} from './rooms.js';
import { materials, Batcher } from './materials.js';
import { buildFurniture, buildObject, box, cyl, fabricMat } from './props.js';
import { paintingTexture, glowTexture } from './textures.js';
import { buildExterior } from './exterior.js';

const HALF = WALL_T / 2;

const FLOORS = {
  quarto: 'floorWood', quartinho: 'floorWood', banheiro: 'floorBath', escritorio: 'floorWood',
  corredor: 'floorWood', entrada: 'floorParquet', sala: 'floorParquet', jantar: 'floorParquet', cozinha: 'floorKitchen',
};

// Paredes de cada cômodo: parte de cima, parte de baixo (lambri ou azulejo) e a altura da divisa.
const WALL_STYLE = {
  quarto: { upper: 'paperFloral' },
  quartinho: { upper: 'paperInfantil', lower: 'woodPainted', lowerH: 0.9 },
  banheiro: { upper: 'plasterGreen', lower: 'tiles', lowerH: 1.45 },
  escritorio: { upper: 'paperListras', lower: 'wainscot', lowerH: 0.95 },
  corredor: { upper: 'paperOcre', lower: 'wainscot', lowerH: 0.95 },
  entrada: { upper: 'paperDamasco', lower: 'wainscot', lowerH: 0.95 },
  sala: { upper: 'paperDamasco', lower: 'wainscot', lowerH: 0.95 },
  jantar: { upper: 'paperListras', lower: 'wainscot', lowerH: 0.95 },
  cozinha: { upper: 'plaster', lower: 'tiles', lowerH: 1.3 },
};

const PICTURES = [
  { x: 2.3, z: -6.9, y: 1.75, face: 's', w: 0.5, h: 0.62, art: 'portrait' },
  { x: 5.1, z: -4.0, y: 1.5, face: 'e', w: 0.55, h: 0.4, art: 'landscape' },
  { x: 1.8, z: -1.9, y: 1.6, face: 's', w: 0.38, h: 0.48, art: 'portrait' },
  { x: 5.5, z: -1.9, y: 1.6, face: 's', w: 0.38, h: 0.48, art: 'portrait' },
  { x: 9.3, z: -1.9, y: 1.6, face: 's', w: 0.38, h: 0.48, art: 'portrait' },
  { x: 12.6, z: -1.9, y: 1.6, face: 's', w: 0.38, h: 0.48, art: 'portrait' },
  { x: 1.5, z: -0.1, y: 1.6, face: 'n', w: 0.6, h: 0.42, art: 'landscape' },
  { x: 5.0, z: -0.1, y: 1.6, face: 'n', w: 0.38, h: 0.48, art: 'portrait' },
  { x: 11.0, z: -0.1, y: 1.6, face: 'n', w: 0.38, h: 0.48, art: 'portrait' },
  { x: 13.6, z: -0.1, y: 1.6, face: 'n', w: 0.6, h: 0.42, art: 'landscape' },
  { x: 19.9, z: -5.8, y: 1.65, face: 'w', w: 0.7, h: 0.9, art: 'portrait' },
  { x: 14.2, z: 6.59, y: 1.95, face: 'n', w: 1.0, h: 0.7, art: 'landscape' },
  { x: 5.1, z: 4.5, y: 1.6, face: 'e', w: 0.6, h: 0.8, art: 'portrait' },
  { x: 12.7, z: -2.1, y: 1.6, face: 'n', w: 0.45, h: 0.55, art: 'portrait' },
];

const CURTAINS = new Set(['quarto', 'quartinho', 'sala', 'jantar', 'escritorio']);

// ---------- geometria de parede ----------
// Retângulos sólidos de uma face de parede com vãos.
function solidRects(openings, s0, s1, H) {
  const rects = [];
  let p = s0;
  for (const o of openings) {
    const a = Math.max(s0, o.c - o.w / 2);
    const b = Math.min(s1, o.c + o.w / 2);
    if (a > p) rects.push({ a: p, b: a, y0: 0, y1: H });
    if (o.y0 > 0) rects.push({ a, b, y0: 0, y1: o.y0 });
    if (o.y1 < H) rects.push({ a, b, y0: o.y1, y1: H });
    p = Math.max(p, b);
  }
  if (s1 > p) rects.push({ a: p, b: s1, y0: 0, y1: H });
  return rects;
}

// Malha de quads numa linha de parede. wall 'h': s = x, plano z = fixed. 'v': s = z, plano x = fixed.
function faceMesh(rects, wall, fixed, normalSign, mat) {
  const pos = [];
  const nor = [];
  const n = wall === 'h' ? [0, 0, normalSign] : [normalSign, 0, 0];
  const P = (s, y) => (wall === 'h' ? [s, y, fixed] : [fixed, y, s]);
  for (const r of rects) {
    if (r.b - r.a < 1e-4 || r.y1 - r.y0 < 1e-4) continue;
    let q = [P(r.a, r.y0), P(r.b, r.y0), P(r.b, r.y1), P(r.a, r.y1)];
    // garante que a face aponta para a normal
    const e1 = q[1].map((v, i) => v - q[0][i]);
    const e2 = q[2].map((v, i) => v - q[0][i]);
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) q = [q[0], q[3], q[2], q[1]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(...q[i]);
      nor.push(...n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return new THREE.Mesh(g, mat);
}

function splitBand(rects, h) {
  const low = [];
  const high = [];
  for (const r of rects) {
    if (r.y0 < h) low.push({ ...r, y1: Math.min(r.y1, h) });
    if (r.y1 > h) high.push({ ...r, y0: Math.max(r.y0, h) });
  }
  return [low, high];
}

// Intervalos de uma linha sem os vãos que cortam a altura y.
function freeSpans(openings, s0, s1, y) {
  const out = [];
  let p = s0;
  for (const o of openings) {
    if (!(o.y0 <= y && o.y1 >= y)) continue;
    const a = o.c - o.w / 2;
    if (a > p) out.push([p, a]);
    p = Math.max(p, o.c + o.w / 2);
  }
  if (s1 > p) out.push([p, s1]);
  return out;
}

function strip(g, wall, fixed, normalSign, a, b, y0, h, depth, mat) {
  const len = b - a;
  if (len < 0.02) return;
  const off = fixed + normalSign * depth / 2;
  const m = wall === 'h'
    ? box(g, len, h, depth, mat, (a + b) / 2, y0, off)
    : box(g, depth, h, len, mat, off, y0, (a + b) / 2);
  m.castShadow = false;
}

// ---------- construção ----------
export function buildHouse(scene) {
  const M = materials();
  const root = new THREE.Group();
  scene.add(root);
  const batch = new Batcher();
  const temp = new THREE.Group(); // peças fixas antes de irem para o batcher
  const interactables = [];
  const wallMats = new Set();

  // Pisos e tetos
  for (const [id, r] of Object.entries(ROOM_RECTS)) {
    const w = r.x1 - r.x0;
    const d = r.z1 - r.z0;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M[FLOORS[id]]);
    f.rotation.x = -Math.PI / 2;
    f.position.set((r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2);
    temp.add(f);
    const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.ceiling);
    c.rotation.x = Math.PI / 2;
    c.position.set((r.x0 + r.x1) / 2, WALL_H, (r.z0 + r.z1) / 2);
    temp.add(c);
  }

  // Faces internas das paredes, cômodo por cômodo
  for (const [id, r] of Object.entries(ROOM_RECTS)) {
    const st = WALL_STYLE[id];
    const sides = [
      { wall: 'h', fixed: r.z0, inner: r.z0 + HALF, n: 1, s0: r.x0 + HALF, s1: r.x1 - HALF, a: r.x0, b: r.x1 },
      { wall: 'h', fixed: r.z1, inner: r.z1 - HALF, n: -1, s0: r.x0 + HALF, s1: r.x1 - HALF, a: r.x0, b: r.x1 },
      { wall: 'v', fixed: r.x0, inner: r.x0 + HALF, n: 1, s0: r.z0 + HALF, s1: r.z1 - HALF, a: r.z0, b: r.z1 },
      { wall: 'v', fixed: r.x1, inner: r.x1 - HALF, n: -1, s0: r.z0 + HALF, s1: r.z1 - HALF, a: r.z0, b: r.z1 },
    ];
    for (const sd of sides) {
      const ops = openingsOn(sd.wall, sd.fixed, sd.a, sd.b);
      const rects = solidRects(ops, sd.s0, sd.s1, WALL_H);
      if (st.lower) {
        const [low, high] = splitBand(rects, st.lowerH);
        temp.add(faceMesh(low, sd.wall, sd.inner, sd.n, M[st.lower]));
        temp.add(faceMesh(high, sd.wall, sd.inner, sd.n, M[st.upper]));
        wallMats.add(M[st.lower]);
        for (const [a, b] of freeSpans(ops, sd.s0, sd.s1, st.lowerH)) {
          strip(temp, sd.wall, sd.inner, sd.n, a, b, st.lowerH - 0.03, 0.05, 0.03, st.lower === 'tiles' ? M.porcelain : M.woodDark);
        }
      } else {
        temp.add(faceMesh(rects, sd.wall, sd.inner, sd.n, M[st.upper]));
      }
      wallMats.add(M[st.upper]);
      // rodapé e moldura do teto
      for (const [a, b] of freeSpans(ops, sd.s0, sd.s1, 0.05)) strip(temp, sd.wall, sd.inner, sd.n, a, b, 0, 0.12, 0.025, M.woodDark);
      for (const [a, b] of freeSpans(ops, sd.s0, sd.s1, WALL_H - 0.05)) strip(temp, sd.wall, sd.inner, sd.n, a, b, WALL_H - 0.08, 0.08, 0.05, M.trim);
    }
  }

  // Fachada (face externa das paredes de fora), com barrado escuro embaixo
  for (const line of WALL_LINES.filter((l) => l.outer)) {
    const fixed = line.wall === 'h' ? line.z : line.x;
    const outN = line.wall === 'h' ? (line.z < 0 ? -1 : 1) : (line.x < 10 ? -1 : 1);
    const ops = openingsOn(line.wall, fixed, line.a, line.b);
    const rects = solidRects(ops, line.a - HALF, line.b + HALF, WALL_H + 0.25);
    const [low, high] = splitBand(rects, 0.5);
    temp.add(faceMesh(low, line.wall, fixed + outN * HALF, outN, M.exteriorBase));
    temp.add(faceMesh(high, line.wall, fixed + outN * HALF, outN, M.exterior));
    for (const [a, b] of freeSpans(ops, line.a - HALF, line.b + HALF, 0.5)) {
      strip(temp, line.wall, fixed + outN * HALF, outN, a, b, 0.48, 0.05, 0.04, M.exteriorBase);
    }
  }

  // Guarnições de portas e janelas (cobrem a espessura da parede no vão)
  const depth = WALL_T + 0.05;
  for (const d of DOORS) {
    const frameMat = d.arch ? M.trim : M.woodDark;
    const along = d.wall === 'h' ? d.x : d.z;
    const place = (s, y0, w, h) => (d.wall === 'h' ? box(temp, w, h, depth, frameMat, s, y0, d.z) : box(temp, depth, h, w, frameMat, d.x, y0, s));
    for (const sx of [-1, 1]) place(along + sx * (d.w / 2), 0, 0.1, DOOR_H + 0.05);
    place(along, DOOR_H - 0.03, d.w + 0.2, 0.12);
    if (d.outer) {
      // soleira de pedra do lado de fora
      const out = d.x > 10 ? 1 : -1;
      box(temp, 0.5, 0.06, d.w + 0.3, M.stone, d.x + out * 0.3, 0, d.z);
    }
  }
  for (const w of WINDOWS) {
    const along = w.wall === 'h' ? w.x : w.z;
    const fixed = w.wall === 'h' ? w.z : w.x;
    const place = (s, y0, len, h, dep = depth, mat = M.trim, off = 0) =>
      w.wall === 'h' ? box(temp, len, h, dep, mat, s, y0, fixed + off) : box(temp, dep, h, len, mat, fixed + off, y0, s);
    for (const sx of [-1, 1]) place(along + sx * (w.w / 2), w.y0 - 0.04, 0.08, w.y1 - w.y0 + 0.08);
    place(along, w.y1 - 0.04, w.w + 0.16, 0.08);
    place(along, w.y0 - 0.06, w.w + 0.24, 0.06, depth + 0.12);
    // vidro com cruzeta
    const glass = place(along, w.y0, w.w, w.y1 - w.y0, 0.01, M.glass);
    glass.castShadow = false;
    place(along, w.y0, 0.04, w.y1 - w.y0, 0.04);
    place(along, (w.y0 + w.y1) / 2 - 0.02, w.w, 0.04, 0.04);
    // cortinas
    if (CURTAINS.has(w.room)) {
      const inward = w.wall === 'h' ? (w.z < 0 ? 1 : -1) : (w.x < 10 ? 1 : -1);
      const off = inward * (HALF + 0.08);
      place(along, w.y1 + 0.12, w.w + 0.7, 0.03, 0.03, M.brass, off);
      for (const sx of [-1, 1]) {
        const cw = 0.42;
        const geo = new THREE.PlaneGeometry(cw, w.y1 + 0.12 - 0.05, 8, 1);
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 40) * 0.025);
        geo.computeVertexNormals();
        const c = new THREE.Mesh(geo, w.room === 'quartinho' ? M.curtainKid : M.curtain);
        const s = along + sx * (w.w / 2 + 0.12);
        const y = (w.y1 + 0.12 + 0.05) / 2;
        if (w.wall === 'h') c.position.set(s, y, fixed + off);
        else {
          c.position.set(fixed + off, y, s);
          c.rotation.y = Math.PI / 2;
        }
        temp.add(c);
      }
    }
  }

  // Telhado de duas águas (cumeeira no eixo x), oitões e chaminé
  const RISE = 3.0;
  const eaveY = WALL_H + 0.25;
  const ridgeY = eaveY + RISE;
  const halfD = (HOUSE.z1 - HOUSE.z0) / 2 + HALF;
  const over = 0.6;
  const slope = Math.atan2(RISE, halfD);
  const slopeLen = (halfD + over) / Math.cos(slope);
  for (const sz of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(HOUSE.x1 - HOUSE.x0 + 1.0, 0.14, slopeLen), M.roof);
    const midZ = sz * (halfD + over) / 2;
    const midY = ridgeY - ((halfD + over) / 2) * Math.tan(slope);
    r.position.set((HOUSE.x0 + HOUSE.x1) / 2, midY + 0.07, midZ);
    r.rotation.x = sz * slope;
    temp.add(r);
    const fascia = box(temp, HOUSE.x1 - HOUSE.x0 + 1.0, 0.22, 0.05, M.trim, (HOUSE.x0 + HOUSE.x1) / 2, ridgeY - (halfD + over) * Math.tan(slope) - 0.12, sz * (halfD + over));
    fascia.castShadow = false;
  }
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, HOUSE.x1 - HOUSE.x0 + 1.0, 10), M.roof);
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set((HOUSE.x0 + HOUSE.x1) / 2, ridgeY + 0.12, 0);
  temp.add(ridge);
  for (const gx of [HOUSE.x0 - HALF, HOUSE.x1 + HALF]) {
    const out = gx < 10 ? -1 : 1;
    const geo = new THREE.BufferGeometry();
    const tri = [[gx, eaveY, -halfD], [gx, eaveY, halfD], [gx, ridgeY, 0]];
    if (out > 0) tri.reverse();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute([out, 0, 0, out, 0, 0, out, 0, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2));
    temp.add(new THREE.Mesh(geo, M.exterior));
    // janelinha do sótão no oitão (sempre escura)
    box(temp, 0.06, 0.7, 0.7, M.trim, gx + out * 0.02, eaveY + 0.9, 0);
    box(temp, 0.07, 0.6, 0.6, M.soot, gx + out * 0.025, eaveY + 0.95, 0);
  }
  const chimTop = eaveY + RISE * (1 - 5.9 / halfD) + 1.4;
  box(temp, 0.8, chimTop - WALL_H, 0.8, M.brick, 14.2, WALL_H, 5.9);
  box(temp, 0.95, 0.1, 0.95, M.stone, 14.2, chimTop, 5.9);

  // Móveis
  const dyn = {};
  const closetMeshes = {};
  for (const def of FURNITURE) {
    const { group, dyn: d } = buildFurniture(def);
    Object.assign(dyn, d);
    temp.add(group);
  }
  for (const c of CLOSETS) {
    const f = FURNITURE.find((x) => x.id === c.id);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(f.x1 - f.x0, f.h, f.z1 - f.z0), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set((f.x0 + f.x1) / 2, f.h / 2, (f.z0 + f.z1) / 2);
    hit.userData = { kind: 'closet', id: c.id, dynamic: true };
    root.add(hit);
    interactables.push(hit);
    closetMeshes[c.id] = hit;
  }

  // Quadros
  PICTURES.forEach((p, i) => {
    const g = new THREE.Group();
    const rot = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[p.face];
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = rot;
    const fm = i % 3 === 0 ? M.brass : M.woodDark;
    box(g, p.w + 0.08, 0.05, 0.04, fm, 0, p.h / 2, 0.02);
    box(g, p.w + 0.08, 0.05, 0.04, fm, 0, -p.h / 2 - 0.05, 0.02);
    box(g, 0.05, p.h, 0.04, fm, -p.w / 2 - 0.015, -p.h / 2, 0.02);
    box(g, 0.05, p.h, 0.04, fm, p.w / 2 + 0.015, -p.h / 2, 0.02);
    const art = new THREE.MeshStandardMaterial({ map: paintingTexture(p.art, i + 1), roughness: 0.7 });
    art.userData.tile = null;
    const c = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), art);
    c.position.z = 0.015;
    g.add(c);
    g.traverse((o) => (o.castShadow = false));
    temp.add(g);
  });

  // Luminárias (fixas) + luzes e lâmpadas (dinâmicas)
  const glowTex = glowTexture('rgba(255,220,160,1)', 'rgba(255,200,120,0)');
  // cúpula esmaltada mais escura: com a lâmpada colada, a branca estourava o brilho
  const shadeEnamel = M.enamel.clone();
  shadeEnamel.color.set(0x6a6860);
  const roomLights = {};
  for (const [room, spots] of Object.entries(LIGHTS)) {
    const L = { lights: [], bulbs: [], glows: [], on: false, flickerUntil: 0, level: 0 };
    spots.forEach(([x, z]) => {
      const chandelier = room === 'jantar';
      cyl(temp, 0.07, 0.09, 0.03, M.trim, x, WALL_H - 0.03, z, 12);
      cyl(temp, 0.006, 0.006, chandelier ? 0.6 : 0.45, M.black, x, WALL_H - (chandelier ? 0.63 : 0.48), z, 4);
      const bulbY = WALL_H - (chandelier ? 0.78 : 0.62);
      if (chandelier) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.015, 6, 24), M.brass);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x, bulbY - 0.03, z);
        temp.add(ring);
      } else {
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.24, 0.2, 16, 1, true), room === 'banheiro' || room === 'cozinha' ? shadeEnamel : fabricMat(0x6a5a3a));
        shade.material.side = THREE.DoubleSide;
        shade.position.set(x, bulbY + 0.04, z);
        temp.add(shade);
      }
      const light = new THREE.PointLight(0xffc98a, 0, chandelier ? 11 : 9, 1.4);
      light.position.set(x, bulbY - 0.12, z);
      root.add(light);
      L.lights.push(light);
      const bulbs = chandelier ? [0, 1, 2, 3, 4].map((k) => [x + Math.cos(k * 1.2566) * 0.32, z + Math.sin(k * 1.2566) * 0.32]) : [[x, z]];
      for (const [bx, bz] of bulbs) {
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(chandelier ? 0.035 : 0.055, 12, 8),
          new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xffd9a0, emissiveIntensity: 0 })
        );
        bulb.position.set(bx, bulbY + (chandelier ? 0.02 : -0.02), bz);
        root.add(bulb);
        L.bulbs.push(bulb);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
        glow.scale.setScalar(chandelier ? 0.35 : 0.6);
        glow.position.copy(bulb.position);
        root.add(glow);
        L.glows.push(glow);
      }
    });
    L.base = room === 'corredor' ? 5 : room === 'jantar' ? 9 : 7.5;
    roomLights[room] = L;
  }

  // Interruptores
  const switches = {};
  for (const s of SWITCHES) {
    const alongX = s.n[1] !== 0; // placa numa parede horizontal
    const plate = alongX ? box(root, 0.09, 0.13, 0.015, M.trim, s.x, 1.25, s.z) : box(root, 0.015, 0.13, 0.09, M.trim, s.x, 1.25, s.z);
    plate.userData = { kind: 'switch', room: s.room };
    interactables.push(plate);
    const lever = alongX ? box(root, 0.02, 0.045, 0.02, M.brass, s.x, 1.29, s.z + s.n[1] * 0.015) : box(root, 0.02, 0.045, 0.02, M.brass, s.x + s.n[0] * 0.015, 1.29, s.z);
    switches[s.room] = { lever, s };
  }

  // Portas (folha numa dobradiça; userData na folha para o raycast)
  const doors = {};
  for (const d of DOORS.filter((x) => !x.arch)) {
    const pivot = new THREE.Group();
    if (d.wall === 'v') {
      pivot.position.set(d.x, 0, d.z - d.w / 2);
    } else {
      pivot.position.set(d.x - d.w / 2, 0, d.z);
    }
    const base = d.wall === 'v' ? -Math.PI / 2 : 0;
    const leafW = d.w - 0.04;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, DOOR_H - 0.03, 0.05), M.door);
    leaf.position.set(leafW / 2 + 0.02, (DOOR_H - 0.03) / 2, 0);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    leaf.userData = { kind: 'door', id: d.id };
    // almofadas e maçanetas
    for (const side of [-1, 1]) {
      for (const [py, ph] of [[0.25, 0.75], [1.15, 0.7]]) {
        const pnl = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.22, ph, 0.012), M.woodDark);
        pnl.position.set(0, py + ph / 2 - (DOOR_H - 0.03) / 2, side * 0.028);
        leaf.add(pnl);
      }
      if (d.outer) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.014), M.glass);
        win.position.set(0, 0.55, side * 0.03);
        leaf.add(win);
      }
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), M.brass);
      k.position.set(leafW / 2 - 0.1, 1.0 - (DOOR_H - 0.03) / 2, side * 0.05);
      leaf.add(k);
    }
    pivot.add(leaf);
    pivot.rotation.y = base;
    root.add(pivot);
    interactables.push(leaf);
    doors[d.id] = { def: d, pivot, leaf, base, open: false, angle: 0, openAngle: doorOpenAngle(d), speed: 3 };
  }

  // Objetos arremessáveis
  const objects = {};
  for (const o of OBJECTS) {
    const m = buildObject(o);
    m.position.set(o.pos[0], o.pos[1], o.pos[2]);
    m.traverse((c) => {
      c.castShadow = true;
      c.receiveShadow = true;
    });
    root.add(m);
    objects[o.id] = { mesh: m, anim: null, room: o.room };
  }

  // Lado de fora
  const ext = buildExterior(root, temp);

  // Tudo o que é fixo vira poucas malhas
  batch.addTree(temp);
  const merged = batch.flush(root);
  const occluders = merged.filter((m) => wallMats.has(m.material) || m.material === M.door);
  // as partes dinâmicas dos móveis continuam vivas na cena, presas a um suporte com a
  // posição do móvel (assim giram no eixo do próprio móvel)
  for (const o of Object.values(dyn)) {
    const holder = new THREE.Group();
    o.parent.updateWorldMatrix(true, false);
    o.parent.matrixWorld.decompose(holder.position, holder.quaternion, holder.scale);
    holder.add(o);
    root.add(holder);
  }

  // ---------- estado ----------
  function setLight(room, on) {
    if (roomLights[room]) roomLights[room].on = on;
    const sw = switches[room];
    if (sw) sw.lever.position.y = on ? 1.29 : 1.21;
  }

  function flickerLight(room, secs) {
    const L = roomLights[room];
    if (L) L.flickerUntil = performance.now() / 1000 + secs;
  }

  function setDoorOpen(id, open) {
    if (doors[id]) doors[id].open = open;
  }

  function slamDoor(id) {
    const d = doors[id];
    if (!d) return;
    d.angle = d.openAngle * 0.9; // abre de supetão...
    d.speed = 14; // ...e bate rápido
  }

  function throwObject(id, to, dur = 0.7) {
    const o = objects[id];
    if (!o) return;
    const from = o.mesh.position.clone();
    o.anim = { from, to: new THREE.Vector3(...to), t: 0, dur, spin: (Math.random() - 0.5) * 20 };
  }

  function colliders(doorState) {
    const extra = [];
    for (const d of DOORS) {
      if (d.arch) continue;
      const st = doorState?.[d.id];
      const closed = st ? !st.open : !doors[d.id].open;
      if (closed) extra.push(doorClosedBox(d));
    }
    return STATIC_COLLIDERS.concat(extra);
  }

  let rockT = 0;
  let rockAmp = 0;
  function update(dt, nowS, { ghostRoom = null, hunting = false } = {}) {
    for (const L of Object.values(roomLights)) {
      let target = L.on ? 1 : 0;
      if (L.on && nowS < L.flickerUntil) target *= Math.random() < 0.35 ? 0.05 : 0.6 + Math.random() * 0.4;
      L.level = target;
      for (const l of L.lights) l.intensity = target * L.base;
      for (const b of L.bulbs) b.material.emissiveIntensity = target * 1.6;
      for (const g of L.glows) g.material.opacity = target * 0.35;
    }
    for (const d of Object.values(doors)) {
      const target = d.open ? d.openAngle : 0;
      const diff = target - d.angle;
      const step = d.speed * dt;
      d.angle = Math.abs(diff) <= step ? target : d.angle + Math.sign(diff) * step;
      if (d.angle === target) d.speed = 3;
      d.pivot.rotation.y = d.base + d.angle;
    }
    for (const o of Object.values(objects)) {
      if (!o.anim) continue;
      const a = o.anim;
      a.t = Math.min(1, a.t + dt / a.dur);
      const p = new THREE.Vector3().lerpVectors(a.from, a.to, a.t);
      p.y += Math.sin(Math.PI * a.t) * 0.9;
      o.mesh.position.copy(p);
      o.mesh.rotation.x += a.spin * dt;
      o.mesh.rotation.z += a.spin * 0.6 * dt;
      if (a.t >= 1) o.anim = null;
    }
    // relógio: para quando o fantasma está no hall
    if (dyn.pendulum && ghostRoom !== 'entrada') dyn.pendulum.rotation.z = Math.sin(nowS * Math.PI) * 0.12;
    // cadeira de balanço: balança sozinha com o fantasma na sala
    const want = ghostRoom === 'sala' || (hunting && ghostRoom === 'sala') ? 0.16 : 0;
    rockAmp += (want - rockAmp) * Math.min(1, dt * 0.6);
    rockT += dt * 2.2;
    if (dyn.rocker) dyn.rocker.rotation.x = Math.sin(rockT) * rockAmp;
    ext.update(dt, nowS);
  }

  return {
    root, interactables, occluders, roomLights, doors, objects, closetMeshes, ext,
    setLight, flickerLight, setDoorOpen, slamDoor, throwObject, colliders, update,
    doorsOfRoom,
    clockPos: [18, -6.7],
  };
}
