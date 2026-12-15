// Lado de fora: céu, lua, chão, cerca, árvores, poço, varal, varanda, van e chuva.
import * as THREE from 'three';
import { OUTSIDE, VAN, PORCH, WELL, TREES, HOUSE, WALL_H } from './rooms.js';
import { materials } from './materials.js';
import { box, cyl } from './props.js';
import { skyTexture, glowTexture, rng } from './textures.js';

function plane(parent, w, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  m.castShadow = false;
  parent.add(m);
  return m;
}

function deadTree(g, x, z, s, r) {
  const M = materials();
  const H = (4.5 + r() * 2) * s;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.28 * s, H, 8), M.bark);
  trunk.position.set(x, H / 2, z);
  trunk.rotation.z = (r() - 0.5) * 0.12;
  g.add(trunk);
  const branch = (px, py, pz, len, rad, yaw, pitch, depth) => {
    const dir = new THREE.Vector3(Math.cos(yaw) * Math.sin(pitch), Math.cos(pitch), Math.sin(yaw) * Math.sin(pitch));
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.55, rad, len, 6), M.bark);
    const mid = new THREE.Vector3(px, py, pz).addScaledVector(dir, len / 2);
    m.position.copy(mid);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    g.add(m);
    if (depth <= 0) return;
    const end = new THREE.Vector3(px, py, pz).addScaledVector(dir, len);
    const n = 2 + Math.floor(r() * 2);
    for (let i = 0; i < n; i++) {
      branch(end.x, end.y, end.z, len * (0.55 + r() * 0.2), rad * 0.6, yaw + (r() - 0.5) * 2.2, pitch + (r() - 0.3) * 0.7, depth - 1);
    }
  };
  const nb = 3 + Math.floor(r() * 3);
  for (let i = 0; i < nb; i++) {
    const h = H * (0.45 + r() * 0.5);
    branch(x, h, z, (1.2 + r() * 1.2) * s, 0.09 * s, r() * Math.PI * 2, 0.6 + r() * 0.6, 2);
  }
}

function pineTree(g, x, z, s, r) {
  const M = materials();
  const H = (5 + r() * 2.5) * s;
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.22 * s, H * 0.4, 7), M.bark);
  t.position.set(x, H * 0.2, z);
  g.add(t);
  const layers = 5;
  for (let i = 0; i < layers; i++) {
    const k = i / layers;
    const rad = (1.9 - k * 1.5) * s;
    const h = (1.8 - k * 0.6) * s;
    const c = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 9), M.leaves);
    c.position.set(x, H * 0.25 + k * H * 0.7 + h / 2, z);
    c.rotation.y = r() * 3;
    g.add(c);
  }
}

function buildVan(g) {
  const M = materials();
  const v = new THREE.Group();
  v.position.set(VAN.x, 0, VAN.z);
  g.add(v);
  const L = VAN.l;
  const W = VAN.w;
  // carroceria: baú atrás, cabine na frente (+x)
  box(v, L - 1.1, 1.85, W, M.vanBody, -0.55, 0.42, 0);
  box(v, 1.1, 1.05, W - 0.04, M.vanBody, L / 2 - 0.55, 0.42, 0);
  const wind = box(v, 0.05, 0.85, W - 0.2, M.glass, L / 2 - 1.0, 1.42, 0);
  wind.rotation.z = 0.5;
  box(v, 0.8, 0.12, W - 0.02, M.vanBody, L / 2 - 1.15, 2.15, 0);
  for (const sz of [-1, 1]) {
    box(v, 0.9, 0.55, 0.02, M.glass, L / 2 - 1.35, 1.48, sz * (W / 2 + 0.005));
    box(v, L - 0.2, 0.08, 0.03, M.vanTrim, -0.1, 0.55, sz * (W / 2 + 0.01));
  }
  box(v, 0.08, 0.3, W - 0.1, M.vanTrim, L / 2 + 0.02, 0.4, 0);
  for (const sz of [-1, 1]) {
    box(v, 0.04, 0.14, 0.3, M.lightLens, L / 2 + 0.01, 1.05, sz * 0.75);
    box(v, 0.04, 0.22, 0.12, M.tailLens, -L / 2 - 0.01, 1.0, sz * 0.98);
  }
  // rodas
  for (const wx of [-L / 2 + 0.9, L / 2 - 0.8]) {
    for (const sz of [-1, 1]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 16), M.rubber);
      wh.rotation.x = Math.PI / 2;
      wh.position.set(wx, 0.38, sz * (W / 2 - 0.08));
      v.add(wh);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.27, 12), M.chrome);
      cap.rotation.x = Math.PI / 2;
      cap.position.copy(wh.position);
      v.add(cap);
    }
  }
  // portas traseiras abertas, prateleiras e monitores lá dentro
  for (const sz of [-1, 1]) {
    const door = box(v, 0.04, 1.75, W / 2 - 0.05, M.vanBody, -L / 2 - W / 4 + 0.05, 0.47, sz * (W / 2 + 0.02));
    door.rotation.y = sz * Math.PI * 0.5;
    door.position.set(-L / 2 - (W / 4) + 0.02, 0.47 + 1.75 / 2, sz * (W / 2 + 0.03));
  }
  box(v, 0.02, 1.7, W - 0.1, M.soot, -L / 2 + 0.02, 0.45, 0);
  box(v, 1.6, 0.04, 0.45, M.metal, -L / 2 + 1.1, 1.05, -W / 2 + 0.3);
  box(v, 1.6, 0.04, 0.45, M.metal, -L / 2 + 1.1, 1.55, -W / 2 + 0.3);
  for (let i = 0; i < 3; i++) {
    box(v, 0.45, 0.32, 0.04, M.black, -L / 2 + 0.6 + i * 0.5, 1.6, -W / 2 + 0.2);
    box(v, 0.4, 0.26, 0.01, M.monitor, -L / 2 + 0.6 + i * 0.5, 1.63, -W / 2 + 0.225);
  }
  for (let i = 0; i < 3; i++) box(v, 0.4, 0.3, 0.35, M.black, -L / 2 + 0.6 + i * 0.5, 1.09, -W / 2 + 0.3);
  box(v, 1.4, 0.06, 0.6, M.metal, -L / 2 + 1.0, 0.82, W / 2 - 0.4);
  // bagageiro e antena
  box(v, L - 1.4, 0.04, W - 0.3, M.vanTrim, -0.7, 2.3, 0);
  cyl(v, 0.01, 0.01, 0.9, M.chrome, -1.5, 2.3, 0.6, 4);
  return v;
}

function buildWell(g) {
  const M = materials();
  const stone2 = M.stone.clone();
  stone2.side = THREE.DoubleSide;
  stone2.userData.tile = 1;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(WELL.r, WELL.r + 0.05, 0.8, 18, 1, true), stone2);
  ring.position.set(WELL.x, 0.4, WELL.z);
  g.add(ring);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(WELL.r - 0.07, 0.09, 6, 20), M.stone);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(WELL.x, 0.82, WELL.z);
  g.add(rim);
  const water = plane(g, (WELL.r - 0.15) * 2, (WELL.r - 0.15) * 2, M.soot, WELL.x, 0.15, WELL.z);
  water.scale.set(1, 1, 1);
  for (const sx of [-1, 1]) box(g, 0.1, 1.9, 0.1, M.woodDark, WELL.x + sx * (WELL.r + 0.02), 0, WELL.z);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, WELL.r * 2 + 0.3, 8), M.woodDark);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(WELL.x, 1.65, WELL.z);
  g.add(bar);
  for (const sz of [-1, 1]) {
    const r = box(g, WELL.r * 2 + 0.6, 0.04, 0.7, M.roof, WELL.x, 2.05 - 0.15, WELL.z + sz * 0.3);
    r.rotation.x = sz * 0.5;
  }
  cyl(g, 0.008, 0.008, 0.9, M.paper, WELL.x, 0.75, WELL.z, 4);
  cyl(g, 0.12, 0.1, 0.2, M.woodDark, WELL.x, 0.55, WELL.z, 10);
}

export function buildExterior(root, temp) {
  const M = materials();
  const r = rng(4242);

  // céu e lua
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(150, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false })
  );
  sky.position.set(13, 0, 0);
  sky.renderOrder = -1;
  root.add(sky);
  const moonDir = new THREE.Vector3(0.55, 0.62, 0.56).normalize();
  const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(230,235,255,1)', 'rgba(120,140,200,0)'), fog: false, depthWrite: false, transparent: true }));
  moonSprite.position.set(13, 0, 0).addScaledVector(moonDir, 140);
  moonSprite.scale.setScalar(22);
  root.add(moonSprite);
  const moonDisk = new THREE.Mesh(new THREE.CircleGeometry(3.2, 32), new THREE.MeshBasicMaterial({ color: 0xdfe4f0, fog: false }));
  moonDisk.position.copy(moonSprite.position).addScaledVector(moonDir, -1);
  moonDisk.lookAt(13, 0, 0);
  root.add(moonDisk);

  const hemi = new THREE.HemisphereLight(0x4a5a80, 0x14110c, 0.42);
  root.add(hemi);
  const moon = new THREE.DirectionalLight(0xa8b8e0, 1.9);
  moon.position.set(13, 0, 0).addScaledVector(moonDir, 40);
  moon.target.position.set(13, 0, 0);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  const sc = moon.shadow.camera;
  sc.left = -30;
  sc.right = 30;
  sc.top = 26;
  sc.bottom = -26;
  sc.near = 5;
  sc.far = 90;
  moon.shadow.bias = -0.0008;
  moon.shadow.normalBias = 0.03;
  moon.shadow.autoUpdate = false;
  moon.shadow.needsUpdate = true;
  root.add(moon, moon.target);

  // chão: grama, cascalho da entrada, trilha até os fundos
  plane(temp, 140, 140, M.grass, 13, -0.01, 0);
  plane(temp, 11.5, 3.4, M.gravel, 28.2, 0.004, VAN.z);
  plane(temp, 3.6, 1.6, M.gravel, 23.0 + 0.5, 0.005, -3.5);
  for (let i = 0; i < 5; i++) {
    const s = cyl(temp, 0.28, 0.3, 0.04, M.stone, -0.7 - i * 0.75, 0, 4.9 - i * 0.35, 9);
    s.castShadow = false;
  }

  // varanda da frente
  const deck = box(temp, PORCH.x1 - PORCH.x0, 0.08, PORCH.z1 - PORCH.z0, M.deck, (PORCH.x0 + PORCH.x1) / 2, -0.02, (PORCH.z0 + PORCH.z1) / 2);
  deck.castShadow = false;
  for (const z of [PORCH.z0 + 0.1, PORCH.z1 - 0.1]) {
    cyl(temp, 0.07, 0.08, 2.45, M.trim, PORCH.x1 - 0.2, 0, z, 10);
    box(temp, PORCH.x1 - PORCH.x0 - 0.2, 0.06, 0.06, M.trim, (PORCH.x0 + PORCH.x1) / 2 - 0.1, 0.85, z);
    box(temp, PORCH.x1 - PORCH.x0 - 0.2, 0.06, 0.06, M.trim, (PORCH.x0 + PORCH.x1) / 2 - 0.1, 0.4, z);
  }
  const pr = box(temp, PORCH.x1 - PORCH.x0 + 0.6, 0.1, PORCH.z1 - PORCH.z0 + 0.8, M.roof, (PORCH.x0 + PORCH.x1) / 2 + 0.3, 2.45, (PORCH.z0 + PORCH.z1) / 2);
  pr.rotation.z = -0.12;
  box(temp, 1.2, 0.45, 0.45, M.woodDark, PORCH.x0 + 0.5, 0, PORCH.z0 + 0.6).rotation.y = Math.PI / 2;
  // lampião da varanda (pisca)
  const porchBulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffb060, emissiveIntensity: 1.5 }));
  porchBulb.position.set(HOUSE.x1 + 0.35, 2.25, -2.45);
  root.add(porchBulb);
  box(temp, 0.18, 0.28, 0.18, M.iron, HOUSE.x1 + 0.35, 2.12, -2.45).material = M.iron;
  const porchLight = new THREE.PointLight(0xffa860, 2.2, 7, 1.6);
  porchLight.position.set(HOUSE.x1 + 0.5, 2.1, -2.45);
  root.add(porchLight);

  // cerca de estacas (instanciada) e trilhos
  const posts = [];
  const step = 0.2;
  const edges = [
    [OUTSIDE.x0, OUTSIDE.z0, OUTSIDE.x1, OUTSIDE.z0],
    [OUTSIDE.x1, OUTSIDE.z0, OUTSIDE.x1, OUTSIDE.z1],
    [OUTSIDE.x1, OUTSIDE.z1, OUTSIDE.x0, OUTSIDE.z1],
    [OUTSIDE.x0, OUTSIDE.z1, OUTSIDE.x0, OUTSIDE.z0],
  ];
  for (const [ax, az, bx, bz] of edges) {
    const len = Math.hypot(bx - ax, bz - az);
    for (let d = 0; d < len; d += step) {
      if (r() < 0.06) continue; // estacas faltando
      posts.push([ax + ((bx - ax) * d) / len, az + ((bz - az) * d) / len, (r() - 0.5) * 0.25, 0.85 + r() * 0.25]);
    }
    for (const y of [0.3, 0.75]) {
      const rail = box(temp, Math.max(0.05, Math.abs(bx - ax)), 0.06, Math.max(0.05, Math.abs(bz - az)), M.fence, (ax + bx) / 2, y, (az + bz) / 2);
      rail.castShadow = false;
    }
  }
  const picket = new THREE.BoxGeometry(0.09, 1, 0.03);
  picket.translate(0, 0.5, 0);
  const fence = new THREE.InstancedMesh(picket, M.fence, posts.length);
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  posts.forEach(([x, z, tilt, h], i) => {
    q.setFromEuler(new THREE.Euler(tilt * 0.4, 0, tilt));
    mtx.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(1, h, 1));
    fence.setMatrixAt(i, mtx);
  });
  fence.receiveShadow = true;
  root.add(fence);

  // árvores (dentro do quintal colidem; as de fora só fazem silhueta)
  for (const t of TREES) (t.kind === 'dead' ? deadTree : pineTree)(temp, t.x, t.z, t.s, r);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + r() * 0.1;
    const rad = 30 + r() * 14;
    const x = 13 + Math.cos(a) * rad * 1.15;
    const z = Math.sin(a) * rad;
    if (x > OUTSIDE.x0 - 2 && x < OUTSIDE.x1 + 2 && z > OUTSIDE.z0 - 2 && z < OUTSIDE.z1 + 2) continue;
    (r() < 0.55 ? pineTree : deadTree)(temp, x, z, 1 + r() * 0.6, r);
  }

  buildWell(temp);

  // varal com um lençol (balança com o vento)
  for (const z of [-6.2, -1.6]) {
    box(temp, 0.08, 1.9, 0.08, M.woodDark, -3.0, 0, z);
    box(temp, 0.06, 0.06, 0.5, M.woodDark, -3.0, 1.85, z);
  }
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 4.6, 4), M.paper);
  line.rotation.x = Math.PI / 2;
  line.position.set(-3.0, 1.88, -3.9);
  temp.add(line);
  const sheetGeo = new THREE.PlaneGeometry(1.5, 1.3, 10, 8);
  sheetGeo.translate(0, -0.65, 0);
  const sheet = new THREE.Mesh(sheetGeo, new THREE.MeshStandardMaterial({ color: 0xb8b4a8, roughness: 0.95, side: THREE.DoubleSide }));
  sheet.position.set(-3.0, 1.88, -3.6);
  sheet.rotation.y = Math.PI / 2;
  sheet.castShadow = true;
  root.add(sheet);
  const sheetBase = Float32Array.from(sheetGeo.attributes.position.array);

  // van
  buildVan(temp);
  const vanLight = new THREE.PointLight(0x9ab8ff, 2.5, 6, 1.5);
  vanLight.position.set(VAN.x - VAN.l / 2 + 0.6, 1.9, VAN.z);
  root.add(vanLight);

  // chuva: riscos que caem em volta da câmera (somem dentro da casa)
  const N = 1400;
  const rain = new Float32Array(N * 6);
  const drops = [];
  for (let i = 0; i < N; i++) drops.push([r() * 30 - 15, r() * 12, r() * 30 - 15, 9 + r() * 4]);
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rain, 3));
  const rainMesh = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0x9aa8c0, transparent: true, opacity: 0.18, depthWrite: false }));
  rainMesh.frustumCulled = false;
  root.add(rainMesh);
  const camPos = new THREE.Vector3();
  const inside = (x, z) => x > HOUSE.x0 - 0.3 && x < HOUSE.x1 + 0.3 && z > HOUSE.z0 - 0.3 && z < HOUSE.z1 + 0.3;
  const underPorch = (x, z) => x > PORCH.x0 && x < PORCH.x1 + 0.3 && z > PORCH.z0 - 0.4 && z < PORCH.z1 + 0.4;

  let flash = 0;
  const base = { moon: moon.intensity, hemi: hemi.intensity };

  return {
    moon, hemi, porchLight, vanLight,
    setCamera(v) {
      camPos.copy(v);
    },
    lightning(strength = 1) {
      flash = Math.max(flash, strength);
    },
    get flash() {
      return flash;
    },
    update(dt, nowS) {
      // relâmpago: dois ou três clarões rápidos
      if (flash > 0) flash = Math.max(0, flash - dt * 2.2);
      const f = flash > 0 ? flash * (0.6 + 0.4 * Math.sin(nowS * 60) ** 2) : 0;
      moon.intensity = base.moon + f * 5;
      hemi.intensity = base.hemi + f * 1.6;
      // lampião falhando
      const flick = Math.sin(nowS * 17) * Math.sin(nowS * 3.1) > 0.92 ? 0.15 : 1;
      porchLight.intensity = 2.2 * flick;
      porchBulb.material.emissiveIntensity = 1.5 * flick;
      // lençol ao vento
      const p = sheetGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = sheetBase[i * 3];
        const y = sheetBase[i * 3 + 1];
        p.setZ(i, Math.sin(nowS * 2.2 + x * 2.5) * 0.08 * (-y) + Math.sin(nowS * 3.7 + y * 4) * 0.03 * (-y));
      }
      p.needsUpdate = true;
      sheetGeo.computeVertexNormals();
      // chuva
      let k = 0;
      for (const d of drops) {
        d[1] -= d[3] * dt;
        if (d[1] < 0) d[1] += 12;
        const x = camPos.x + ((((d[0] - camPos.x + 15) % 30) + 30) % 30) - 15;
        const z = camPos.z + ((((d[2] - camPos.z + 15) % 30) + 30) % 30) - 15;
        const hide = inside(x, z) || underPorch(x, z);
        const y = hide ? -50 : d[1];
        rain[k++] = x;
        rain[k++] = y;
        rain[k++] = z;
        rain[k++] = x + 0.03;
        rain[k++] = y + 0.35;
        rain[k++] = z + 0.02;
      }
      rainGeo.attributes.position.needsUpdate = true;
    },
  };
}

export const SKY_FOG = 0x070a12;
export { WALL_H };
