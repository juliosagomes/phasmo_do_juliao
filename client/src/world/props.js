// Móveis montados com formas simples. Cada construtor recebe um grupo em coordenadas locais:
// frente virada para +z, origem no chão, no centro. W = largura (x), D = profundidade (z), H = altura.
// Peças que se mexem ganham userData.dynamic = true e não entram no batcher.
import * as THREE from 'three';
import { materials } from './materials.js';
import { clockFaceTexture, rng } from './textures.js';

export const FACE_ROT = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };

const fabricCache = new Map();
export function fabricMat(color) {
  if (!fabricCache.has(color)) {
    const base = materials().redVelvet;
    const m = base.clone();
    m.color = new THREE.Color(color);
    m.userData.tile = base.userData.tile;
    fabricCache.set(color, m);
  }
  return fabricCache.get(color);
}

let bookMats = null;
function books() {
  if (!bookMats) {
    bookMats = [0x5a1e1a, 0x1e2a4a, 0x2a3a22, 0x6a5a3a, 0x3a2a3a, 0x8a7a5a, 0x2a2420].map((c) => {
      const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
      m.userData.tile = 1;
      return m;
    });
  }
  return bookMats;
}

// ---------- primitivas ----------
function add(g, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
// caixa com a base em y0
export function box(g, w, h, d, mat, x, y0, z, ry = 0) {
  return add(g, new THREE.BoxGeometry(w, h, d), mat, x, y0 + h / 2, z, 0, ry, 0);
}
// cilindro em pé com a base em y0
export function cyl(g, rt, rb, h, mat, x, y0, z, seg = 14) {
  return add(g, new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y0 + h / 2, z);
}
function cylX(g, r, len, mat, x, y, z, seg = 12) {
  return add(g, new THREE.CylinderGeometry(r, r, len, seg), mat, x, y, z, 0, 0, Math.PI / 2);
}
function cylZ(g, r, len, mat, x, y, z, seg = 12) {
  return add(g, new THREE.CylinderGeometry(r, r, len, seg), mat, x, y, z, Math.PI / 2, 0, 0);
}
function sph(g, r, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = add(g, new THREE.SphereGeometry(r, 14, 10), mat, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}
function legs4(g, w, d, h, r, mat, inset = 0.05, taper = 0.8) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, r * taper, r, h, mat, sx * (w / 2 - inset), 0, sz * (d / 2 - inset), 8);
}
function knob(g, x, y, z, M) {
  sph(g, 0.018, M.brass, x, y, z);
}

// ---------- móveis ----------
function bed(g, W, D, H, o, M) {
  const kid = !!o.kid;
  const frameH = 0.32;
  box(g, W, 0.12, D - 0.1, M.woodDark, 0, 0.2, 0.02);
  legs4(g, W, D - 0.06, 0.22, 0.04, M.woodDark, 0.06, 1);
  box(g, W - 0.08, 0.2, D - 0.18, M.sheet, 0, frameH, 0.03); // colchão
  box(g, W + 0.02, 0.06, D * 0.68, kid ? M.kidBlanket : M.blanket, 0, frameH + 0.18, D * 0.16);
  box(g, 0.03, 0.32, D * 0.68, kid ? M.kidBlanket : M.blanket, W / 2 + 0.01, frameH - 0.08, D * 0.16);
  box(g, 0.03, 0.32, D * 0.68, kid ? M.kidBlanket : M.blanket, -W / 2 - 0.01, frameH - 0.08, D * 0.16);
  box(g, W + 0.02, 0.32, 0.03, kid ? M.kidBlanket : M.blanket, 0, frameH - 0.08, D / 2 - 0.08);
  const pillows = kid || W < 1.2 ? [0] : [-W / 4, W / 4];
  for (const px of pillows) {
    const p = sph(g, 0.2, M.linen, px, frameH + 0.27, -D / 2 + 0.32, kid ? 1.6 : (W / 2 - 0.12) / 0.2, 0.32, 0.9);
    p.rotation.x = -0.25;
  }
  // cabeceira com painel e remate
  box(g, W + 0.06, H - 0.05, 0.07, M.woodDark, 0, 0, -D / 2 + 0.035);
  box(g, W - 0.2, H * 0.45, 0.02, M.wood, 0, H * 0.4, -D / 2 + 0.08);
  box(g, W + 0.14, 0.06, 0.1, M.woodDark, 0, H - 0.05, -D / 2 + 0.04);
  for (const sx of [-1, 1]) cyl(g, 0.045, 0.045, H + 0.05, M.woodDark, sx * (W / 2 + 0.02), 0, -D / 2 + 0.04, 10);
  // pé da cama
  box(g, W + 0.06, kid ? 0.55 : 0.65, 0.06, M.woodDark, 0, 0, D / 2 - 0.08);
}

function nightstand(g, W, D, H, o, M) {
  box(g, W, H - 0.04, D, M.woodDark, 0, 0.04, 0);
  legs4(g, W, D, 0.06, 0.02, M.woodDark, 0.03, 1);
  box(g, W + 0.03, 0.03, D + 0.03, M.wood, 0, H - 0.03, 0);
  box(g, W - 0.06, 0.15, 0.015, M.wood, 0, H - 0.22, D / 2);
  knob(g, 0, H - 0.145, D / 2 + 0.02, M);
  // abajur
  cyl(g, 0.05, 0.07, 0.03, M.brass, 0, H, 0);
  cyl(g, 0.012, 0.012, 0.25, M.brass, 0, H + 0.03, 0, 6);
  const shade = cyl(g, 0.08, 0.13, 0.16, fabricMat(0x8a7a5a), 0, H + 0.22, 0, 14);
  shade.material.side = THREE.DoubleSide;
}

function wardrobe(g, W, D, H, o, M) {
  const body = o.kid ? M.woodPainted : M.woodDark;
  box(g, W, H - 0.12, D, body, 0, 0.08, 0);
  box(g, W + 0.06, 0.08, D + 0.05, body, 0, H - 0.08, 0.01);
  box(g, W + 0.1, 0.04, D + 0.08, body, 0, H - 0.04, 0.02);
  legs4(g, W, D, 0.08, 0.03, body, 0.05, 1);
  const dw = (W - 0.06) / 2;
  for (const sx of [-1, 1]) {
    const cx = sx * (dw / 2 + 0.01);
    box(g, dw - 0.02, H - 0.3, 0.02, body, cx, 0.16, D / 2 + 0.005);
    box(g, dw - 0.16, (H - 0.5) * 0.55, 0.012, o.kid ? M.trim : M.wood, cx, 0.22 + (H - 0.5) * 0.4, D / 2 + 0.02);
    box(g, dw - 0.16, (H - 0.5) * 0.3, 0.012, o.kid ? M.trim : M.wood, cx, 0.24, D / 2 + 0.02);
    knob(g, sx * 0.05, H * 0.5, D / 2 + 0.04, M);
  }
  // fresta escura entre as portas
  box(g, 0.012, H - 0.32, 0.01, M.soot, 0, 0.17, D / 2 + 0.018);
}

function dresser(g, W, D, H, o, M) {
  box(g, W, H - 0.08, D, M.woodDark, 0, 0.08, 0);
  legs4(g, W, D, 0.08, 0.025, M.woodDark, 0.04, 1);
  box(g, W + 0.04, 0.03, D + 0.04, M.wood, 0, H - 0.03, 0);
  for (let i = 0; i < 3; i++) {
    const y = 0.14 + i * ((H - 0.2) / 3);
    box(g, W - 0.06, (H - 0.2) / 3 - 0.03, 0.015, M.wood, 0, y, D / 2);
    for (const sx of [-1, 1]) knob(g, sx * W * 0.25, y + (H - 0.2) / 6, D / 2 + 0.02, M);
  }
  // espelho oval
  const fr = add(g, new THREE.TorusGeometry(0.3, 0.025, 8, 28), M.woodDark, 0, H + 0.42, -D / 2 + 0.06);
  fr.scale.set(0.8, 1.15, 1);
  const mi = add(g, new THREE.CircleGeometry(0.29, 28), M.mirror, 0, H + 0.42, -D / 2 + 0.055);
  mi.scale.set(0.8, 1.15, 1);
  box(g, 0.04, 0.1, 0.03, M.woodDark, 0, H, -D / 2 + 0.06);
}

function toychest(g, W, D, H, o, M) {
  box(g, W, H - 0.08, D, M.woodPainted, 0, 0, 0);
  box(g, W + 0.03, 0.08, D + 0.03, M.wood, 0, H - 0.08, 0);
  for (const sx of [-1, 1]) box(g, 0.04, H - 0.1, 0.02, M.iron, sx * W * 0.35, 0, D / 2 + 0.01);
  box(g, 0.06, 0.06, 0.02, M.brass, 0, H - 0.12, D / 2 + 0.02);
}

function rockinghorse(g, W, D, H, o, M) {
  const paint = fabricMat(0x8a2a22);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const t = (i - 3) / 3;
      const z = t * D * 0.48;
      const y = 0.03 + t * t * 0.07;
      const b = box(g, 0.03, 0.03, D / 6, M.woodDark, sx * W * 0.38, y, z);
      b.rotation.x = -t * 0.35;
    }
    for (const sz of [-1, 1]) {
      const l = box(g, 0.03, 0.32, 0.03, M.woodDark, sx * W * 0.25, 0.05, sz * D * 0.22);
      l.rotation.x = sz * 0.2;
    }
  }
  const body = add(g, new THREE.CapsuleGeometry(0.09, D * 0.38, 4, 10), paint, 0, 0.42, 0, Math.PI / 2, 0, 0);
  body.scale.set(0.9, 1, 1);
  const neck = box(g, 0.08, 0.24, 0.08, paint, 0, 0.45, D * 0.25);
  neck.rotation.x = 0.45;
  box(g, 0.09, 0.1, 0.2, paint, 0, 0.62, D * 0.36);
  box(g, 0.025, 0.2, 0.12, M.black, 0, 0.5, D * 0.2); // crina
  sph(g, 0.012, M.black, 0.046, 0.68, D * 0.4);
  sph(g, 0.012, M.black, -0.046, 0.68, D * 0.4);
  box(g, 0.16, 0.03, 0.14, M.black, 0, 0.5, -0.02); // sela
}

function kidtable(g, W, D, H, o, M) {
  box(g, W * 0.55, 0.03, D * 0.55, M.woodPainted, 0, H - 0.03, 0);
  legs4(g, W * 0.55, D * 0.55, H - 0.03, 0.02, M.wood, 0.04, 1);
  for (const sx of [-1, 1]) {
    const cx = sx * W * 0.38;
    box(g, 0.22, 0.025, 0.22, M.woodPainted, cx, 0.28, 0);
    legs4(g, 0.22, 0.22, 0.28, 0.012, M.wood, 0.02, 1);
    const back = box(g, 0.025, 0.25, 0.22, M.woodPainted, cx + sx * 0.1, 0.3, 0);
    back.rotation.z = sx * 0.08;
  }
  // xícaras de brinquedo
  for (let i = 0; i < 3; i++) cyl(g, 0.025, 0.02, 0.035, M.porcelain, -0.08 + i * 0.08, H, (i - 1) * 0.06, 8);
}

function bathtub(g, W, D, H, o, M) {
  const r = D / 2;
  const L = W - D;
  box(g, L, H - 0.12, D, M.enamel, 0, 0.12, 0);
  for (const sx of [-1, 1]) cyl(g, r, r * 0.9, H - 0.12, M.enamel, sx * L / 2, 0.12, 0, 20);
  // água parada e escura quase até a borda
  const water = new THREE.MeshStandardMaterial({ color: 0x141a14, roughness: 0.05, metalness: 0.4 });
  water.userData.tile = 1;
  box(g, L, 0.01, D - 0.12, water, 0, H - 0.005, 0);
  for (const sx of [-1, 1]) cyl(g, r - 0.06, r - 0.06, 0.01, water, sx * L / 2, H - 0.005, 0, 20);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) sph(g, 0.05, M.brass, sx * (W / 2 - 0.15), 0.06, sz * (D / 2 - 0.1), 1, 1.4, 1);
  cyl(g, 0.02, 0.02, 0.3, M.chrome, -W / 2 + 0.12, H - 0.06, -D / 2 + 0.1, 8);
  cylZ(g, 0.018, 0.15, M.chrome, -W / 2 + 0.12, H + 0.22, -D / 2 + 0.17, 8);
}

function toilet(g, W, D, H, o, M) {
  cyl(g, 0.13, 0.16, 0.38, M.porcelain, 0, 0, 0.08, 16).scale.set(1, 1, 1.3);
  cyl(g, 0.2, 0.17, 0.05, M.porcelain, 0, 0.38, 0.1, 18).scale.set(0.95, 1, 1.25);
  const lid = cyl(g, 0.19, 0.19, 0.025, M.enamel, 0, 0.43, 0.1, 18);
  lid.scale.set(0.95, 1, 1.25);
  box(g, W * 0.75, 0.36, 0.2, M.porcelain, 0, 0.44, -D / 2 + 0.1);
  box(g, W * 0.8, 0.04, 0.23, M.enamel, 0, 0.8, -D / 2 + 0.11);
  box(g, 0.06, 0.015, 0.02, M.chrome, W * 0.25, 0.7, -D / 2 + 0.21);
}

function sink(g, W, D, H, o, M) {
  cyl(g, 0.07, 0.11, H - 0.12, M.porcelain, 0, 0, -0.05, 14);
  box(g, W, 0.14, D - 0.1, M.porcelain, 0, H - 0.14, 0);
  box(g, W - 0.1, 0.02, D - 0.22, M.soot, 0, H - 0.005, 0.02);
  cyl(g, 0.015, 0.015, 0.14, M.chrome, 0, H, -D / 2 + 0.1, 8);
  cylZ(g, 0.012, 0.09, M.chrome, 0, H + 0.13, -D / 2 + 0.14, 8);
  // espelho e prateleira na parede de trás
  box(g, W + 0.1, 0.72, 0.03, M.woodDark, 0, H + 0.38, -D / 2 + 0.015);
  box(g, W, 0.62, 0.01, M.mirror, 0, H + 0.43, -D / 2 + 0.035);
  box(g, W + 0.05, 0.02, 0.1, M.porcelain, 0, H + 0.25, -D / 2 + 0.06);
}

function desk(g, W, D, H, o, M) {
  box(g, W, 0.04, D, M.wood, 0, H - 0.04, 0);
  for (const sx of [-1, 1]) {
    box(g, 0.42, H - 0.04, D - 0.06, M.woodDark, sx * (W / 2 - 0.23), 0, 0);
    for (let i = 0; i < 3; i++) {
      box(g, 0.36, 0.2, 0.012, M.wood, sx * (W / 2 - 0.23), 0.06 + i * 0.23, D / 2 - 0.025);
      knob(g, sx * (W / 2 - 0.23), 0.16 + i * 0.23, D / 2 - 0.01, M);
    }
  }
  // máquina de escrever
  box(g, 0.32, 0.08, 0.24, M.black, -0.05, H, 0.05);
  const top = box(g, 0.3, 0.05, 0.1, M.black, -0.05, H + 0.07, -0.04);
  top.rotation.x = -0.3;
  cylX(g, 0.025, 0.4, M.black, -0.05, H + 0.14, -0.08);
  box(g, 0.2, 0.002, 0.26, M.paper, -0.05, H + 0.15, -0.14).rotation.x = -1.2;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) cyl(g, 0.009, 0.009, 0.012, M.keysWhite, -0.16 + c * 0.032, H + 0.08, 0.1 + r * 0.035, 6);
  // papéis e luminária
  box(g, 0.22, 0.01, 0.3, M.paper, 0.4, H, 0.05).rotation.y = 0.2;
  cyl(g, 0.06, 0.07, 0.02, M.brass, 0.6, H, -0.18, 12);
  cyl(g, 0.01, 0.01, 0.32, M.brass, 0.6, H + 0.02, -0.18, 6);
  const shade = add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.22, 12, 1, false, 0, Math.PI), fabricMat(0x1e4a2a), 0.52, H + 0.34, -0.15, 0, 0, Math.PI / 2);
  shade.material.side = THREE.DoubleSide;
}

function chair(g, W, D, H, o, M) {
  const s = Math.min(W, D);
  box(g, s * 0.85, 0.04, s * 0.85, M.wood, 0, 0.44, 0);
  legs4(g, s * 0.8, s * 0.8, 0.44, 0.018, M.woodDark, 0.03, 1);
  for (const sx of [-1, 1]) box(g, 0.035, H - 0.44, 0.035, M.woodDark, sx * s * 0.37, 0.44, -s * 0.37);
  box(g, s * 0.8, 0.16, 0.025, M.woodDark, 0, H - 0.2, -s * 0.38);
  box(g, s * 0.8, 0.04, 0.025, M.woodDark, 0, H - 0.04, -s * 0.38);
  for (let i = -1; i <= 1; i++) box(g, 0.03, H - 0.65, 0.015, M.woodDark, i * s * 0.18, 0.5, -s * 0.38);
}

function bookshelf(g, W, D, H, o, M, ctx) {
  const shelves = Math.max(3, Math.round(H / 0.4));
  for (const sx of [-1, 1]) box(g, 0.03, H, D, M.woodDark, sx * (W / 2 - 0.015), 0, 0);
  box(g, W, 0.04, D, M.woodDark, 0, H - 0.04, 0);
  box(g, W + 0.04, 0.03, D + 0.03, M.woodDark, 0, H, 0.01);
  box(g, W - 0.06, H, 0.015, M.wood, 0, 0, -D / 2 + 0.008);
  const r = rng(ctx.seed);
  const bm = books();
  for (let i = 0; i < shelves; i++) {
    const y = 0.06 + i * ((H - 0.1) / shelves);
    box(g, W - 0.06, 0.03, D - 0.02, M.woodDark, 0, y - 0.03, 0);
    if (i === shelves - 1 && r() < 0.5) continue;
    let x = -W / 2 + 0.06;
    while (x < W / 2 - 0.1) {
      if (r() < 0.08) {
        x += 0.12;
        continue;
      }
      const bw = 0.025 + r() * 0.035;
      const bh = 0.2 + r() * 0.12;
      const b = box(g, bw, bh, D * 0.7, bm[Math.floor(r() * bm.length)], x + bw / 2, y, 0.01);
      if (r() < 0.1) {
        b.rotation.z = 0.25;
        b.position.x += 0.04;
      }
      x += bw + 0.003;
    }
  }
}

function armchair(g, W, D, H, o, M) {
  const f = fabricMat(o.color || 0x3a2a2a);
  legs4(g, W - 0.08, D - 0.08, 0.12, 0.025, M.woodDark, 0.03, 0.7);
  box(g, W - 0.04, 0.26, D - 0.06, f, 0, 0.12, 0.02);
  box(g, W - 0.3, 0.1, D - 0.3, f, 0, 0.38, 0.08);
  const back = box(g, W - 0.04, H - 0.32, 0.18, f, 0, 0.32, -D / 2 + 0.1);
  back.rotation.x = -0.12;
  for (const sx of [-1, 1]) {
    box(g, 0.14, 0.3, D - 0.12, f, sx * (W / 2 - 0.08), 0.32, 0.02);
    cylZ(g, 0.075, D - 0.12, f, sx * (W / 2 - 0.08), 0.64, 0.02, 12);
  }
}

function sofa(g, W, D, H, o, M) {
  const f = fabricMat(o.color || 0x4a2a2a);
  legs4(g, W - 0.1, D - 0.1, 0.12, 0.03, M.woodDark, 0.04, 0.7);
  box(g, W - 0.04, 0.26, D - 0.06, f, 0, 0.12, 0.02);
  const n = 3;
  const cw = (W - 0.36) / n;
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + 0.18 + cw * (i + 0.5);
    box(g, cw - 0.02, 0.12, D - 0.32, f, x, 0.38, 0.1);
    const b = box(g, cw - 0.03, 0.4, 0.14, f, x, 0.45, -D / 2 + 0.24);
    b.rotation.x = -0.14;
  }
  box(g, W - 0.04, H - 0.3, 0.16, f, 0, 0.3, -D / 2 + 0.09);
  for (const sx of [-1, 1]) {
    box(g, 0.18, 0.32, D - 0.08, f, sx * (W / 2 - 0.09), 0.32, 0.02);
    cylZ(g, 0.09, D - 0.08, f, sx * (W / 2 - 0.09), 0.64, 0.02, 12);
  }
  // manta jogada no encosto
  const t = box(g, 0.5, 0.02, 0.5, M.linen, W * 0.25, H - 0.05, -D / 2 + 0.15);
  t.rotation.set(-0.9, 0.2, 0);
}

function coffeetable(g, W, D, H, o, M) {
  box(g, W, 0.04, D, M.wood, 0, H - 0.04, 0);
  legs4(g, W, D, H - 0.04, 0.025, M.woodDark, 0.06, 0.7);
  box(g, W - 0.14, 0.02, D - 0.14, M.woodDark, 0, 0.12, 0);
}

function sidetable(g, W, D, H, o, M) {
  box(g, W, 0.03, D, M.wood, 0, H - 0.03, 0);
  box(g, W - 0.04, 0.12, D - 0.04, M.woodDark, 0, H - 0.15, 0);
  box(g, 0.01, 0.08, D * 0.5, M.wood, W / 2 - 0.015, H - 0.13, 0);
  knob(g, W / 2 + 0.005, H - 0.09, 0, M);
  legs4(g, W, D, H - 0.15, 0.018, M.woodDark, 0.04, 0.75);
  box(g, W - 0.08, 0.015, D - 0.08, M.woodDark, 0, 0.18, 0);
}

function clock(g, W, D, H, o, M, ctx) {
  box(g, W, 0.5, D, M.woodDark, 0, 0, 0);
  box(g, W + 0.04, 0.05, D + 0.03, M.woodDark, 0, 0.48, 0);
  box(g, W - 0.12, 1.05, D - 0.06, M.woodDark, 0, 0.53, -0.02);
  box(g, W - 0.22, 0.85, 0.01, M.glass, 0, 0.62, D / 2 - 0.045);
  box(g, W + 0.04, 0.05, D + 0.03, M.woodDark, 0, 1.56, 0);
  box(g, W, 0.5, D, M.woodDark, 0, 1.6, 0);
  // remate em arco
  const arch = add(g, new THREE.CylinderGeometry(W / 2, W / 2, D, 16, 1, false, -Math.PI / 2, Math.PI), M.woodDark, 0, 2.1, 0, -Math.PI / 2, 0, 0);
  arch.scale.set(1, 1, 0.5);
  for (const sx of [-1, 1]) sph(g, 0.03, M.brass, sx * (W / 2 - 0.03), 2.12, 0);
  const face = new THREE.MeshStandardMaterial({ map: clockFaceTexture(), roughness: 0.6 });
  face.userData.tile = null;
  add(g, new THREE.CircleGeometry(0.2, 24), face, 0, 1.85, D / 2 + 0.003);
  add(g, new THREE.TorusGeometry(0.2, 0.015, 6, 24), M.brass, 0, 1.85, D / 2 + 0.005);
  // pêndulo (mexe)
  const pend = new THREE.Group();
  pend.userData.dynamic = true;
  pend.position.set(0, 1.5, 0.02);
  const rod = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.65, 0.008), M.brass);
  rod.position.y = -0.33;
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 20), M.brass);
  disk.rotation.x = Math.PI / 2;
  disk.position.y = -0.68;
  pend.add(rod, disk);
  g.add(pend);
  ctx.dyn.pendulum = pend;
}

function coatrack(g, W, D, H, o, M) {
  cyl(g, 0.025, 0.03, H, M.woodDark, 0, 0, 0, 8);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const l = box(g, 0.03, 0.03, 0.28, M.woodDark, Math.sin(a) * 0.12, 0.02, Math.cos(a) * 0.12);
    l.rotation.y = a;
    const h = box(g, 0.02, 0.02, 0.14, M.woodDark, Math.sin(a) * 0.06, H - 0.14, Math.cos(a) * 0.06);
    h.rotation.set(-0.6, a, 0);
  }
  sph(g, 0.04, M.woodDark, 0, H, 0);
  // casaco pendurado
  const coat = add(g, new THREE.CylinderGeometry(0.1, 0.2, 0.95, 10, 1, true), fabricMat(0x1e1a16), 0.06, H - 0.65, 0.08);
  coat.material.side = THREE.DoubleSide;
  sph(g, 0.1, fabricMat(0x1e1a16), 0.06, H - 0.18, 0.08, 1.2, 0.6, 1);
}

function bench(g, W, D, H, o, M) {
  box(g, W, 0.05, D, M.wood, 0, H - 0.1, 0);
  box(g, W - 0.04, 0.06, D - 0.04, fabricMat(0x3a2a22), 0, H - 0.05, 0);
  legs4(g, W, D, H - 0.1, 0.025, M.woodDark, 0.05, 0.8);
  box(g, W - 0.1, 0.02, D - 0.1, M.woodDark, 0, 0.12, 0);
}

function consoleT(g, W, D, H, o, M) {
  box(g, W, 0.04, D, M.wood, 0, H - 0.04, 0);
  box(g, W - 0.06, 0.12, D - 0.06, M.woodDark, 0, H - 0.16, 0);
  legs4(g, W, D, H - 0.16, 0.02, M.woodDark, 0.04, 0.6);
  knob(g, 0, H - 0.1, D / 2 - 0.01, M);
}

function fireplace(g, W, D, H, o, M) {
  // lateral e fundo de pedra
  for (const sx of [-1, 1]) box(g, 0.32, H - 0.12, D, M.stone, sx * (W / 2 - 0.16), 0, 0);
  box(g, W, 0.28, D, M.stone, 0, H - 0.4, 0);
  box(g, W - 0.64, H - 0.4, 0.1, M.soot, 0, 0, -D / 2 + 0.05);
  box(g, W - 0.64, 0.02, D, M.soot, 0, 0, 0);
  // consolo de madeira
  box(g, W + 0.2, 0.08, D + 0.16, M.woodDark, 0, H - 0.12, 0.06);
  box(g, W + 0.26, 0.04, D + 0.2, M.wood, 0, H - 0.04, 0.07);
  // lareira apagada, brasa fraca
  for (let i = 0; i < 3; i++) {
    const l = cylX(g, 0.05, 0.4, M.bark, (i - 1) * 0.05, 0.08 + (i % 2) * 0.07, -0.02 + (i - 1) * 0.06);
    l.rotation.y = (i - 1) * 0.3;
  }
  box(g, 0.45, 0.03, 0.28, M.ember, 0, 0.02, 0);
  for (const sx of [-1, 1]) {
    cyl(g, 0.015, 0.015, 0.2, M.iron, sx * 0.22, 0, 0.1, 6);
    sph(g, 0.03, M.brass, sx * 0.22, 0.22, 0.1);
  }
  // soleira no chão e chaminé até o teto
  box(g, W + 0.5, 0.04, 0.5, M.stone, 0, 0, D / 2 + 0.25);
  box(g, W - 0.2, 2.8 - H, D - 0.15, M.plaster, 0, H, -0.08);
}

function piano(g, W, D, H, o, M) {
  box(g, W, H - 0.05, D * 0.55, M.piano, 0, 0.05, -D * 0.22);
  box(g, W + 0.04, 0.04, D * 0.6, M.piano, 0, H - 0.04, -D * 0.2);
  box(g, W - 0.04, 0.06, D * 0.42, M.piano, 0, 0.68, D * 0.2);
  box(g, W - 0.1, 0.02, 0.15, M.keysWhite, 0, 0.74, D * 0.32);
  for (let i = 0; i < 36; i++) {
    if ([1, 4, 8, 11].includes(i % 12) || i % 12 === 6) continue;
    box(g, 0.012, 0.02, 0.08, M.piano, -W / 2 + 0.1 + i * ((W - 0.2) / 36), 0.755, D * 0.29);
  }
  for (const sx of [-1, 1]) {
    box(g, 0.06, 0.7, 0.06, M.piano, sx * (W / 2 - 0.03), 0, D * 0.38);
    box(g, 0.05, 0.62, D * 0.42, M.piano, sx * (W / 2 - 0.025), 0.06, D * 0.2);
  }
  box(g, W * 0.45, 0.18, 0.015, M.paper, 0, 0.84, -D * 0.02).rotation.x = -0.25;
  cyl(g, 0.03, 0.04, 0.02, M.brass, W * 0.38, H, -D * 0.2, 10);
  cyl(g, 0.012, 0.012, 0.18, M.paper, W * 0.38, H + 0.02, -D * 0.2, 8);
}

function rockingchair(g, W, D, H, o, M, ctx) {
  const rock = new THREE.Group();
  rock.userData.dynamic = true;
  g.add(rock);
  const r = rock;
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const t = (i - 3.5) / 3.5;
      const b = box(r, 0.035, 0.03, D / 7.5, M.woodDark, sx * W * 0.38, 0.02 + t * t * 0.06, t * D * 0.48);
      b.rotation.x = -t * 0.3;
    }
    box(r, 0.035, 0.42, 0.035, M.woodDark, sx * W * 0.38, 0.03, D * 0.25);
    box(r, 0.035, H - 0.03, 0.035, M.woodDark, sx * W * 0.38, 0.03, -D * 0.25).rotation.x = -0.12;
    box(r, 0.05, 0.03, D * 0.55, M.woodDark, sx * W * 0.4, 0.62, 0);
  }
  box(r, W * 0.8, 0.04, D * 0.55, M.wood, 0, 0.42, 0);
  for (let i = -2; i <= 2; i++) box(r, 0.04, H - 0.5, 0.02, M.wood, i * W * 0.15, 0.48, -D * 0.29).rotation.x = -0.12;
  box(r, W * 0.8, 0.06, 0.03, M.woodDark, 0, H - 0.08, -D * 0.33).rotation.x = -0.12;
  box(r, W * 0.6, 0.05, D * 0.45, M.linen, 0, 0.46, 0.02);
  ctx.dyn.rocker = rock;
}

function tv(g, W, D, H, o, M) {
  legs4(g, W, D, 0.3, 0.02, M.woodDark, 0.05, 0.6);
  box(g, W, 0.75, D, M.wood, 0, 0.3, 0);
  box(g, W * 0.68, 0.5, 0.02, M.black, -W * 0.1, 0.42, D / 2);
  add(g, new THREE.SphereGeometry(0.55, 18, 10, 0, Math.PI * 2, 0, 0.55), M.screen, -W * 0.1, 0.67, D / 2 - 0.52, Math.PI / 2, 0, 0).scale.set(0.85, 1, 0.7);
  for (let i = 0; i < 2; i++) cylZ(g, 0.025, 0.03, M.brass, W * 0.35, 0.8 - i * 0.12, D / 2 + 0.01, 10);
  box(g, 0.12, 0.2, 0.012, M.black, W * 0.35, 0.36, D / 2);
  // antena
  for (const s of [-1, 1]) {
    const a = cyl(g, 0.004, 0.004, 0.5, M.chrome, 0, 1.05, 0, 4);
    a.rotation.z = s * 0.45;
    a.position.x += s * 0.1;
  }
  sph(g, 0.04, M.black, 0, 1.06, 0, 1.5, 0.6, 1);
}

function diningtable(g, W, D, H, o, M, ctx) {
  const tw = W - 0.9;
  const td = D - 1.2;
  box(g, tw, 0.05, td, M.wood, 0, H - 0.05, 0);
  box(g, tw - 0.1, 0.08, td - 0.1, M.woodDark, 0, H - 0.13, 0);
  for (const sx of [-1, 1]) {
    cyl(g, 0.05, 0.07, H - 0.13, M.woodDark, sx * (tw / 2 - 0.25), 0, 0, 10);
    box(g, 0.1, 0.06, td * 0.6, M.woodDark, sx * (tw / 2 - 0.25), 0, 0);
  }
  box(g, tw - 0.5, 0.06, 0.08, M.woodDark, 0, 0.25, 0);
  // toalha de renda no meio
  box(g, tw * 0.35, 0.005, td + 0.02, M.linen, 0, H, 0);
  const mk = (x, z, ry) => {
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    c.rotation.y = ry;
    chair(c, 0.48, 0.48, 1.0, {}, M);
    g.add(c);
  };
  for (let i = -1; i <= 1; i++) {
    mk(i * (tw / 3), -(td / 2 + 0.26), 0);
    mk(i * (tw / 3), td / 2 + 0.26, Math.PI);
  }
  mk(-(tw / 2 + 0.28), 0, Math.PI / 2);
  mk(tw / 2 + 0.28, 0, -Math.PI / 2);
}

function chinacabinet(g, W, D, H, o, M) {
  box(g, W, 0.85, D, M.woodDark, 0, 0.05, 0);
  legs4(g, W, D, 0.05, 0.03, M.woodDark, 0.04, 1);
  box(g, W + 0.04, 0.03, D + 0.04, M.wood, 0, 0.88, 0);
  for (const sx of [-1, 1]) {
    box(g, W / 2 - 0.04, 0.7, 0.015, M.wood, sx * W / 4, 0.12, D / 2);
    knob(g, sx * 0.04, 0.5, D / 2 + 0.02, M);
  }
  const top = H - 0.95;
  box(g, W - 0.04, top, D * 0.7, M.woodDark, 0, 0.91, -D * 0.15);
  box(g, W - 0.1, top - 0.1, 0.01, M.glass, 0, 0.95, D * 0.2 + 0.005);
  box(g, W + 0.04, 0.06, D * 0.8, M.woodDark, 0, H - 0.06, -D * 0.1);
  for (let i = 0; i < 3; i++) {
    const y = 0.93 + i * (top / 3);
    box(g, W - 0.1, 0.015, D * 0.6, M.woodDark, 0, y, -D * 0.15);
    for (let k = 0; k < 4; k++) {
      const p = cylZ(g, 0.09, 0.012, M.porcelain, -W / 2 + 0.17 + k * ((W - 0.3) / 3.2), y + 0.11, -D * 0.38, 18);
      p.rotation.x = Math.PI / 2 - 0.25;
    }
  }
}

function sideboard(g, W, D, H, o, M) {
  box(g, W, H - 0.1, D, M.woodDark, 0, 0.1, 0);
  legs4(g, W, D, 0.1, 0.025, M.woodDark, 0.04, 0.7);
  box(g, W + 0.04, 0.03, D + 0.04, M.wood, 0, H - 0.03, 0);
  for (const sx of [-1, 0, 1]) {
    box(g, W / 3 - 0.04, H - 0.25, 0.015, M.wood, sx * W / 3, 0.14, D / 2);
    knob(g, sx * W / 3, H * 0.6, D / 2 + 0.02, M);
  }
}

function counter(g, W, D, H, o, M, ctx) {
  box(g, W, H - 0.1, D - 0.05, M.woodPainted, 0, 0.08, -0.025);
  box(g, W, 0.08, D - 0.12, M.black, 0, 0, -0.06);
  box(g, W + 0.02, 0.04, D + 0.02, M.stone, 0, H - 0.04, 0);
  const n = Math.max(1, Math.round(W / 0.55));
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * (W / n);
    box(g, W / n - 0.04, H - 0.22, 0.015, M.trim, x, 0.12, D / 2 - 0.04);
    knob(g, x + (W / n) * 0.3, H - 0.25, D / 2 - 0.02, M);
  }
  // pia
  if (o.sinkAt !== undefined) {
    const [sx] = ctx.toLocal(o.sinkAt, ctx.cz);
    box(g, 0.6, 0.02, 0.42, M.chrome, sx, H - 0.005, 0.02);
    box(g, 0.52, 0.02, 0.34, M.soot, sx, H + 0.003, 0.02);
    cyl(g, 0.015, 0.015, 0.22, M.chrome, sx, H, -D / 2 + 0.08, 8);
    cylZ(g, 0.012, 0.14, M.chrome, sx, H + 0.21, -D / 2 + 0.15, 8);
  }
  // azulejo atrás e armários altos
  box(g, W, 0.55, 0.012, M.tiles, 0, H, -D / 2 + 0.006);
  for (const [a, b] of o.uppers || []) {
    const [la] = ctx.toLocal(a, ctx.cz);
    const [lb] = ctx.toLocal(b, ctx.cz);
    const x0 = Math.min(la, lb);
    const x1 = Math.max(la, lb);
    box(g, x1 - x0, 0.7, 0.35, M.woodPainted, (x0 + x1) / 2, 1.55, -D / 2 + 0.175);
    const k = Math.max(1, Math.round((x1 - x0) / 0.5));
    for (let i = 0; i < k; i++) {
      const x = x0 + (i + 0.5) * ((x1 - x0) / k);
      box(g, (x1 - x0) / k - 0.04, 0.62, 0.015, M.trim, x, 1.59, -D / 2 + 0.355);
      knob(g, x, 1.62, -D / 2 + 0.37, M);
    }
  }
  // potes
  for (let i = 0; i < 3; i++) cyl(g, 0.05, 0.05, 0.12 + i * 0.03, M.porcelain, -W / 2 + 0.2 + i * 0.13, H, -D / 2 + 0.12, 10);
}

function stove(g, W, D, H, o, M) {
  box(g, W, H - 0.08, D - 0.05, M.enamel, 0, 0.08, -0.025);
  legs4(g, W, D - 0.1, 0.08, 0.02, M.iron, 0.04, 1);
  box(g, W, 0.03, D, M.iron, 0, H - 0.03, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      add(g, new THREE.TorusGeometry(0.07, 0.012, 6, 16), M.iron, sx * W * 0.22, H + 0.01, sz * D * 0.2, Math.PI / 2, 0, 0);
    }
  }
  box(g, W - 0.1, 0.42, 0.015, M.enamel, 0, 0.2, D / 2 - 0.04);
  box(g, W - 0.2, 0.18, 0.01, M.glass, 0, 0.35, D / 2 - 0.03);
  cylX(g, 0.012, W - 0.2, M.chrome, 0, 0.66, D / 2 - 0.0);
  for (let i = 0; i < 4; i++) cylZ(g, 0.018, 0.03, M.black, -W * 0.3 + i * (W * 0.2), H - 0.12, D / 2 - 0.02, 10);
  box(g, W, 0.35, 0.04, M.enamel, 0, H, -D / 2 + 0.02);
}

function fridge(g, W, D, H, o, M) {
  box(g, W, H - 0.25, D - 0.04, M.enamel, 0, 0.06, -0.02);
  const top = add(g, new THREE.CylinderGeometry(0.22, 0.22, W, 18, 1, false, 0, Math.PI), M.enamel, 0, H - 0.2, -0.02, 0, 0, Math.PI / 2);
  top.scale.set(1, 1, (D - 0.04) / 0.44);
  box(g, W - 0.04, 0.06, D - 0.08, M.black, 0, 0, -0.02);
  box(g, W - 0.06, 0.01, 0.02, M.black, 0, H * 0.62, D / 2 - 0.03);
  box(g, 0.04, 0.3, 0.05, M.chrome, W / 2 - 0.08, H * 0.42, D / 2);
  box(g, 0.14, 0.04, 0.005, M.chrome, 0, H * 0.7, D / 2 - 0.035);
}

function kitchentable(g, W, D, H, o, M) {
  const tw = W - 0.7;
  const td = D - 0.8;
  box(g, tw, 0.04, td, M.wood, 0, H - 0.04, 0);
  legs4(g, tw, td, H - 0.04, 0.025, M.woodDark, 0.06, 0.8);
  box(g, tw + 0.08, 0.004, td + 0.08, M.linen, 0, H, 0);
  for (const [x, z, ry] of [[0, -(td / 2 + 0.22), 0], [0, td / 2 + 0.22, Math.PI], [-(tw / 2 + 0.22), 0, Math.PI / 2], [tw / 2 + 0.22, 0, -Math.PI / 2]]) {
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    c.rotation.y = ry + (Math.random() - 0.5) * 0.25;
    chair(c, 0.42, 0.42, 0.92, {}, M);
    g.add(c);
  }
}

function pantry(g, W, D, H, o, M) {
  box(g, W, H - 0.05, D, M.woodDark, 0, 0.05, 0);
  box(g, W + 0.05, 0.05, D + 0.04, M.woodDark, 0, H - 0.05, 0.01);
  for (const sx of [-1, 1]) {
    const cx = sx * (W / 4);
    box(g, W / 2 - 0.03, H - 0.2, 0.015, M.wood, cx, 0.1, D / 2);
    // venezianas de ventilação e um painel embaixo
    for (let i = 0; i < 10; i++) box(g, W / 2 - 0.14, 0.03, 0.02, M.woodDark, cx, H - 0.62 - i * 0.065, D / 2 + 0.01);
    box(g, W / 2 - 0.14, 0.6, 0.012, M.woodDark, cx, 0.3, D / 2 + 0.01);
    knob(g, sx * 0.05, H * 0.48, D / 2 + 0.025, M);
  }
  box(g, 0.01, H - 0.2, 0.01, M.soot, 0, 0.1, D / 2 + 0.012);
}

function rug(g, W, D, H, o, M) {
  const mat = o.runner ? runnerMat(M) : M[`rug${o.tone || 0}`];
  const geo = o.round ? new THREE.CircleGeometry(0.5, 32) : new THREE.PlaneGeometry(1, 1);
  if (o.runner) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (W / D));
  }
  const m = add(g, geo, mat, 0, 0.006, 0, -Math.PI / 2, 0, 0);
  m.scale.set(W, D, 1);
  m.castShadow = false;
}

let runner = null;
function runnerMat(M) {
  if (!runner) {
    runner = M.rug1.clone();
    runner.map = M.rug1.map.clone();
    runner.map.wrapS = THREE.RepeatWrapping;
    runner.map.needsUpdate = true;
    runner.userData.tile = null;
  }
  return runner;
}

export const PROPS = {
  bed, nightstand, wardrobe, dresser, toychest, rockinghorse, kidtable, bathtub, toilet, sink,
  desk, chair, bookshelf, armchair, sofa, coffeetable, sidetable, clock, coatrack, bench,
  console: consoleT, fireplace, piano, rockingchair, tv, diningtable, chinacabinet, sideboard,
  counter, stove, fridge, kitchentable, pantry, rug,
};

function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

// Monta um móvel da lista FURNITURE já posicionado no mundo. Devolve { group, dyn }.
export function buildFurniture(def) {
  const M = materials();
  const rot = FACE_ROT[def.face || 's'];
  const sideways = def.face === 'e' || def.face === 'w';
  const W = sideways ? def.z1 - def.z0 : def.x1 - def.x0;
  const D = sideways ? def.x1 - def.x0 : def.z1 - def.z0;
  const cx = (def.x0 + def.x1) / 2;
  const cz = (def.z0 + def.z1) / 2;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const ctx = {
    seed: hash(def.id),
    dyn: {},
    cz,
    toLocal: (wx, wz) => {
      const dx = wx - cx;
      const dz = wz - cz;
      return [dx * c - dz * s, dx * s + dz * c];
    },
  };
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rot;
  const fn = PROPS[def.type];
  if (fn) fn(g, W, D, def.h, def.opts || {}, M, ctx);
  else box(g, W, def.h, D, M.wood, 0, 0, 0);
  return { group: g, dyn: ctx.dyn };
}

// Objetos arremessáveis, cada um com um formato.
export function buildObject(o) {
  const M = materials();
  const col = new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.6 });
  const g = new THREE.Group();
  const [w, h, d] = o.size;
  switch (o.kind) {
    case 'book':
      box(g, w, h, d, col, 0, -h / 2, 0);
      box(g, w - 0.01, h - 0.012, d - 0.012, M.paper, 0.006, -h / 2 + 0.006, 0);
      break;
    case 'vase':
      add(g, new THREE.LatheGeometry([[0, 0], [w * 0.35, 0], [w * 0.5, h * 0.35], [w * 0.3, h * 0.8], [w * 0.36, h]].map(([x, y]) => new THREE.Vector2(x, y - h / 2)), 14), col, 0, 0, 0);
      break;
    case 'mug':
      cyl(g, w / 2, w / 2 * 0.9, h, col, 0, -h / 2, 0, 12);
      add(g, new THREE.TorusGeometry(h * 0.28, 0.008, 6, 10), col, w / 2 + 0.01, 0, 0);
      break;
    case 'glass':
      add(g, new THREE.LatheGeometry([[0.005, 0], [w * 0.4, 0], [0.006, 0.01], [0.006, h * 0.5], [w * 0.5, h * 0.6], [w * 0.45, h]].map(([x, y]) => new THREE.Vector2(x, y - h / 2)), 12), M.glass, 0, 0, 0);
      break;
    case 'plate':
      cyl(g, w / 2, w / 2 * 0.7, h, col, 0, -h / 2, 0, 18);
      break;
    case 'pan':
      cyl(g, w / 2, w / 2 * 0.9, h, M.metal, 0, -h / 2, 0, 16);
      box(g, 0.035, 0.03, 0.05, M.black, w / 2 + 0.02, h / 2 - 0.04, 0);
      box(g, 0.035, 0.03, 0.05, M.black, -w / 2 - 0.02, h / 2 - 0.04, 0);
      break;
    case 'doll': {
      const dress = fabricMat(0x6a2a3a);
      cyl(g, 0.03, 0.06, h * 0.5, dress, 0, -h / 2, 0, 10);
      sph(g, 0.045, col, 0, h * 0.18, 0);
      sph(g, 0.048, fabricMat(0x3a2414), 0, h * 0.2, -0.01, 1, 1, 0.9);
      sph(g, 0.007, M.black, 0.015, h * 0.19, 0.04);
      sph(g, 0.007, M.black, -0.015, h * 0.19, 0.04);
      break;
    }
    case 'teddy': {
      const fur = fabricMat(o.color);
      sph(g, 0.08, fur, 0, -0.04, 0, 1, 1.1, 0.9);
      sph(g, 0.06, fur, 0, 0.08, 0.01);
      for (const sx of [-1, 1]) {
        sph(g, 0.022, fur, sx * 0.045, 0.13, 0);
        sph(g, 0.03, fur, sx * 0.07, -0.1, 0.03);
      }
      sph(g, 0.008, M.black, 0.02, 0.09, 0.055);
      sph(g, 0.008, M.black, -0.02, 0.09, 0.055);
      break;
    }
    case 'ball':
      sph(g, w / 2, col, 0, 0, 0);
      break;
    case 'frame':
      box(g, w, h, d, M.woodDark, 0, -h / 2, 0);
      box(g, 0.005, h - 0.04, d - 0.04, M.paper, w / 2, -h / 2 + 0.02, 0);
      break;
    case 'candle':
      cyl(g, w / 2, w * 0.6, 0.04, M.brass, 0, -h / 2, 0, 10);
      cyl(g, 0.012, 0.012, h * 0.4, M.brass, 0, -h / 2 + 0.04, 0, 6);
      cyl(g, 0.016, 0.016, h * 0.45, M.paper, 0, -h / 2 + 0.04 + h * 0.4, 0, 8);
      break;
    case 'bottle':
      cyl(g, w / 2, w / 2, h * 0.7, col, 0, -h / 2, 0, 10);
      cyl(g, w * 0.2, w / 2, h * 0.3, col, 0, -h / 2 + h * 0.7, 0, 10);
      break;
    case 'phone':
      box(g, w, h * 0.6, d, col, 0, -h / 2, 0);
      cylX(g, 0.02, w * 0.9, col, 0, h * 0.2, 0);
      cyl(g, 0.05, 0.05, 0.006, M.paper, 0, h * 0.1 - 0.02, d * 0.25, 14).rotation.x = -0.4;
      break;
    case 'hat':
      cyl(g, w / 2, w / 2, 0.012, col, 0, -h / 2, 0, 16);
      cyl(g, w * 0.3, w * 0.33, h - 0.012, col, 0, -h / 2 + 0.012, 0, 14);
      break;
    case 'remote':
      box(g, w, h, d, col, 0, -h / 2, 0);
      break;
    case 'soap':
      box(g, w, h, d, col, 0, -h / 2, 0);
      break;
    default:
      box(g, w, h, d, col, 0, -h / 2, 0);
  }
  return g;
}
