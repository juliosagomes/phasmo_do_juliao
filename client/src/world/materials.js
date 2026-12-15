// Catálogo de materiais e o "batcher", que junta a geometria fixa por material para a cena
// ter poucas chamadas de desenho.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { texture, wallpaperTexture, rugTexture } from './textures.js';

let M = null;

// userData.tile = metros por repetição da textura (o batcher gera UV pelo mundo).
// tile null = usa o UV da própria geometria (quadros, telas, mostradores).
function photo(name, tile, opts = {}, normalScale = 0.7) {
  const m = new THREE.MeshStandardMaterial({
    map: texture(name, 'd'),
    normalMap: texture(name, 'n'),
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughness: 0.85,
    ...opts,
  });
  m.userData.tile = tile;
  return m;
}

function plain(color, opts = {}, tile = 1) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...opts });
  m.userData.tile = tile;
  return m;
}

// Tecido: cor lisa com o relevo do veludo.
function fabric(color, opts = {}) {
  const m = new THREE.MeshStandardMaterial({
    color, roughness: 0.95, normalMap: texture('velvet', 'n'), normalScale: new THREE.Vector2(0.5, 0.5), ...opts,
  });
  m.userData.tile = 0.6;
  return m;
}

function paper(kind) {
  const m = new THREE.MeshStandardMaterial({
    map: wallpaperTexture(kind), normalMap: texture('wall_paper', 'n'), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.9,
  });
  m.userData.tile = 0.9;
  return m;
}

export function materials() {
  if (M) return M;
  M = {
    // pisos
    floorWood: photo('floor_wood', 1.8, { color: 0xb8a08a }),
    floorParquet: photo('floor_parquet', 1.3, { color: 0x9a8270, roughness: 0.7 }),
    floorKitchen: photo('floor_kitchen', 1.6, { color: 0xb0a898, roughness: 0.6 }),
    floorBath: photo('floor_bath', 1.4, { color: 0xb8b0a0, roughness: 0.5 }),
    deck: photo('deck', 2.2, { color: 0x8a7868 }),
    grass: photo('grass', 3.5, { color: 0x6a7258 }, 1),
    gravel: photo('gravel', 2.2, { color: 0x6a6258 }, 1),

    // paredes
    paperDamasco: paper('damasco'),
    paperFloral: paper('floral'),
    paperListras: paper('listras'),
    paperInfantil: paper('infantil'),
    paperOcre: paper('ocre'),
    plaster: photo('wall_plaster', 2.4, { color: 0xc0b0a0 }),
    plasterGreen: photo('wall_plaster', 2.4, { color: 0x8a9a80 }),
    tiles: photo('wall_tiles', 1.2, { color: 0xc8c8be, roughness: 0.35 }),
    ceiling: photo('ceiling', 2.5, { color: 0x9a948a }),
    exterior: photo('exterior', 3.2, { color: 0xc8b48c }, 1),
    exteriorBase: photo('exterior', 2.0, { color: 0x6a6052 }, 1),
    roof: photo('roof', 2.4, { color: 0xa08070 }, 1),
    wainscot: photo('wood_dark', 1.2, { color: 0x6a5040, roughness: 0.6 }),

    // madeira e acabamentos
    wood: photo('wood', 1.2, { color: 0xa08470, roughness: 0.6 }, 0.5),
    woodDark: photo('wood_dark', 1.4, { color: 0x7a6050, roughness: 0.55 }, 0.5),
    woodPainted: plain(0x6a7a6a, { roughness: 0.6 }),
    trim: plain(0xd8d0bc, { roughness: 0.55 }),
    door: photo('wood_dark', 1.6, { color: 0x8a6a52, roughness: 0.55 }, 0.6),

    // tecidos
    linen: photo('linen', 0.9, { color: 0xc8c0b0 }, 0.4),
    sheet: fabric(0xc8c0b0),
    redVelvet: fabric(0x5a2422),
    greenVelvet: fabric(0x2f3a2a),
    brownLeather: fabric(0x3c2a22, { roughness: 0.6 }),
    blanket: fabric(0x4a3a5a),
    kidBlanket: fabric(0x6a8aa0),
    curtain: fabric(0x4a1e1e, { side: THREE.DoubleSide }),
    curtainKid: fabric(0x7a8a6a, { side: THREE.DoubleSide }),

    // outros
    metal: plain(0x2a2a2a, { metalness: 0.7, roughness: 0.45 }),
    iron: plain(0x1a1a1a, { metalness: 0.6, roughness: 0.6 }),
    brass: plain(0xa08040, { metalness: 0.8, roughness: 0.35 }),
    chrome: plain(0xcccccc, { metalness: 0.9, roughness: 0.2 }),
    porcelain: plain(0xe8e6e0, { roughness: 0.2 }),
    enamel: plain(0xe0dccc, { roughness: 0.3 }),
    black: plain(0x111111, { roughness: 0.6 }),
    paper: plain(0xd8ceb0, { roughness: 0.9 }),
    stone: plain(0x5a5550, { roughness: 0.95 }),
    brick: plain(0x6a3a2a, { roughness: 0.95 }),
    soot: plain(0x0a0806, { roughness: 1 }),
    ember: plain(0x200000, { emissive: 0xff3300, emissiveIntensity: 0.6 }),
    mirror: plain(0x4a525a, { metalness: 0.7, roughness: 0.32 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x334455, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.2, depthWrite: false }),
    screen: plain(0x0a0e0c, { roughness: 0.15, emissive: 0x0a1410, emissiveIntensity: 0.4 }),
    piano: plain(0x0c0a08, { roughness: 0.25 }),
    keysWhite: plain(0xe8e0cc, { roughness: 0.4 }),
    bark: plain(0x2a2018, { roughness: 1 }),
    leaves: plain(0x1a2418, { roughness: 1 }),
    fence: photo('wood', 1.0, { color: 0x5a4a3a }, 0.6),
    vanBody: plain(0xc9c6bc, { roughness: 0.45, metalness: 0.3 }),
    vanTrim: plain(0x2a2a2a, { roughness: 0.6, metalness: 0.3 }),
    rubber: plain(0x0d0d0d, { roughness: 0.9 }),
    lightLens: plain(0xffffff, { emissive: 0xfff0c0, emissiveIntensity: 1.5 }),
    tailLens: plain(0x400000, { emissive: 0xff1010, emissiveIntensity: 0.8 }),
    monitor: plain(0x081010, { emissive: 0x2a8a6a, emissiveIntensity: 0.9 }),
  };
  M.glass.userData.tile = 1;
  for (const tone of [0, 1, 2, 3]) {
    const m = new THREE.MeshStandardMaterial({ map: rugTexture(tone), normalMap: texture('carpet', 'n'), roughness: 1 });
    m.userData.tile = null;
    M[`rug${tone}`] = m;
  }
  // Luar de preenchimento só nas coisas de fora: um brilho azulado fraco que mantém a casa
  // visível pelo lado da sombra, sem clarear o interior (uma luz ambiente clarearia tudo).
  for (const [k, f] of Object.entries({ exterior: 1, exteriorBase: 0.8, roof: 0.9, grass: 1.1, gravel: 1, deck: 0.7, fence: 1, bark: 1.2, leaves: 0.7, vanBody: 0.5 })) {
    const m = M[k];
    m.emissive = new THREE.Color(0x1c2638).multiplyScalar(f);
    if (m.map) m.emissiveMap = m.map;
    else m.emissive.multiplyScalar(0.4);
  }
  return M;
}

// Junta malhas fixas por material. Cada malha é transformada para o mundo, ganha UV pelo
// mundo (para as texturas casarem entre peças) e vira parte de uma malha única.
export class Batcher {
  constructor() {
    this.groups = new Map();
  }

  add(mesh, { cast = true, receive = true } = {}) {
    mesh.updateWorldMatrix(true, false);
    let g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    g.applyMatrix4(mesh.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
    const tile = mesh.material.userData.tile;
    if (tile) worldUV(g, tile);
    g.clearGroups();
    const key = `${mesh.material.uuid}|${cast}|${receive}`;
    if (!this.groups.has(key)) this.groups.set(key, { mat: mesh.material, cast, receive, list: [] });
    this.groups.get(key).list.push(g);
  }

  // Percorre um grupo e manda as malhas para o batcher, pulando galhos marcados como dinâmicos.
  addTree(root, opts = {}) {
    root.updateWorldMatrix(true, true);
    const walk = (o) => {
      if (o.userData.dynamic) return;
      if (o.isMesh && !o.isInstancedMesh) this.add(o, { cast: o.castShadow !== false && opts.cast !== false, receive: opts.receive !== false });
      for (const c of o.children) walk(c);
    };
    walk(root);
  }

  flush(parent) {
    const out = [];
    for (const { mat, cast, receive, list } of this.groups.values()) {
      const geo = mergeGeometries(list, false);
      if (!geo) continue;
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = cast;
      m.receiveShadow = receive;
      m.matrixAutoUpdate = false;
      parent.add(m);
      out.push(m);
    }
    this.groups.clear();
    return out;
  }
}

function worldUV(g, tile) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    let u;
    let v;
    if (ay >= ax && ay >= az) {
      u = p.getX(i);
      v = p.getZ(i);
    } else if (ax >= az) {
      u = -p.getZ(i) * Math.sign(n.getX(i) || 1);
      v = p.getY(i);
    } else {
      u = p.getX(i) * Math.sign(n.getZ(i) || 1);
      v = p.getY(i);
    }
    uv.setXY(i, u / tile, v / tile);
  }
  uv.needsUpdate = true;
}
