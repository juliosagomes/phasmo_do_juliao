import * as THREE from 'three';

// Lanterna presa à câmera. F liga e desliga. flicker() faz falhar por um tempo.
export function createFlashlight(camera, scene) {
  const light = new THREE.SpotLight(0xfff1d6, 0, 16, 0.42, 0.45, 1.3);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.camera.near = 0.1;
  light.shadow.camera.far = 16;
  light.shadow.bias = -0.002;
  light.position.set(0.17, -0.18, -0.52); // na ponta da lanterna da mão, para não estourar a própria mão
  const target = new THREE.Object3D();
  target.position.set(0.05, -0.1, -3);
  camera.add(light);
  camera.add(target);
  light.target = target;
  scene.add(camera);

  const BASE = 28;
  let on = false;
  let flickerUntil = 0;
  let dead = false; // apagada à força durante a caçada

  return {
    get on() {
      return on;
    },
    toggle() {
      on = !on;
      return on;
    },
    set(v) {
      on = v;
    },
    flicker(secs) {
      flickerUntil = Math.max(flickerUntil, performance.now() / 1000 + secs);
    },
    setDead(v) {
      dead = v;
    },
    update(nowS) {
      let i = on ? BASE : 0;
      if (on && (nowS < flickerUntil || dead)) {
        i *= Math.random() < (dead ? 0.6 : 0.4) ? 0.02 : 0.3 + Math.random() * 0.7;
      }
      light.intensity = i;
    },
  };
}
