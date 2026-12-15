import * as THREE from 'three';
import {
  WALLS, LINTELS, DOORS, FURNITURE, OBJECTS, SWITCHES, LIGHTS, VAN, HOUSE, OUTSIDE,
  WALL_H, DOOR_H, DOOR_W, ROOM_RECTS, STATIC_COLLIDERS, doorClosedBox, doorsOfRoom,
} from './rooms.js';

const OPEN_SIGN = { quarto: 1, cozinha: 1, sala: 1, frente: -1 };

function box(w, h, d, color, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...opts });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function aabbMesh(b, color, y0 = 0) {
  const m = box(b.x1 - b.x0, b.h, b.z1 - b.z0, color);
  m.position.set((b.x0 + b.x1) / 2, y0 + b.h / 2, (b.z0 + b.z1) / 2);
  return m;
}

export function buildHouse(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const interactables = [];

  // Chão de fora, chão e teto da casa
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ color: 0x141a12, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(10, -0.01, 0);
  ground.receiveShadow = true;
  root.add(ground);

  const floorMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.85 });
  for (const r of Object.values(ROOM_RECTS)) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0), floorMat);
    f.rotation.x = -Math.PI / 2;
    f.position.set((r.x0 + r.x1) / 2, 0.001, (r.z0 + r.z1) / 2);
    f.receiveShadow = true;
    root.add(f);
  }
  const ceil = new THREE.Mesh(
    new THREE.PlaneGeometry(HOUSE.x1 - HOUSE.x0 + 0.4, HOUSE.z1 - HOUSE.z0 + 0.4),
    new THREE.MeshStandardMaterial({ color: 0x3d3833, roughness: 1, side: THREE.DoubleSide })
  );
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set((HOUSE.x0 + HOUSE.x1) / 2, WALL_H, (HOUSE.z0 + HOUSE.z1) / 2);
  root.add(ceil);
  const roof = box(HOUSE.x1 - HOUSE.x0 + 1, 0.3, HOUSE.z1 - HOUSE.z0 + 1, 0x241a16);
  roof.position.set((HOUSE.x0 + HOUSE.x1) / 2, WALL_H + 0.15, (HOUSE.z0 + HOUSE.z1) / 2);
  root.add(roof);

  // Paredes
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x6b6152, roughness: 0.95 });
  for (const w of WALLS) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w.x1 - w.x0, w.h, w.z1 - w.z0), wallMat);
    m.position.set((w.x0 + w.x1) / 2, w.h / 2, (w.z0 + w.z1) / 2);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
  }
  for (const l of LINTELS) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(l.x1 - l.x0, l.h, l.z1 - l.z0), wallMat);
    m.position.set((l.x0 + l.x1) / 2, l.y0 + l.h / 2, (l.z0 + l.z1) / 2);
    root.add(m);
  }

  // Móveis
  for (const f of FURNITURE) {
    const m = aabbMesh(f, f.color);
    if (f.id === 'armario') {
      m.userData = { kind: 'closet' };
      interactables.push(m);
      // frestas da porta do armário
      const slit = box(0.02, 1.9, 0.01, 0x0a0806);
      slit.position.set((f.x0 + f.x1) / 2, 1.0, f.z1 + 0.006);
      root.add(slit);
    }
    root.add(m);
  }
  // cabeceira e travesseiro, para a cama parecer cama
  const head = box(1.8, 0.5, 0.08, 0x3b2a1e);
  head.position.set(1.1, 0.75, -4.78);
  root.add(head);
  const pillow = box(0.9, 0.12, 0.4, 0xb8b0a0);
  pillow.position.set(1.1, 0.56, -4.45);
  root.add(pillow);
  // TV
  const tv = box(1.2, 0.7, 0.06, 0x050505, { roughness: 0.3 });
  tv.position.set(8.5, 0.95, -4.7);
  root.add(tv);

  // Objetos arremessáveis
  const objects = {};
  for (const o of OBJECTS) {
    const m = box(o.size[0], o.size[1], o.size[2], o.color);
    m.position.set(o.pos[0], o.pos[1], o.pos[2]);
    m.userData = { home: o.pos.slice(), room: o.room };
    objects[o.id] = { mesh: m, anim: null, room: o.room };
    root.add(m);
  }

  // Luzes dos cômodos
  const roomLights = {};
  for (const [room, [x, z]] of Object.entries(LIGHTS)) {
    const light = new THREE.PointLight(0xffd9a0, room === 'corredor' ? 5 : 9, 9, 1.6);
    light.position.set(x, WALL_H - 0.25, z);
    root.add(light);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffd9a0, emissiveIntensity: 0 })
    );
    bulb.position.copy(light.position);
    root.add(bulb);
    const cord = box(0.01, 0.15, 0.01, 0x111111);
    cord.position.set(x, WALL_H - 0.08, z);
    root.add(cord);
    roomLights[room] = { light, bulb, on: false, base: light.intensity, flickerUntil: 0 };
    light.intensity = 0;
  }

  // Interruptores
  for (const s of SWITCHES) {
    const plate = box(0.02, 0.13, 0.09, 0xd8d0c0);
    plate.position.set(s.x, 1.3, s.z);
    plate.userData = { kind: 'switch', room: s.room };
    interactables.push(plate);
    root.add(plate);
  }

  // Portas
  const doors = {};
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x4a3324, roughness: 0.8 });
  for (const d of DOORS) {
    const pivot = new THREE.Group();
    pivot.position.set(d.x, 0, d.z - DOOR_W / 2);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.06, DOOR_H - 0.02, DOOR_W - 0.04), doorMat);
    panel.position.set(0, DOOR_H / 2, DOOR_W / 2);
    panel.castShadow = true;
    panel.userData = { kind: 'door', id: d.id };
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshStandardMaterial({ color: 0x8a7a50, metalness: 0.6, roughness: 0.4 }));
    knob.position.set(0, 1.0, DOOR_W - 0.15);
    const knob2 = knob.clone();
    knob.position.x = 0.05;
    knob2.position.x = -0.05;
    panel.add(knob, knob2);
    pivot.add(panel);
    root.add(pivot);
    interactables.push(panel);
    doors[d.id] = { def: d, pivot, panel, open: false, angle: 0, speed: 3 };
  }

  // Van
  const van = new THREE.Group();
  const body = box(VAN.w, VAN.h - 0.3, VAN.l, 0xc9c6bc);
  body.position.y = 0.3 + (VAN.h - 0.3) / 2;
  van.add(body);
  const glass = box(VAN.w + 0.02, 0.5, 0.9, 0x10161c, { roughness: 0.2 });
  glass.position.set(0, VAN.h - 0.45, -VAN.l / 2 + 0.6);
  van.add(glass);
  for (const [wx, wz] of [[-1, -1.5], [1, -1.5], [-1, 1.5], [1, 1.5]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 14), new THREE.MeshStandardMaterial({ color: 0x111111 }));
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx * (VAN.w / 2), 0.33, wz);
    van.add(wheel);
  }
  van.position.set(VAN.x, 0, VAN.z);
  root.add(van);
  const vanLight = new THREE.PointLight(0x9ab8ff, 3, 7, 1.5);
  vanLight.position.set(VAN.x - 1.6, 2.2, VAN.z);
  root.add(vanLight);

  // Calçada até a porta e cerca baixa do quintal
  const path = new THREE.Mesh(new THREE.PlaneGeometry(VAN.x - HOUSE.x1 - 1, 1.2), new THREE.MeshStandardMaterial({ color: 0x2b2a26, roughness: 1 }));
  path.rotation.x = -Math.PI / 2;
  path.position.set((HOUSE.x1 + VAN.x - 1) / 2, 0.002, 0);
  root.add(path);
  for (const [x0, z0, x1, z1] of [
    [OUTSIDE.x0, OUTSIDE.z0, OUTSIDE.x1, OUTSIDE.z0],
    [OUTSIDE.x0, OUTSIDE.z1, OUTSIDE.x1, OUTSIDE.z1],
    [OUTSIDE.x1, OUTSIDE.z0, OUTSIDE.x1, OUTSIDE.z1],
  ]) {
    const fence = box(Math.max(0.08, x1 - x0), 0.9, Math.max(0.08, z1 - z0), 0x2a2018);
    fence.position.set((x0 + x1) / 2, 0.45, (z0 + z1) / 2);
    root.add(fence);
  }

  function setLight(room, on) {
    const L = roomLights[room];
    if (!L) return;
    L.on = on;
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
    d.angle = OPEN_SIGN[id] * (Math.PI / 2) * 0.9; // abre de supetão...
    d.speed = 14; // ...e bate rápido
  }

  // Arremessa um objeto: parábola até "to" em "dur" segundos.
  function throwObject(id, to, dur = 0.7) {
    const o = objects[id];
    if (!o) return;
    const from = o.mesh.position.clone();
    o.anim = { from, to: new THREE.Vector3(...to), t: 0, dur, spin: (Math.random() - 0.5) * 20 };
  }

  function colliders(doorState) {
    const extra = [];
    for (const d of DOORS) {
      const st = doorState?.[d.id];
      const closed = st ? !st.open : !doors[d.id].open;
      if (closed) extra.push(doorClosedBox(d));
    }
    return STATIC_COLLIDERS.concat(extra);
  }

  function update(dt, nowS) {
    for (const [, L] of Object.entries(roomLights)) {
      let target = L.on ? L.base : 0;
      if (nowS < L.flickerUntil && L.on) target *= Math.random() < 0.35 ? 0.05 : 0.6 + Math.random() * 0.4;
      L.light.intensity = target;
      L.bulb.material.emissiveIntensity = target > 0 ? 1.5 * (target / L.base) : 0;
    }
    for (const d of Object.values(doors)) {
      const target = d.open ? OPEN_SIGN[d.def.id] * (Math.PI / 2) : 0;
      const diff = target - d.angle;
      const step = d.speed * dt;
      d.angle = Math.abs(diff) <= step ? target : d.angle + Math.sign(diff) * step;
      if (d.angle === target) d.speed = 3;
      d.pivot.rotation.y = d.angle;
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
  }

  return {
    root, interactables, roomLights, doors, objects,
    setLight, flickerLight, setDoorOpen, slamDoor, throwObject, colliders, update,
    doorsOfRoom,
  };
}
