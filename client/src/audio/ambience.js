// Sons do jogo, todos sintetizados com Web Audio (nenhum arquivo de áudio).
import { roomAt } from '../world/rooms.js';
import { canHear } from '../../../shared/game-defs.js';

let ctx = null;
let master = null;
let noiseBuf = null;
const listener = { x: 0, z: 0, yaw: 0, room: 'fora' };
let drone = null;
let whisperLayer = null;
let heartbeatTimer = null;

export function audioCtx() {
  return ctx;
}

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

export function setListener(x, z, yaw) {
  listener.x = x;
  listener.z = z;
  listener.yaw = yaw;
  listener.room = roomAt(x, z);
}

// Volume e pan de um som em (x,z) para quem está ouvindo. Paredes abafam.
export function spatial(x, z, range = 14) {
  const dx = x - listener.x;
  const dz = z - listener.z;
  const dist = Math.hypot(dx, dz);
  let g = Math.max(0, 1 - Math.max(0, dist - 1.2) / range);
  const srcRoom = roomAt(x, z);
  if (srcRoom !== listener.room) g *= canHear(srcRoom, listener.room) ? 0.55 : 0.25;
  // ângulo relativo: câmera olha para -z quando yaw = 0
  const ang = Math.atan2(dx, -dz) + listener.yaw;
  const pan = Math.max(-1, Math.min(1, Math.sin(ang) * Math.min(1, dist / 2)));
  return { gain: g, pan, dist };
}

function out(gain, pan) {
  const g = ctx.createGain();
  g.gain.value = gain;
  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p).connect(master);
  } else g.connect(master);
  return g;
}

function noise(dest, t0, dur, { type = 'lowpass', freq = 1000, q = 1, attack = 0.005, peak = 1, decay = dur } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(attack + 0.01, decay));
  src.connect(f).connect(env).connect(dest);
  src.start(t0, Math.random());
  src.stop(t0 + dur + 0.05);
}

function tone(dest, t0, dur, { type = 'sine', f0 = 100, f1 = f0, peak = 0.5, attack = 0.005 } = {}) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(env).connect(dest);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

const SOUNDS = {
  click(d, t) {
    tone(d, t, 0.03, { type: 'square', f0: 1800, peak: 0.15 });
  },
  door(d, t) {
    tone(d, t, 0.7, { type: 'sawtooth', f0: 210, f1: 120, peak: 0.06, attack: 0.1 });
    noise(d, t, 0.5, { type: 'bandpass', freq: 900, q: 4, peak: 0.08, attack: 0.1 });
  },
  slam(d, t) {
    noise(d, t, 0.6, { freq: 500, peak: 1, decay: 0.5 });
    tone(d, t, 0.4, { f0: 75, f1: 40, peak: 0.9 });
  },
  thud(d, t) {
    noise(d, t, 0.25, { freq: 300, peak: 0.6, decay: 0.2 });
    tone(d, t, 0.2, { f0: 110, f1: 50, peak: 0.5 });
  },
  crash(d, t) {
    noise(d, t, 0.5, { type: 'highpass', freq: 2500, peak: 0.5, decay: 0.45 });
    noise(d, t, 0.3, { freq: 400, peak: 0.6, decay: 0.25 });
  },
  steps(d, t) {
    for (let i = 0; i < 4; i++) {
      noise(d, t + i * 0.5, 0.15, { freq: 250, peak: 0.35, decay: 0.12 });
      tone(d, t + i * 0.5, 0.12, { f0: 80, f1: 50, peak: 0.25 });
    }
  },
  knock(d, t) {
    for (let i = 0; i < 3; i++) tone(d, t + i * 0.28, 0.1, { f0: 140, f1: 90, peak: 0.6 });
  },
  whisper(d, t) {
    for (let i = 0; i < 6; i++) {
      noise(d, t + i * 0.22 + Math.random() * 0.05, 0.2, {
        type: 'bandpass', freq: 2500 + Math.random() * 2500, q: 2, peak: 0.25, attack: 0.04, decay: 0.18,
      });
    }
  },
  breath(d, t) {
    noise(d, t, 1.6, { type: 'bandpass', freq: 700, q: 1.5, peak: 0.25, attack: 0.6, decay: 1.5 });
  },
  scream(d, t) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(380, t);
    o.frequency.exponentialRampToValueAtTime(950, t + 0.4);
    o.frequency.exponentialRampToValueAtTime(300, t + 1.3);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 23;
    const lg = ctx.createGain();
    lg.gain.value = 60;
    lfo.connect(lg).connect(o.frequency);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.5, t + 0.05);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    o.connect(env).connect(d);
    o.start(t);
    lfo.start(t);
    o.stop(t + 1.5);
    lfo.stop(t + 1.5);
    noise(d, t, 1.4, { type: 'bandpass', freq: 1800, q: 0.7, peak: 0.6, decay: 1.3 });
  },
  buzz(d, t) {
    tone(d, t, 0.35, { type: 'sawtooth', f0: 120, peak: 0.08 });
  },
  step(d, t) {
    noise(d, t, 0.12, { freq: 380 + Math.random() * 120, peak: 0.22, decay: 0.09 });
    tone(d, t, 0.07, { f0: 95, f1: 60, peak: 0.12 });
  },
  ghoststep(d, t) {
    noise(d, t, 0.3, { freq: 160, peak: 0.8, decay: 0.25 });
    tone(d, t, 0.25, { f0: 58, f1: 32, peak: 0.7 });
  },
  tick(d, t) {
    tone(d, t, 0.025, { type: 'square', f0: 2400, peak: 0.05 });
    noise(d, t, 0.03, { type: 'bandpass', freq: 3500, q: 6, peak: 0.12, decay: 0.025 });
  },
  creak(d, t) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(90, t);
    o.frequency.linearRampToValueAtTime(140, t + 0.5);
    o.frequency.linearRampToValueAtTime(70, t + 1.1);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 700;
    f.Q.value = 6;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.25, t + 0.15);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    o.connect(f).connect(env).connect(d);
    o.start(t);
    o.stop(t + 1.25);
  },
  thunder(d, t) {
    noise(d, t, 0.25, { type: 'highpass', freq: 1500, peak: 0.25, decay: 0.2 });
    noise(d, t + 0.05, 4.5, { freq: 140, q: 0.5, attack: 0.25, peak: 1.0, decay: 4.2 });
    noise(d, t + 0.4, 3.0, { freq: 70, q: 0.7, attack: 0.4, peak: 0.8, decay: 2.8 });
  },
  sting(d, t) {
    // acorde dissonante para sustos
    for (const f of [92, 97.5, 184, 261]) tone(d, t, 2.2, { type: 'sawtooth', f0: f, f1: f * 0.97, peak: 0.07, attack: 0.02 });
    noise(d, t, 1.5, { type: 'highpass', freq: 4000, peak: 0.15, decay: 1.4 });
  },
};

// Toca um som. Com (x,z), fica posicional; sem, toca "na cabeça".
export function play(name, { x, z, vol = 1, range } = {}) {
  if (!ctx || !SOUNDS[name]) return;
  let gain = vol;
  let pan = 0;
  if (x !== undefined) {
    const s = spatial(x, z, range);
    gain *= s.gain;
    pan = s.pan;
  }
  if (gain < 0.01) return;
  SOUNDS[name](out(gain, pan), ctx.currentTime + 0.01);
}

// Zumbido grave constante. Fica mais alto com a sanidade baixa.
export function startDrone() {
  if (!ctx || drone) return;
  const g = ctx.createGain();
  g.gain.value = 0.04;
  g.connect(master);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 180;
  lp.connect(g);
  for (const f of [43, 45.3, 64]) {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    const og = ctx.createGain();
    og.gain.value = 0.25;
    o.connect(og).connect(lp);
    o.start();
  }
  const n = ctx.createBufferSource();
  n.buffer = noiseBuf;
  n.loop = true;
  const ng = ctx.createGain();
  ng.gain.value = 0.15;
  n.connect(ng).connect(lp);
  n.start();
  drone = g;
}

export function setDroneIntensity(v) {
  if (drone) drone.gain.setTargetAtTime(0.03 + v * 0.12, ctx.currentTime, 0.5);
}

// Camada de sussurros e chiado que toca junto com a voz do fantasma, para disfarçar a voz robótica.
export function setWhisperLayer(on, vol = 1) {
  if (!ctx) return;
  if (on && !whisperLayer) {
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(master);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3200;
    bp.Q.value = 1.2;
    const am = ctx.createGain();
    am.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.type = 'triangle';
    lfo.frequency.value = 5.5;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 0.5;
    lfo.connect(lfoG).connect(am.gain);
    src.connect(bp).connect(am).connect(g);
    // ronco grave por baixo
    const rumble = ctx.createOscillator();
    rumble.type = 'sawtooth';
    rumble.frequency.value = 38;
    const rlp = ctx.createBiquadFilter();
    rlp.type = 'lowpass';
    rlp.frequency.value = 120;
    const rg = ctx.createGain();
    rg.gain.value = 0.5;
    rumble.connect(rlp).connect(rg).connect(g);
    src.start();
    lfo.start();
    rumble.start();
    whisperLayer = { g, stop: () => { src.stop(); lfo.stop(); rumble.stop(); } };
  }
  if (!whisperLayer) return;
  whisperLayer.g.gain.setTargetAtTime(on ? 0.12 * vol : 0, ctx.currentTime, on ? 0.08 : 0.4);
}

// Chuva contínua: mais alta e aguda do lado de fora, abafada dentro da casa.
let rain = null;
export function startRain() {
  if (!ctx || rain) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 400;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 6000;
  const g = ctx.createGain();
  g.gain.value = 0;
  src.connect(hp).connect(lp).connect(g).connect(master);
  src.start();
  rain = { g, lp };
}

export function setRain(outside) {
  if (!rain) return;
  const t = ctx.currentTime;
  rain.g.gain.setTargetAtTime(outside ? 0.11 : 0.045, t, 0.6);
  rain.lp.frequency.setTargetAtTime(outside ? 6000 : 900, t, 0.6);
}

export function setHeartbeat(on) {
  if (!ctx) return;
  clearInterval(heartbeatTimer);
  heartbeatTimer = null;
  if (on) {
    const beat = () => {
      const d = out(0.8, 0);
      const t = ctx.currentTime + 0.01;
      tone(d, t, 0.15, { f0: 60, f1: 40, peak: 0.7 });
      tone(d, t + 0.22, 0.15, { f0: 55, f1: 38, peak: 0.5 });
    };
    beat();
    heartbeatTimer = setInterval(beat, 650);
  }
}
