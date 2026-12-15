import { createAvatar, PLAYER_COLORS } from './avatar.js';

// Avatares dos outros jogadores: interpolam posição e olhar, andam, mexem a lanterna e,
// quando morrem, ficam caídos onde foram pegos.
export function createRemotePlayers(scene, { colorOf, onStep } = {}) {
  const avatars = new Map();

  function ensure(p) {
    if (avatars.has(p.id)) return avatars.get(p.id);
    const idx = colorOf ? colorOf(p.id) : avatars.size;
    const av = createAvatar({ color: PLAYER_COLORS[idx % PLAYER_COLORS.length], skinIdx: idx, name: p.name });
    scene.add(av.group);
    const a = {
      av, x: 0, z: 0, yaw: 0, pitch: 0, tx: 0, tz: 0, tyaw: 0, tpitch: 0, init: false,
      flickerUntil: 0, speed: 0, stepAcc: 0, flash: false, alive: true, hidden: false,
    };
    avatars.set(p.id, a);
    return a;
  }

  return {
    sync(players, myId) {
      const seen = new Set();
      for (const p of players) {
        if (p.id === myId) continue;
        seen.add(p.id);
        const a = ensure(p);
        a.tx = p.pos[0];
        a.tz = p.pos[2];
        a.tyaw = p.yaw;
        a.tpitch = p.pitch || 0;
        a.flash = p.flash;
        a.hidden = !!p.hidden;
        if (a.alive && !p.alive) {
          // morto: cai onde estava
          a.x = a.tx;
          a.z = a.tz;
        }
        a.alive = p.alive;
        a.av.setDead(!p.alive);
        a.av.group.visible = !a.hidden;
        if (!a.init) {
          a.x = a.tx;
          a.z = a.tz;
          a.yaw = a.tyaw;
          a.init = true;
        }
      }
      for (const [id, a] of avatars) {
        if (!seen.has(id)) {
          scene.remove(a.av.group);
          avatars.delete(id);
        }
      }
    },
    flicker(id, secs) {
      const a = avatars.get(id);
      if (a) a.flickerUntil = performance.now() / 1000 + secs;
    },
    positions() {
      return [...avatars.entries()].map(([id, a]) => ({ id, x: a.x, z: a.z, yaw: a.yaw, alive: a.alive }));
    },
    update(dt, nowS) {
      const k = Math.min(1, dt * 12);
      for (const a of avatars.values()) {
        if (!a.alive) continue;
        const nx = a.x + (a.tx - a.x) * k;
        const nz = a.z + (a.tz - a.z) * k;
        const moved = Math.hypot(nx - a.x, nz - a.z);
        a.speed += (moved / Math.max(dt, 1e-3) - a.speed) * Math.min(1, dt * 10);
        a.x = nx;
        a.z = nz;
        let dy = a.tyaw - a.yaw;
        while (dy > Math.PI) dy -= 2 * Math.PI;
        while (dy < -Math.PI) dy += 2 * Math.PI;
        a.yaw += dy * k;
        a.pitch += (a.tpitch - a.pitch) * k;
        a.av.group.position.set(a.x, 0, a.z);
        a.av.group.rotation.y = a.yaw;
        a.av.animate(dt, a.speed, a.pitch, a.flash, nowS);
        let on = a.flash;
        let intensity = 22;
        if (on && nowS < a.flickerUntil) intensity *= Math.random() < 0.4 ? 0.02 : 0.5;
        a.av.setFlash(on, intensity);
        // passos
        a.stepAcc += moved;
        if (a.stepAcc > 0.7 && a.speed > 0.5) {
          a.stepAcc = 0;
          onStep?.(a.x, a.z, a.speed);
        }
      }
    },
  };
}
