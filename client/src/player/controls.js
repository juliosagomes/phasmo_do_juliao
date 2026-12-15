import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { moveWithCollision, EYE_H } from '../world/rooms.js';
import { BAL } from '../config.js';

// Primeira pessoa: WASD + mouse (pointer lock), Shift para correr um pouco.
export function createControls(camera, dom) {
  const plc = new PointerLockControls(camera, dom);
  const keys = new Set();
  let stamina = BAL.staminaSecs;
  let bob = 0;

  const onKey = (e, down) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    const k = e.code;
    if (down) keys.add(k);
    else keys.delete(k);
  };
  window.addEventListener('keydown', (e) => onKey(e, true));
  window.addEventListener('keyup', (e) => onKey(e, false));
  window.addEventListener('blur', () => keys.clear());

  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();

  function update(dt, colliders, { frozen = false, noclip = false } = {}) {
    if (frozen || !plc.isLocked) return { moving: false };
    camera.getWorldDirection(fwd);
    if (!noclip) fwd.y = 0;
    fwd.normalize();
    right.crossVectors(fwd, camera.up).normalize();

    let ix = 0;
    let iz = 0;
    if (keys.has('KeyW')) iz += 1;
    if (keys.has('KeyS')) iz -= 1;
    if (keys.has('KeyD')) ix += 1;
    if (keys.has('KeyA')) ix -= 1;
    const moving = ix !== 0 || iz !== 0;

    const wantSprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const sprint = wantSprint && moving && stamina > 0;
    stamina = sprint ? Math.max(0, stamina - dt) : Math.min(BAL.staminaSecs, stamina + dt * 0.5);
    const speed = noclip ? 4 : sprint ? BAL.sprintSpeed : BAL.walkSpeed;

    const move = new THREE.Vector3()
      .addScaledVector(fwd, iz)
      .addScaledVector(right, ix);
    if (move.lengthSq() > 0) move.normalize().multiplyScalar(speed * dt);

    if (noclip) {
      camera.position.add(move);
      if (keys.has('Space')) camera.position.y += speed * dt;
      if (keys.has('KeyC')) camera.position.y -= speed * dt;
      camera.position.y = Math.max(0.3, Math.min(6, camera.position.y));
      return { moving };
    }

    const [nx, nz] = moveWithCollision(camera.position.x, camera.position.z, move.x, move.z, colliders);
    camera.position.x = nx;
    camera.position.z = nz;
    bob += moving ? dt * (sprint ? 11 : 7.5) : 0;
    camera.position.y = EYE_H + (moving ? Math.sin(bob) * 0.035 : 0);
    return { moving, sprint };
  }

  return {
    plc,
    keys,
    update,
    lock: () => plc.lock(),
    unlock: () => plc.unlock(),
    get isLocked() {
      return plc.isLocked;
    },
    get stamina() {
      return stamina / BAL.staminaSecs;
    },
  };
}
