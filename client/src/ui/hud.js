import { ROOM_LABELS } from '../../../shared/game-defs.js';

const $ = (id) => document.getElementById(id);

export function createHud() {
  const el = {
    hud: $('hud'), room: $('hud-room'), sanityFill: $('sanity-fill'), sanityNum: $('sanity-num'),
    hint: $('hint'), subtitle: $('subtitle'), myLine: $('my-line'), micState: $('mic-state'),
    micFill: $('mic-fill'), toasts: $('toasts'), typeBox: $('type-box'), vignette: $('vignette'),
    closet: $('closet-view'), frost: $('frost'), red: $('flash-red'),
    stamina: $('stamina'), staminaFill: $('stamina-fill'),
  };
  let subTimer = null;
  let lineTimer = null;

  return {
    show() {
      el.hud.hidden = false;
    },
    hide() {
      el.hud.hidden = true;
    },
    setRoom(room, temp, dead) {
      const label = ROOM_LABELS[room] || room;
      const t = temp !== undefined ? ` · 🌡 ${temp.toFixed(1)}°C` : '';
      el.room.textContent = dead ? `Espectador · ${label}` : `${label}${t}`;
    },
    setSanity(v) {
      el.sanityFill.style.width = `${v}%`;
      el.sanityFill.style.background = v < 40 ? '#a24a3a' : '#b9a27a';
      el.sanityNum.textContent = Math.round(v);
      el.vignette.style.opacity = String(0.45 + (1 - v / 100) * 0.5);
    },
    setStamina(v) {
      el.stamina.style.opacity = v < 0.99 ? '1' : '0';
      el.staminaFill.style.width = `${Math.round(v * 100)}%`;
    },
    setHint(text) {
      el.hint.textContent = text || '';
    },
    subtitle(text, opacity = 1, whisper = false) {
      el.subtitle.textContent = whisper ? `(${text})` : text;
      el.subtitle.style.fontSize = whisper ? '20px' : '26px';
      el.subtitle.style.opacity = String(Math.max(0.25, Math.min(1, opacity)));
      clearTimeout(subTimer);
      subTimer = setTimeout(() => (el.subtitle.style.opacity = '0'), 2500 + text.length * 120);
    },
    myLine(text) {
      el.myLine.textContent = `Você: ${text}`;
      el.myLine.style.opacity = '1';
      clearTimeout(lineTimer);
      lineTimer = setTimeout(() => (el.myLine.style.opacity = '0'), 3500);
    },
    setMic(state, level) {
      el.micState.textContent = `🎙 ${state}`;
      el.micFill.style.width = `${Math.min(100, level * 100)}%`;
      el.micFill.style.background = level > 0.22 ? '#c86a4a' : '#7aa27a';
    },
    toast(text) {
      const d = document.createElement('div');
      d.textContent = text;
      el.toasts.appendChild(d);
      setTimeout(() => d.remove(), 4200);
    },
    typeBox: el.typeBox,
    setCloset(on) {
      el.closet.hidden = !on;
    },
    setFrost(on) {
      el.frost.hidden = !on;
    },
    flashRed() {
      el.red.style.transition = 'none';
      el.red.style.opacity = '0.8';
      requestAnimationFrame(() => {
        el.red.style.transition = 'opacity 2.5s';
        el.red.style.opacity = '0';
      });
    },
  };
}
