import { CAUSES } from '../../../shared/game-defs.js';

const $ = (id) => document.getElementById(id);

// Diário do time (tecla J). Um diário só, qualquer um edita; o host guarda a versão oficial.
export function createJournal({ onSave, onEnd, onClose }) {
  const root = $('journal');
  const name = $('j-name');
  const cause = $('j-cause');
  const by = $('j-by');
  cause.innerHTML = '<option value="">— escolha —</option>' +
    Object.entries(CAUSES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');

  $('j-save').onclick = () => onSave({ nome: name.value.trim(), causa: cause.value });
  $('j-end').onclick = () => onEnd();

  return {
    get open() {
      return !root.hidden;
    },
    show() {
      root.hidden = false;
    },
    hide() {
      root.hidden = true;
      onClose?.();
    },
    update({ nome, causa, por }) {
      if (document.activeElement !== name) name.value = nome || '';
      cause.value = causa || '';
      by.textContent = por ? `Última anotação: ${por}` : '';
    },
  };
}
