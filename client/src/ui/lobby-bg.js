// Fundo da tela inicial: a casa na chuva, com a câmera rodeando devagar e relâmpagos.
// De vez em quando, num clarão, alguém aparece na janela da sala.
// Também serve para carregar as texturas antes da partida. Usa um canvas próprio, que é
// descartado (com o contexto WebGL) quando o jogo começa.
import * as THREE from 'three';
import { buildHouse } from '../world/house.js';
import { createGhostMesh } from '../world/ghost-mesh.js';
import { setAnisotropy } from '../world/textures.js';
import { createPost } from '../render/post.js';

export function createLobbyBackdrop() {
  const canvas = document.createElement('canvas');
  canvas.id = 'lobby-bg';
  document.body.prepend(canvas);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch (err) {
    console.warn('[lobby] sem WebGL:', err?.message);
    canvas.remove();
    return { dispose() {} };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  setAnisotropy(renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070d);
  scene.fog = new THREE.FogExp2(0x070a12, 0.02);
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 220);
  const house = buildHouse(scene);
  for (const r of ['quarto', 'sala', 'cozinha']) house.setLight(r, true);
  const ghost = createGhostMesh(scene, {});
  const post = createPost(renderer, scene, camera);

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    post.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  const clock = new THREE.Clock();
  let nextFlash = 4 + Math.random() * 4;
  let ghostUntil = 0;
  let running = true;
  let t = 0;
  const loop = () => {
    if (!running) return;
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, clock.getDelta());
    t += dt;
    const now = performance.now() / 1000;
    // do canto da frente (varanda, van e o lado da sala), balançando devagar
    camera.position.set(31 + Math.sin(t * 0.05) * 2.5, 2.0 + Math.sin(t * 0.07) * 0.4, 8 + Math.cos(t * 0.04) * 1.5);
    camera.lookAt(17 + Math.sin(t * 0.03) * 1.5, 2.0, -0.5);
    if (t > nextFlash) {
      nextFlash = t + 7 + Math.random() * 12;
      house.ext.lightning(0.7 + Math.random() * 0.3);
      if (Math.random() < 0.5) ghostUntil = t + 1.6;
    }
    ghost.setTarget(19.25, 4.6, t < ghostUntil, false);
    ghost.update(dt, camera.position, now);
    house.ext.setCamera(camera.position);
    house.update(dt, now, { ghostRoom: t < ghostUntil ? 'sala' : null, hunting: false });
    post.render(now, { fear: 0.15, flash: house.ext.flash });
  };
  loop();

  return {
    dispose() {
      running = false;
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
