// Texturas: as fotográficas (CC0, Poly Haven) ficam em public/textures; as estampas de papel de
// parede, tapetes e quadros são desenhadas aqui num <canvas>, em cima das fotográficas.
import * as THREE from 'three';

const BASE = (import.meta.env?.BASE_URL || '/').replace(/\/?$/, '/');
const loader = new THREE.TextureLoader();
const cache = {};
const images = {};
let aniso = 4;

export function setAnisotropy(n) {
  aniso = Math.max(1, Math.min(8, n));
}

function url(name, kind) {
  return `${BASE}textures/${name}_${kind}.jpg`;
}

// Textura fotográfica. kind: d (cor) ou n (normal).
export function texture(name, kind = 'd') {
  const key = `${name}_${kind}`;
  if (cache[key]) return cache[key];
  const t = loader.load(url(name, kind));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  if (kind === 'd') t.colorSpace = THREE.SRGBColorSpace;
  cache[key] = t;
  return t;
}

function image(name, kind = 'd') {
  const key = `${name}_${kind}`;
  if (!images[key]) {
    images[key] = new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = url(name, kind);
    });
  }
  return images[key];
}

// Gerador pseudoaleatório com semente, para os desenhos saírem iguais em todo mundo.
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function canvasTex(size, draw, { repeat = true, grime = null, grimeAlpha = 0.55 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (grime) {
    image(grime).then((im) => {
      if (!im) return;
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = grimeAlpha;
      ctx.drawImage(im, 0, 0, size, size);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      t.needsUpdate = true;
    });
  }
  return t;
}

// ---------- papel de parede ----------
function flower(ctx, x, y, r, petals, color, center) {
  ctx.fillStyle = color;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.8, r * 0.45, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = center;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

function damaskMotif(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 0.5, x + s * 0.5, y + s * 0.3, x, y + s);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.3, x - s * 0.7, y - s * 0.5, x, y - s);
  ctx.fill();
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + sx * s * 0.75, y + s * 0.1, s * 0.32, s * 0.16, sx * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y - s * 1.25, s * 0.14, 0, Math.PI * 2);
  ctx.fill();
}

export const WALLPAPERS = {
  damasco: { base: '#46503f', ink: '#5d6a52', line: '#6f7a5c' },
  floral: { base: '#7a5d55', ink: '#93746a', line: '#a0857a' },
  listras: { base: '#5a3632', ink: '#6c4640', line: '#9a7a4a' },
  infantil: { base: '#6f7f8c', ink: '#8696a2', line: '#b0a070' },
  ocre: { base: '#7c6a48', ink: '#8e7b58', line: '#a28c5c' },
};

export function wallpaperTexture(kind) {
  const p = WALLPAPERS[kind] || WALLPAPERS.ocre;
  return canvasTex(512, (ctx, S) => {
    ctx.fillStyle = p.base;
    ctx.fillRect(0, 0, S, S);
    if (kind === 'damasco') {
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
          const x = (col + (row % 2) * 0.5) * (S / 2.5) + 40;
          damaskMotif(ctx, x % S, row * (S / 2) + 70, 42, p.ink);
        }
      }
      for (let x = 0; x < S; x += S / 4) {
        ctx.fillStyle = p.line;
        ctx.fillRect(x, 0, 3, S);
      }
    } else if (kind === 'floral') {
      const r = rng(7);
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          const x = i * 128 + (j % 2) * 64 + 32;
          const y = j * 128 + 40 + r() * 20;
          ctx.strokeStyle = p.line;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + 18, y + 40, x - 6, y + 80);
          ctx.stroke();
          flower(ctx, x, y, 11, 5, p.ink, p.line);
        }
      }
    } else if (kind === 'listras') {
      for (let x = 0; x < S; x += 128) {
        ctx.fillStyle = p.ink;
        ctx.fillRect(x, 0, 64, S);
        ctx.fillStyle = p.line;
        ctx.fillRect(x + 70, 0, 4, S);
        ctx.fillRect(x + 118, 0, 4, S);
      }
    } else if (kind === 'infantil') {
      for (let x = 0; x < S; x += 64) {
        ctx.fillStyle = p.ink;
        ctx.fillRect(x, 0, 28, S);
      }
      ctx.fillStyle = p.line;
      const r = rng(3);
      for (let i = 0; i < 14; i++) {
        const x = r() * S;
        const y = r() * S;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          const rr = k % 2 ? 6 : 14;
          ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        ctx.fill();
      }
    } else {
      for (let y = 0; y < S; y += 64) {
        for (let x = 0; x < S; x += 64) {
          ctx.fillStyle = p.ink;
          ctx.fillRect(x + ((y / 64) % 2) * 32 + 26, y + 26, 12, 12);
        }
      }
    }
  }, { grime: 'wall_paper', grimeAlpha: 0.9 });
}

// ---------- tapetes ----------
const RUG_TONES = [
  ['#5a1e1a', '#2a1a14', '#a07a48', '#3a4a5a'],
  ['#2a3a2a', '#1a1a14', '#8a7a48', '#5a2a20'],
  ['#3a4a6a', '#1a2030', '#b0a080', '#8a4a3a'],
  ['#4a2a3a', '#1e141a', '#a08a5a', '#2a4a4a'],
];

export function rugTexture(tone = 0, { runner = false } = {}) {
  const [bg, dark, gold, accent] = RUG_TONES[tone % RUG_TONES.length];
  return canvasTex(512, (ctx, S) => {
    const W = runner ? S : S;
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, W, S);
    ctx.fillStyle = bg;
    ctx.fillRect(28, 28, W - 56, S - 56);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 6;
    ctx.strokeRect(44, 44, W - 88, S - 88);
    ctx.lineWidth = 2;
    ctx.strokeRect(58, 58, W - 116, S - 116);
    // faixa de losangos na borda
    ctx.fillStyle = accent;
    for (let i = 70; i < S - 70; i += 28) {
      for (const [x, y] of [[i, 36], [i, S - 36], [36, i], [S - 36, i]]) {
        ctx.beginPath();
        ctx.moveTo(x, y - 7);
        ctx.lineTo(x + 7, y);
        ctx.lineTo(x, y + 7);
        ctx.lineTo(x - 7, y);
        ctx.fill();
      }
    }
    // medalhão
    const cx = S / 2;
    const cy = S / 2;
    for (let k = 4; k > 0; k--) {
      ctx.fillStyle = k % 2 ? gold : accent;
      ctx.beginPath();
      ctx.moveTo(cx, cy - k * 36);
      ctx.lineTo(cx + k * 26, cy);
      ctx.lineTo(cx, cy + k * 36);
      ctx.lineTo(cx - k * 26, cy);
      ctx.fill();
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(cx, cy - k * 36 + 10);
      ctx.lineTo(cx + k * 26 - 8, cy);
      ctx.lineTo(cx, cy + k * 36 - 10);
      ctx.lineTo(cx - k * 26 + 8, cy);
      ctx.fill();
    }
    for (const [x, y] of [[110, 110], [S - 110, 110], [110, S - 110], [S - 110, S - 110]]) flower(ctx, x, y, 14, 6, gold, accent);
  }, { repeat: false, grime: 'carpet', grimeAlpha: 0.7 });
}

// ---------- quadros ----------
export function paintingTexture(kind, seed) {
  const r = rng(seed * 7919 + 13);
  return canvasTex(256, (ctx, S) => {
    if (kind === 'portrait') {
      const g = ctx.createRadialGradient(S / 2, S * 0.4, 10, S / 2, S / 2, S * 0.75);
      g.addColorStop(0, '#5a4a36');
      g.addColorStop(1, '#151008');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
      // roupa
      ctx.fillStyle = r() < 0.5 ? '#1a1410' : '#2a2018';
      ctx.beginPath();
      ctx.ellipse(S / 2, S * 1.02, S * 0.42, S * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // cabelo atrás
      const hair = ['#140e0a', '#3a2a1a', '#6a6460'][Math.floor(r() * 3)];
      ctx.fillStyle = hair;
      const longHair = r() < 0.5;
      ctx.beginPath();
      ctx.ellipse(S / 2, S * 0.43, S * 0.2, longHair ? S * 0.3 : S * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      // rosto
      ctx.fillStyle = '#b8a084';
      ctx.beginPath();
      ctx.ellipse(S / 2, S * 0.45, S * 0.14, S * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.ellipse(S / 2, S * 0.31, S * 0.15, S * 0.07, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      // olhos: às vezes, só buracos escuros
      const hollow = r() < 0.35;
      ctx.fillStyle = hollow ? '#000' : '#2a1a10';
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(S / 2 + sx * S * 0.055, S * 0.43, S * (hollow ? 0.03 : 0.018), S * (hollow ? 0.035 : 0.012), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#5a3a2a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(S / 2 - 10, S * 0.54);
      ctx.lineTo(S / 2 + 10, S * 0.54);
      ctx.stroke();
    } else {
      // paisagem: céu, morros, uma casa ao longe
      const g = ctx.createLinearGradient(0, 0, 0, S);
      g.addColorStop(0, '#3a4a5a');
      g.addColorStop(0.55, '#8a7a5a');
      g.addColorStop(1, '#2a3020');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = ['#3a4a30', '#2a3424', '#1a2018'][k];
        ctx.beginPath();
        ctx.moveTo(0, S);
        for (let x = 0; x <= S; x += 16) ctx.lineTo(x, S * (0.55 + k * 0.12) + Math.sin(x * 0.02 + r() * 0.3 + k) * 18);
        ctx.lineTo(S, S);
        ctx.fill();
      }
      ctx.fillStyle = '#1a1410';
      ctx.fillRect(S * 0.62, S * 0.5, 26, 20);
      ctx.beginPath();
      ctx.moveTo(S * 0.62 - 4, S * 0.5);
      ctx.lineTo(S * 0.62 + 13, S * 0.44);
      ctx.lineTo(S * 0.62 + 30, S * 0.5);
      ctx.fill();
    }
    // verniz envelhecido
    ctx.fillStyle = 'rgba(80,60,20,0.25)';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = `rgba(0,0,0,${r() * 0.15})`;
      ctx.fillRect(r() * S, r() * S, 2, 2);
    }
  }, { repeat: false });
}

// Mostrador do relógio.
export function clockFaceTexture() {
  return canvasTex(128, (ctx, S) => {
    ctx.fillStyle = '#d8ccb0';
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1410';
    ctx.font = 'bold 13px Georgia';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const R = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    R.forEach((t, i) => {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(t, S / 2 + Math.cos(a) * 48, S / 2 + Math.sin(a) * 48);
    });
    // parado às 3h07
    ctx.strokeStyle = '#1a1410';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(S / 2, S / 2);
    ctx.lineTo(S / 2 + 26, S / 2 + 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(S / 2, S / 2);
    ctx.lineTo(S / 2 + 14, S / 2 - 34);
    ctx.stroke();
  }, { repeat: false });
}

// Céu com estrelas (fundo da cena).
export function skyTexture() {
  return canvasTex(1024, (ctx, S) => {
    const g = ctx.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, '#02030a');
    g.addColorStop(0.45, '#070a16');
    g.addColorStop(0.5, '#0c1020');
    g.addColorStop(1, '#05060a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    const r = rng(99);
    for (let i = 0; i < 700; i++) {
      const y = r() * S * 0.48;
      ctx.fillStyle = `rgba(220,225,255,${0.2 + r() * 0.6})`;
      const s = r() < 0.05 ? 2 : 1;
      ctx.fillRect(r() * S, y, s, s);
    }
  }, { repeat: false });
}

// Luz suave e redonda (lua, brilho das lâmpadas).
export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  return canvasTex(128, (ctx, S) => {
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.6)'));
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }, { repeat: false });
}
