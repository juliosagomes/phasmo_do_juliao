import * as THREE from 'three';

// Investigador montado com formas simples, com articulações para andar, mirar a lanterna e cair.
// A origem fica no chão, entre os pés; a frente é -z (como a câmera com yaw 0).

export const PLAYER_COLORS = [0x3a6ea5, 0xa5523a, 0x4f8a3a, 0x8a5aa0];
const SKIN = [0xc8a080, 0x8a6048, 0xe0bca0, 0x6a4a36];

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...opts });
}

function part(parent, geo, m, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function nameSprite(name) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(28, 12, 200, 42, 10);
  ctx.fill();
  ctx.fillStyle = '#e8e0d0';
  ctx.fillText(name.slice(0, 14), 128, 43);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  s.scale.set(0.8, 0.2, 1);
  s.position.y = 2.08;
  s.renderOrder = 10;
  return s;
}

export function createAvatar({ color = PLAYER_COLORS[0], skinIdx = 0, name = '' } = {}) {
  const root = new THREE.Group();
  const jacket = mat(color, { roughness: 0.75 });
  const pants = mat(0x454b55);
  const boots = mat(0x2a2018, { roughness: 0.6 });
  const skin = mat(SKIN[skinIdx % SKIN.length], { roughness: 0.7 });
  const vest = mat(0x2c2f24, { roughness: 0.8 });
  const stripe = mat(0xb8b8a8, { roughness: 0.3, metalness: 0.4, emissive: 0x202018 });
  const dark = mat(0x111111, { roughness: 0.5 });
  const metal = mat(0x777777, { roughness: 0.35, metalness: 0.8 });

  // quadril e pernas
  const hips = new THREE.Group();
  hips.position.y = 0.94;
  root.add(hips);
  part(hips, new THREE.BoxGeometry(0.34, 0.16, 0.2), pants, 0, 0, 0);
  part(hips, new THREE.BoxGeometry(0.36, 0.05, 0.22), dark, 0, 0.07, 0); // cinto
  part(hips, new THREE.BoxGeometry(0.06, 0.04, 0.02), metal, 0, 0.07, -0.115);
  const legs = [];
  for (const sx of [-1, 1]) {
    const thigh = new THREE.Group();
    thigh.position.set(sx * 0.1, -0.05, 0);
    hips.add(thigh);
    part(thigh, new THREE.CapsuleGeometry(0.075, 0.3, 4, 8), pants, 0, -0.2, 0);
    part(thigh, new THREE.BoxGeometry(0.06, 0.1, 0.1), pants, sx * 0.07, -0.22, 0); // bolso
    const knee = new THREE.Group();
    knee.position.y = -0.42;
    thigh.add(knee);
    part(knee, new THREE.CapsuleGeometry(0.065, 0.3, 4, 8), pants, 0, -0.2, 0);
    const foot = part(knee, new THREE.BoxGeometry(0.12, 0.1, 0.27), boots, 0, -0.42, -0.05);
    foot.geometry.translate(0, 0, 0);
    legs.push({ thigh, knee, sx });
  }

  // tronco
  const chest = new THREE.Group();
  chest.position.y = 0.98;
  root.add(chest);
  part(chest, new THREE.CapsuleGeometry(0.19, 0.28, 4, 12), jacket, 0, 0.3, 0).scale.set(1.12, 1, 0.68);
  const v = part(chest, new THREE.CapsuleGeometry(0.2, 0.2, 4, 12), vest, 0, 0.27, 0);
  v.scale.set(1.12, 1, 0.72);
  for (const y of [0.18, 0.32]) part(chest, new THREE.BoxGeometry(0.46, 0.035, 0.3), stripe, 0, y, 0);
  part(chest, new THREE.BoxGeometry(0.08, 0.1, 0.03), dark, 0.09, 0.36, -0.15); // rádio no peito
  part(chest, new THREE.CylinderGeometry(0.003, 0.003, 0.12, 4), dark, 0.11, 0.46, -0.15);
  part(chest, new THREE.CylinderGeometry(0.1, 0.13, 0.08, 12), jacket, 0, 0.56, 0); // gola
  // mochila com equipamento
  const pack = part(chest, new THREE.BoxGeometry(0.32, 0.4, 0.15), mat(0x3a3428), 0, 0.3, 0.19);
  part(pack, new THREE.BoxGeometry(0.28, 0.12, 0.06), mat(0x2a251c), 0, -0.1, 0.09);
  part(pack, new THREE.CylinderGeometry(0.008, 0.008, 0.45, 4), dark, 0.12, 0.4, 0);
  part(pack, new THREE.SphereGeometry(0.018, 6, 4), mat(0x400000, { emissive: 0xff2020, emissiveIntensity: 1 }), 0.12, 0.63, 0);

  // cabeça
  const neck = new THREE.Group();
  neck.position.y = 0.6;
  chest.add(neck);
  part(neck, new THREE.CylinderGeometry(0.05, 0.055, 0.1, 10), skin, 0, 0.04, 0);
  const head = new THREE.Group();
  head.position.y = 0.17;
  neck.add(head);
  part(head, new THREE.SphereGeometry(0.115, 18, 14), skin).scale.set(0.92, 1.08, 1);
  for (const sx of [-1, 1]) {
    part(head, new THREE.SphereGeometry(0.013, 8, 6), dark, sx * 0.04, 0.015, -0.1);
    part(head, new THREE.SphereGeometry(0.022, 8, 6), skin, sx * 0.105, 0, 0).scale.set(0.5, 1, 0.8); // orelhas
  }
  part(head, new THREE.SphereGeometry(0.02, 8, 6), skin, 0, -0.015, -0.112).scale.set(0.8, 1, 1);
  // boné com lanterna de cabeça
  const cap = part(head, new THREE.SphereGeometry(0.122, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), jacket, 0, 0.03, 0);
  cap.scale.set(0.96, 0.9, 1.02);
  const brim = part(head, new THREE.CylinderGeometry(0.1, 0.1, 0.012, 16, 1, false, Math.PI / 2, Math.PI), jacket, 0, 0.035, -0.06);
  brim.rotation.x = -0.12;
  part(head, new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8), dark, 0, 0.08, -0.11).rotation.x = Math.PI / 2;

  // braços
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(sx * 0.25, 0.5, 0);
    chest.add(sh);
    part(sh, new THREE.SphereGeometry(0.07, 10, 8), jacket, 0, 0, 0);
    part(sh, new THREE.CapsuleGeometry(0.058, 0.22, 4, 8), jacket, 0, -0.15, 0);
    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    sh.add(elbow);
    part(elbow, new THREE.CapsuleGeometry(0.05, 0.2, 4, 8), jacket, 0, -0.13, 0);
    part(elbow, new THREE.SphereGeometry(0.045, 10, 8), skin, 0, -0.29, 0).scale.set(0.9, 1.1, 0.7);
    arms.push({ sh, elbow, sx });
  }
  // lanterna na mão direita
  const torch = new THREE.Group();
  torch.position.set(0, -0.3, -0.03);
  arms[1].elbow.add(torch);
  part(torch, new THREE.CylinderGeometry(0.022, 0.022, 0.16, 10), dark, 0, 0, 0).rotation.x = Math.PI / 2;
  part(torch, new THREE.CylinderGeometry(0.032, 0.024, 0.05, 12), metal, 0, 0, -0.1).rotation.x = Math.PI / 2;
  const lensMat = mat(0x333333, { emissive: 0xfff0c0, emissiveIntensity: 0 });
  part(torch, new THREE.CircleGeometry(0.028, 12), lensMat, 0, 0, -0.126).rotation.y = Math.PI;
  const lamp = new THREE.SpotLight(0xfff1d6, 0, 14, 0.42, 0.45, 1.3);
  lamp.position.set(0, 0, -0.13);
  const tgt = new THREE.Object3D();
  tgt.position.set(0, 0, -3);
  torch.add(lamp, tgt);
  lamp.target = tgt;

  const label = name ? nameSprite(name) : null;
  if (label) root.add(label);

  let phase = 0;
  let amt = 0;
  let dead = false;
  const tmp = new THREE.Vector3();

  return {
    group: root,
    lamp,
    setFlash(on, intensity = 22) {
      lamp.intensity = on ? intensity : 0;
      lensMat.emissiveIntensity = on ? 2 : 0;
    },
    setDead(d) {
      if (d === dead) return;
      dead = d;
      if (label) label.visible = !d;
      if (d) {
        // caído de costas, braços abertos
        root.rotation.x = 0;
        hips.position.y = 0.12;
        hips.rotation.x = -Math.PI / 2;
        chest.position.set(0, 0.14, 0.02);
        chest.rotation.x = -Math.PI / 2;
        neck.rotation.x = 0.4;
        head.rotation.y = 0.7;
        for (const l of legs) {
          l.thigh.rotation.set(0, 0, l.sx * 0.25);
          l.knee.rotation.x = -0.2;
        }
        for (const a of arms) {
          a.sh.rotation.set(0, 0, a.sx * 1.3);
          a.elbow.rotation.x = 0.3;
        }
        lamp.intensity = 0;
        lensMat.emissiveIntensity = 0;
      } else {
        hips.position.y = 0.94;
        hips.rotation.set(0, 0, 0);
        chest.position.set(0, 0.98, 0);
        chest.rotation.set(0, 0, 0);
      }
    },
    // speed em m/s, pitch da câmera (rad, positivo = olhando para cima)
    animate(dt, speed, pitch, flashOn, nowS) {
      if (dead) return;
      const target = Math.min(1, speed / 2.2);
      amt += (target - amt) * Math.min(1, dt * 8);
      phase += dt * speed * (Math.PI * 2 / 1.35);
      const s = Math.sin(phase);
      const c = Math.cos(phase);
      for (const l of legs) {
        const ph = l.sx > 0 ? s : -s;
        l.thigh.rotation.x = ph * 0.55 * amt;
        l.knee.rotation.x = -Math.max(0, (l.sx > 0 ? -c : c)) * 0.9 * amt;
      }
      hips.position.y = 0.94 + Math.abs(c) * 0.035 * amt;
      chest.position.y = hips.position.y + 0.04;
      chest.rotation.y = s * 0.08 * amt;
      chest.rotation.x = -0.06 * amt;
      chest.scale.y = 1 + Math.sin(nowS * 1.6) * 0.008;
      // braço esquerdo balança; o direito mira a lanterna junto com o olhar
      const L = arms[0];
      L.sh.rotation.x = s * 0.45 * amt;
      L.sh.rotation.z = -0.08;
      L.elbow.rotation.x = 0.25 + Math.max(0, s) * 0.3 * amt;
      const R = arms[1];
      if (flashOn) {
        R.sh.rotation.x = 1.22 + pitch * 0.95;
        R.sh.rotation.z = 0.12;
        R.elbow.rotation.x = 0.35;
        torch.rotation.x = -Math.PI / 2;
      } else {
        R.sh.rotation.x = -s * 0.4 * amt;
        R.sh.rotation.z = 0.08;
        R.elbow.rotation.x = 0.35;
        torch.rotation.x = -1.2;
      }
      neck.rotation.x = pitch * 0.6;
      head.rotation.x = pitch * 0.3;
      tmp.set(0, 0, 0);
    },
  };
}
