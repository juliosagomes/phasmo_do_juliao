// Pós-processamento: brilho suave nas lâmpadas, granulação de filme, vinheta e uma distorção
// que cresce com a sanidade baixa e durante a caçada.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const HorrorShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    grain: { value: 0.06 },
    fear: { value: 0 }, // 0..1
    flash: { value: 0 },
    resolution: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float time, grain, fear, flash;
    uniform vec2 resolution;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 uv = vUv;
      vec2 c = uv - 0.5;
      // ondulação leve com medo alto
      uv += vec2(sin(uv.y * 30.0 + time * 3.0), cos(uv.x * 24.0 + time * 2.0)) * 0.0012 * fear;
      // aberração cromática nas bordas
      float ca = (0.0015 + 0.006 * fear) * dot(c, c) * 4.0;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + c * ca).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - c * ca).b;
      // dessatura com o medo
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(l), 0.35 * fear);
      // granulação
      float n = hash(uv * resolution + fract(time * 13.1) * 100.0) - 0.5;
      col += n * grain * (1.0 + fear);
      // vinheta
      float v = smoothstep(0.9, 0.25, length(c * vec2(1.1, 1.0)));
      col *= mix(0.55, 1.0, v);
      col += flash * 0.04;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};

export function createPost(renderer, scene, camera) {
  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.45, 0.55, 0.9);
  composer.addPass(bloom);
  const horror = new ShaderPass(HorrorShader);
  composer.addPass(horror);
  composer.addPass(new OutputPass());

  const setSize = (w, h) => {
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    bloom.setSize(w / 2, h / 2);
    horror.uniforms.resolution.value.set(w, h);
  };
  setSize(size.x, size.y);

  return {
    composer,
    setSize,
    render(nowS, { fear = 0, flash = 0 } = {}) {
      horror.uniforms.time.value = nowS;
      horror.uniforms.fear.value = fear;
      horror.uniforms.flash.value = flash;
      composer.render();
    },
  };
}
