// Planta da casa (tecla Tab): cômodos, portas, esconderijos, você e os colegas.
import { ROOM_RECTS, DOORS, CLOSETS, HOUSE, VAN, roomAt } from '../world/rooms.js';
import { ROOM_LABELS } from '../../../shared/game-defs.js';

export function createMap() {
  const wrap = document.getElementById('map');
  const cv = document.getElementById('map-canvas');
  const ctx = cv.getContext('2d');
  const X0 = HOUSE.x0 - 1.5;
  const X1 = VAN.x + 3;
  const Z0 = HOUSE.z0 - 1.5;
  const Z1 = HOUSE.z1 + 1.5;
  const S = 34; // px por metro
  cv.width = (X1 - X0) * S;
  cv.height = (Z1 - Z0) * S;
  const px = (x) => (x - X0) * S;
  const pz = (z) => (z - Z0) * S;

  function arrow(x, z, yaw, color, r = 7) {
    // câmera olha para -z com yaw 0
    const a = Math.atan2(-Math.cos(yaw), -Math.sin(yaw)); // direção do olhar no canvas
    ctx.save();
    ctx.translate(px(x), pz(z));
    ctx.rotate(a);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(-r * 0.7, r * 0.7);
    ctx.lineTo(-r * 0.3, 0);
    ctx.lineTo(-r * 0.7, -r * 0.7);
    ctx.fill();
    ctx.restore();
  }

  function draw({ me, others = [], temps = {} }) {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = 'rgba(20,16,12,0.92)';
    ctx.fillRect(0, 0, cv.width, cv.height);
    const myRoom = me ? roomAt(me.x, me.z) : null;
    for (const [id, r] of Object.entries(ROOM_RECTS)) {
      ctx.fillStyle = id === myRoom ? '#3a3024' : '#241e18';
      ctx.fillRect(px(r.x0), pz(r.z0), (r.x1 - r.x0) * S, (r.z1 - r.z0) * S);
      ctx.strokeStyle = '#a89878';
      ctx.lineWidth = 3;
      ctx.strokeRect(px(r.x0), pz(r.z0), (r.x1 - r.x0) * S, (r.z1 - r.z0) * S);
      ctx.fillStyle = '#d8c8a8';
      ctx.font = '13px Georgia, serif';
      ctx.textAlign = 'center';
      const cx = px((r.x0 + r.x1) / 2);
      const cy = pz((r.z0 + r.z1) / 2);
      ctx.fillText(ROOM_LABELS[id], cx, cy);
      if (temps[id] !== undefined && id === myRoom) {
        ctx.fillStyle = '#9ab0d0';
        ctx.font = '12px system-ui, sans-serif';
        ctx.fillText(`${temps[id].toFixed(1)}°C`, cx, cy + 16);
      }
    }
    // vãos das portas
    for (const d of DOORS) {
      ctx.strokeStyle = d.arch ? '#241e18' : '#6a5030';
      ctx.lineWidth = 6;
      ctx.beginPath();
      if (d.wall === 'h') {
        ctx.moveTo(px(d.x - d.w / 2), pz(d.z));
        ctx.lineTo(px(d.x + d.w / 2), pz(d.z));
      } else {
        ctx.moveTo(px(d.x), pz(d.z - d.w / 2));
        ctx.lineTo(px(d.x), pz(d.z + d.w / 2));
      }
      ctx.stroke();
    }
    for (const c of CLOSETS) {
      ctx.fillStyle = '#5a4a3a';
      ctx.fillRect(px(c.inside[0]) - 6, pz(c.inside[1]) - 6, 12, 12);
    }
    // van
    ctx.fillStyle = '#8a8a80';
    ctx.fillRect(px(VAN.x - VAN.l / 2), pz(VAN.z - VAN.w / 2), VAN.l * S, VAN.w * S);
    ctx.fillStyle = '#1a1a14';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VAN', px(VAN.x), pz(VAN.z) + 4);
    for (const o of others) {
      if (!o.alive) {
        ctx.fillStyle = '#a03030';
        ctx.font = 'bold 14px system-ui';
        ctx.fillText('✕', px(o.x), pz(o.z) + 5);
        continue;
      }
      arrow(o.x, o.z, o.yaw, o.color || '#7ab07a');
      ctx.fillStyle = '#d8d0c0';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(o.name || '', px(o.x), pz(o.z) - 10);
    }
    if (me) arrow(me.x, me.z, me.yaw, '#f0e0a0', 9);
  }

  return {
    get open() {
      return !wrap.hidden;
    },
    toggle(v = wrap.hidden) {
      wrap.hidden = !v;
    },
    draw,
  };
}
