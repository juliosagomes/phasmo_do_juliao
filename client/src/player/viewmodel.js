import * as THREE from 'three';

// Mão com a lanterna, no canto da tela. Balança ao andar e abaixa quando a lanterna está desligada.
export function createViewmodel(camera, color = 0x3a6ea5) {
  const g = new THREE.Group();
  const sleeve = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc8a080, roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.45 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8 });
  const lens = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xfff0c0, emissiveIntensity: 0 });
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    o.castShadow = false;
    o.receiveShadow = false;
    g.add(o);
    return o;
  };
  // antebraço vindo de baixo, mão fechada, lanterna apontando para a frente
  add(new THREE.CylinderGeometry(0.045, 0.055, 0.32, 10), sleeve, 0.03, -0.09, 0.16, -1.15, 0, 0.1);
  add(new THREE.CylinderGeometry(0.056, 0.056, 0.05, 10), sleeve, 0.015, -0.02, 0.02, -1.15, 0, 0.1);
  add(new THREE.SphereGeometry(0.05, 12, 10), skin, 0, 0, -0.04).scale.set(1, 0.85, 1.2);
  for (let i = 0; i < 3; i++) add(new THREE.CapsuleGeometry(0.013, 0.035, 3, 6), skin, -0.03 + i * 0.022, 0.022, -0.06, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 12), dark, 0, 0.005, -0.1, Math.PI / 2, 0, 0);
  add(new THREE.CylinderGeometry(0.034, 0.024, 0.06, 14), metal, 0, 0.005, -0.22, Math.PI / 2, 0, 0);
  add(new THREE.CircleGeometry(0.03, 14), lens, 0, 0.005, -0.252);
  add(new THREE.BoxGeometry(0.012, 0.01, 0.03), metal, 0, 0.03, -0.08);

  const BASE = new THREE.Vector3(0.17, -0.19, -0.26);
  g.position.copy(BASE);
  g.scale.setScalar(0.85);
  camera.add(g);

  let bob = 0;
  let lower = 0;
  return {
    group: g,
    // retorna a posição da lente no espaço da câmera (para a luz sair dali)
    update(dt, { moving, sprint, on, visible }) {
      g.visible = visible;
      bob += moving ? dt * (sprint ? 11 : 7.5) : 0;
      lower += ((on ? 0 : 1) - lower) * Math.min(1, dt * 6);
      const amp = moving ? (sprint ? 0.018 : 0.01) : 0;
      g.position.set(
        BASE.x + Math.cos(bob * 0.5) * amp,
        BASE.y - lower * 0.08 + Math.abs(Math.sin(bob)) * amp * 0.8 + Math.sin(performance.now() / 900) * 0.002,
        BASE.z
      );
      g.rotation.x = -lower * 0.5;
      lens.emissiveIntensity = on ? 0.9 : 0;
    },
  };
}
