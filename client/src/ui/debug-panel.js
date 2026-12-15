import { ROOM_LABELS, CAUSES } from '../../../shared/game-defs.js';

const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

// Painel F3: raiva, cômodo do fantasma, último pensamento e ações recusadas pelo motor.
export function createDebugPanel({ isHost, getFicha }) {
  const el = document.getElementById('debug');
  let snap = {};
  let brain = {};
  let showFicha = false;

  function render() {
    if (el.hidden) return;
    const u = brain.uso;
    const lines = [
      `<b>FANTASMA</b>  modo: ${esc(brain.modo || '?')}  chamadas: ${brain.chamadas ?? 0}`,
      `raiva: <b>${snap.raiva ?? '?'}</b>/100   cômodo: <b>${esc(ROOM_LABELS[snap.room] || snap.room)}</b>   ${snap.hunting ? '<span class="bad">CAÇANDO</span>' : ''}`,
      `sanidade média: ${snap.sanMedia ?? '?'}   caçada: ${esc(snap.cacada)}`,
      '',
      `<b>último gatilho</b>: ${esc(brain.gatilho || '-')}  Δraiva: ${brain.raivaDelta ?? 0}`,
      `<b>pensamento</b>: ${esc(brain.pensamento || '-')}`,
      `<b>fala</b>: ${esc(brain.fala ?? '(silêncio)')}`,
      `<b>aceitas</b>: ${esc((brain.aceitas || []).join(', ') || '-')}`,
      `<b>recusadas pelo motor</b>:`,
      ...((brain.recusadas || []).map((r) => `  <span class="bad">${esc(r)}</span>`)),
      u ? `<b>tokens</b>: entrada ${u.entrada}, cache lido ${u.cache_lido}, cache gravado ${u.cache_gravado}, saída ${u.saida} (~US$ ${u.usd?.toFixed(5)})` : '',
      '',
      `<b>falas</b> (👂 = o fantasma ouviu):`,
      ...((snap.falasOuvidas || []).map((f) => `  ${esc(f)}`)),
      '',
      `<b>log</b>:`,
      ...((snap.log || []).map((f) => `  ${esc(f)}`)),
    ];
    if (isHost) {
      lines.push('', 'F4 forçar caçada · F6 forçar chamada · F7 raiva +20 · F8 ver ficha');
      if (showFicha) {
        const f = getFicha();
        lines.push('', `<b>FICHA</b>: ${esc(f.nome)}, ${f.idade} anos, ${f.ano_morte}, ${esc(CAUSES[f.causa])}`,
          `  ${esc(f.causa_detalhe)}`, `  ${esc(f.personalidade)}`,
          ...f.manias.map((m) => `  mania: ${esc(m)}`), ...f.lembrancas.map((m) => `  lembrança: ${esc(m)}`));
      }
    }
    el.innerHTML = lines.join('\n');
  }

  return {
    toggle() {
      el.hidden = !el.hidden;
      render();
    },
    toggleFicha() {
      showFicha = !showFicha;
      render();
    },
    setSnap(dbg) {
      snap = dbg || {};
      render();
    },
    setBrain(d) {
      brain = d || {};
      render();
    },
  };
}
