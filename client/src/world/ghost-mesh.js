import * as THREE from 'three';
import { glowTexture } from './textures.js';

// Material escuro com contorno frio (fresnel): a silhueta aparece mesmo no breu.
function ghostMaterial(color, rim, opacity = 0.9) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity, emissive: 0x020205 });
  m.userData.rim = { value: new THREE.Color(rim) };
  m.userData.rimPower = { value: 2.2 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.rimColor = m.userData.rim;
    sh.uniforms.rimPower = m.userData.rimPower;
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform vec3 rimColor;\nuniform float rimPower;\nvoid main() {')
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        float rimF = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), rimPower);
        gl_FragColor.rgb += rimColor * rimF;`
      );
  };
  return m;
}

// Silhueta do fantasma. look = { genero, idade } da ficha (criança fica menor, mulher de cabelo comprido).
export function createGhostMesh(scene, look = {}) {
  const child = Number(look.idade) > 0 && Number(look.idade) < 14;
  const old = Number(look.idade) >= 65;
  const fem = look.genero === 'feminino';
  const S = child ? 0.68 : 1;

  const g = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(S);
  g.add(body);

  const robeMat = ghostMaterial(0x07070a, 0x5a6a8a, 0.9);
  const skinMat = ghostMaterial(0x3e4349, 0x6c7890, 0.95);
  const hairMat = ghostMaterial(0x050505, 0x2a3040, 0.97);
  hairMat.side = THREE.DoubleSide;
  // transparentes (opacidade 1) para serem desenhados depois do rosto, que também é transparente
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 1 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x9fb8ff, transparent: true, opacity: 1 });

  // manto em torno do corpo (perfil girado), com a barra que ondula
  const prof = [
    [0.02, 0.0], [0.44, 0.02], [0.4, 0.35], [0.31, 0.75], [0.25, 1.05], [0.23, 1.3],
    [0.27, 1.44], [0.2, 1.52], [0.07, 1.56], [0.0, 1.57],
  ].map(([r, y]) => new THREE.Vector2(r * (fem ? 0.92 : 1), y));
  const robeGeo = new THREE.LatheGeometry(prof, 28);
  const robe = new THREE.Mesh(robeGeo, robeMat);
  if (old) robe.rotation.x = 0.12; // corcunda
  body.add(robe);
  const robeBase = Float32Array.from(robeGeo.attributes.position.array);

  // cabeça pálida, olhos fundos, boca aberta
  const head = new THREE.Group();
  head.position.set(0, 1.72, old ? 0.08 : 0.02);
  body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), skinMat);
  skull.scale.set(0.84, 1.2, 0.95);
  head.add(skull);
  // órbitas grandes e escuras, caídas para fora; só um ponto de luz lá no fundo
  for (const sx of [-1, 1]) {
    const sock = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), darkMat);
    sock.position.set(sx * 0.047, 0.022, 0.128);
    sock.scale.set(sx < 0 ? 1.05 : 0.9, sx < 0 ? 1.15 : 1.0, 0.45); // um olho mais caído que o outro
    sock.rotation.z = sx * 0.08;
    head.add(sock);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 5), eyeMat);
    eye.position.set(sx * 0.047, 0.012, 0.146);
    head.add(eye);
  }
  // boca entreaberta e torta, como um maxilar frouxo
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), darkMat);
  mouth.position.set(0.012, -0.095, 0.126);
  mouth.scale.set(1.2, 0.95, 0.42);
  mouth.rotation.z = 0.28;
  head.add(mouth);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.16, 10), skinMat);
  neck.position.set(0, 1.6, 0.02);
  body.add(neck);

  // cabelo
  if (fem || child) {
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
    back.position.y = 0.02;
    back.scale.set(0.95, 1.15, 1);
    head.add(back);
    const strands = fem ? 14 : 8;
    for (let i = 0; i < strands; i++) {
      const a = (i / strands) * Math.PI * 2;
      const len = fem ? 0.55 + Math.random() * 0.25 : 0.2;
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.07, len), hairMat);
      s.position.set(Math.sin(a) * 0.13, -len / 2 + 0.05, Math.cos(a) * 0.12);
      s.rotation.y = a;
      head.add(s);
    }
    if (fem) {
      // mechas caídas na frente do rosto
      for (const sx of [-1, 1]) {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.45), hairMat);
        f.position.set(sx * 0.07, -0.12, 0.15);
        f.rotation.set(-0.1, 0, sx * 0.08);
        head.add(f);
      }
    }
  } else {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.158, 16, 10, 0, Math.PI * 2, 0, Math.PI * (old ? 0.3 : 0.42)), hairMat);
    cap.rotation.x = -0.25;
    head.add(cap);
  }

  // braços compridos, mãos de dedos finos
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(sx * 0.25, 1.42, 0.02);
    body.add(sh);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.42, 4, 8), robeMat);
    upper.position.y = -0.25;
    sh.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.5;
    sh.add(elbow);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.42, 4, 8), skinMat);
    fore.position.y = -0.24;
    elbow.add(fore);
    for (let f = 0; f < 4; f++) {
      const fg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.15, 4), skinMat);
      fg.position.set((f - 1.5) * 0.016, -0.53, 0.01);
      fg.rotation.x = 0.15;
      elbow.add(fg);
    }
    arms.push({ sh, elbow, sx });
  }

  // luz fria atrás e abaixo: ilumina o chão e o contorno, deixa o rosto na sombra
  const glow = new THREE.PointLight(0x8090ff, 0.6, 2.8, 2);
  glow.position.set(0, 0.6, -0.45);
  g.add(glow);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(140,160,255,0.5)', 'rgba(60,80,200,0)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35 }));
  halo.scale.set(1.4, 2.4, 1);
  halo.position.y = 1.0;
  body.add(halo);
  g.visible = false;
  scene.add(g);

  const state = { x: 0, z: 0, tx: 0, tz: 0, visible: false, hunting: false, blink: 0, twitch: 0, speed: 0 };
  const mats = [robeMat, skinMat, hairMat];

  return {
    group: g,
    get pos() {
      return { x: state.x, z: state.z };
    },
    get speed() {
      return state.speed;
    },
    setTarget(x, z, visible, hunting = visible) {
      if (!state.visible && visible) {
        state.x = x;
        state.z = z;
      }
      state.tx = x;
      state.tz = z;
      state.visible = visible;
      state.hunting = hunting;
    },
    update(dt, camPos, nowS) {
      if (!state.visible) {
        g.visible = false;
        state.speed = 0;
        return;
      }
      const k = Math.min(1, dt * 10);
      const dx = state.tx - state.x;
      const dz = state.tz - state.z;
      state.speed = Math.hypot(dx * k, dz * k) / Math.max(dt, 1e-3);
      state.x += dx * k;
      state.z += dz * k;
      g.position.set(state.x, 0.04 + Math.sin(nowS * 2) * 0.03, state.z);
      if (camPos) g.rotation.y = Math.atan2(camPos.x - state.x, camPos.z - state.z);

      // barra do manto ondulando
      const p = robeGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = robeBase[i * 3 + 1];
        if (y > 0.8) continue;
        const bx = robeBase[i * 3];
        const bz = robeBase[i * 3 + 2];
        const a = Math.atan2(bz, bx);
        const w = (0.8 - y) / 0.8;
        const s = 1 + Math.sin(nowS * 3 + a * 5) * 0.12 * w + Math.sin(nowS * 5.3 + a * 9) * 0.05 * w;
        p.setXYZ(i, bx * s, y + Math.sin(nowS * 4 + a * 7) * 0.03 * w, bz * s);
      }
      p.needsUpdate = true;

      // braços: soltos e balançando; na caçada, esticados para a frente
      const reach = state.hunting ? 1 : 0;
      for (const a of arms) {
        const sway = Math.sin(nowS * 1.7 + a.sx) * 0.06;
        a.sh.rotation.x = -reach * (1.2 + Math.sin(nowS * 9 + a.sx) * 0.08) + sway;
        a.sh.rotation.z = a.sx * (0.06 + reach * 0.05);
        a.elbow.rotation.x = -reach * 0.25;
      }

      // cabeça: na caçada dá trancos
      state.twitch -= dt;
      if (state.twitch <= 0) {
        state.twitch = state.hunting ? 0.08 + Math.random() * 0.4 : 0.8 + Math.random() * 2;
        head.rotation.set((Math.random() - 0.5) * (state.hunting ? 0.6 : 0.15), (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * (state.hunting ? 0.9 : 0.3));
      }

      // olhos: brilho frio; na caçada, vermelhos
      eyeMat.color.setHex(state.hunting ? 0xff3a20 : 0x9fb8ff);
      // na caçada pisca (some e aparece); aparição: fica, mas respira na opacidade
      if (state.hunting) {
        state.blink -= dt;
        if (state.blink <= 0) {
          g.visible = Math.random() < 0.72;
          state.blink = g.visible ? 0.15 + Math.random() * 0.5 : 0.05 + Math.random() * 0.2;
        }
        for (const m of mats) m.opacity = 0.92;
      } else {
        g.visible = true;
        const o = 0.55 + Math.sin(nowS * 6) * 0.1 + (Math.random() < 0.05 ? -0.3 : 0);
        for (const m of mats) m.opacity = o;
      }
    },
  };
}
