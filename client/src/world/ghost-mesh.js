import * as THREE from 'three';

// Silhueta escura e alongada, com dois pontos de luz no lugar dos olhos.
export function createGhostMesh(scene) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x000000, roughness: 1, transparent: true, opacity: 0.92, emissive: 0x050208,
  });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 1.15, 6, 12), mat);
  body.position.y = 1.0;
  body.scale.set(1, 1, 0.7);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), mat);
  head.position.set(0, 1.92, 0.02);
  head.scale.set(0.9, 1.15, 0.9);
  // braços longos caídos
  const armGeo = new THREE.CapsuleGeometry(0.06, 0.85, 4, 6);
  const armL = new THREE.Mesh(armGeo, mat);
  armL.position.set(-0.33, 1.05, 0.05);
  armL.rotation.z = 0.12;
  const armR = armL.clone();
  armR.position.x = 0.33;
  armR.rotation.z = -0.12;
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xd8e6ff });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), eyeMat);
  eyeL.position.set(-0.07, 1.95, 0.17);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.07;
  g.add(body, head, armL, armR, eyeL, eyeR);
  const glow = new THREE.PointLight(0x8090ff, 0.6, 2.5, 2);
  glow.position.set(0, 1.9, 0.4);
  g.add(glow);
  g.visible = false;
  scene.add(g);

  const state = { x: 0, z: 0, tx: 0, tz: 0, visible: false, blink: 0 };

  return {
    group: g,
    setTarget(x, z, visible) {
      if (!state.visible && visible) {
        state.x = x;
        state.z = z;
      }
      state.tx = x;
      state.tz = z;
      state.visible = visible;
    },
    update(dt, camPos) {
      if (!state.visible) {
        g.visible = false;
        return;
      }
      const k = Math.min(1, dt * 10);
      const dx = state.tx - state.x;
      const dz = state.tz - state.z;
      state.x += dx * k;
      state.z += dz * k;
      g.position.set(state.x, Math.sin(performance.now() / 300) * 0.03, state.z);
      if (camPos) g.rotation.y = Math.atan2(camPos.x - state.x, camPos.z - state.z);
      // pisca durante a caçada: some e aparece
      state.blink -= dt;
      if (state.blink <= 0) {
        g.visible = Math.random() < 0.72;
        state.blink = g.visible ? 0.15 + Math.random() * 0.5 : 0.05 + Math.random() * 0.2;
      }
    },
  };
}
