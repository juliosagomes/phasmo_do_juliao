import * as THREE from 'three';

const COLORS = [0x3a6ea5, 0xa5523a, 0x4f8a3a, 0x8a3a8a];

function nameSprite(name) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, 10, 256, 44);
  ctx.fillStyle = '#e8e0d0';
  ctx.fillText(name.slice(0, 14), 128, 43);
  const tex = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  s.scale.set(0.9, 0.22, 1);
  s.position.y = 2.05;
  return s;
}

// Avatares dos outros jogadores, com interpolação de posição e lanterna própria.
export function createRemotePlayers(scene) {
  const avatars = new Map();
  let colorIdx = 0;

  function ensure(id, name) {
    if (avatars.has(id)) return avatars.get(id);
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: COLORS[colorIdx++ % COLORS.length], roughness: 0.8 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 1.0, 4, 10), mat);
    body.position.y = 0.85;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc8a888 }));
    head.position.y = 1.6;
    const lamp = new THREE.SpotLight(0xfff1d6, 0, 14, 0.42, 0.45, 1.3);
    lamp.position.set(0.2, 1.4, -0.2);
    const tgt = new THREE.Object3D();
    tgt.position.set(0.2, 1.2, -3);
    lamp.target = tgt;
    g.add(body, head, lamp, tgt, nameSprite(name));
    scene.add(g);
    const a = { g, lamp, x: 0, z: 0, yaw: 0, tx: 0, tz: 0, tyaw: 0, init: false, flickerUntil: 0 };
    avatars.set(id, a);
    return a;
  }

  return {
    sync(players, myId) {
      const seen = new Set();
      for (const p of players) {
        if (p.id === myId) continue;
        seen.add(p.id);
        const a = ensure(p.id, p.name);
        a.tx = p.pos[0];
        a.tz = p.pos[2];
        a.tyaw = p.yaw;
        a.flash = p.flash;
        a.g.visible = p.alive && !p.hidden;
        if (!a.init) {
          a.x = a.tx;
          a.z = a.tz;
          a.yaw = a.tyaw;
          a.init = true;
        }
      }
      for (const [id, a] of avatars) {
        if (!seen.has(id)) {
          scene.remove(a.g);
          avatars.delete(id);
        }
      }
    },
    flicker(id, secs) {
      const a = avatars.get(id);
      if (a) a.flickerUntil = performance.now() / 1000 + secs;
    },
    update(dt, nowS) {
      const k = Math.min(1, dt * 12);
      for (const a of avatars.values()) {
        a.x += (a.tx - a.x) * k;
        a.z += (a.tz - a.z) * k;
        let dy = a.tyaw - a.yaw;
        while (dy > Math.PI) dy -= 2 * Math.PI;
        while (dy < -Math.PI) dy += 2 * Math.PI;
        a.yaw += dy * k;
        a.g.position.set(a.x, 0, a.z);
        a.g.rotation.y = a.yaw;
        let i = a.flash ? 22 : 0;
        if (i && nowS < a.flickerUntil) i *= Math.random() < 0.4 ? 0.02 : 0.5;
        a.lamp.intensity = i;
      }
    },
  };
}
