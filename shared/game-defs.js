// Definições usadas pelo cliente e pelo Worker.
// Mexa aqui com cuidado: o prompt do fantasma e o motor dependem destes nomes.

// Cômodos da casa. O id é o que a LLM usa como alvo; o rótulo é o que os jogadores veem.
export const ROOMS = [
  'quarto', 'quartinho', 'banheiro', 'escritorio', 'corredor',
  'entrada', 'sala', 'jantar', 'cozinha',
];

export const ROOM_LABELS = {
  quarto: 'Quarto do casal',
  quartinho: 'Quarto das crianças',
  banheiro: 'Banheiro',
  escritorio: 'Escritório',
  corredor: 'Corredor',
  entrada: 'Hall de entrada',
  sala: 'Sala de estar',
  jantar: 'Sala de jantar',
  cozinha: 'Cozinha',
  fora: 'Lado de fora',
};

// Quem é vizinho de quem (portas e passagens internas). O fantasma ouve o próprio cômodo e os
// vizinhos. Tem que bater com as portas de client/src/world/rooms.js (há teste para isso).
export const ADJACENCY = {
  quarto: ['corredor'],
  quartinho: ['corredor'],
  banheiro: ['corredor'],
  escritorio: ['corredor'],
  corredor: ['quarto', 'quartinho', 'banheiro', 'escritorio', 'entrada', 'cozinha', 'jantar'],
  entrada: ['corredor', 'sala'],
  sala: ['entrada', 'jantar'],
  jantar: ['corredor', 'cozinha', 'sala'],
  cozinha: ['corredor', 'jantar'],
};

export function canHear(ghostRoom, playerRoom) {
  if (!ROOMS.includes(playerRoom) || !ROOMS.includes(ghostRoom)) return false;
  return ghostRoom === playerRoom || ADJACENCY[ghostRoom].includes(playerRoom);
}

// Ações que a LLM pode propor. O alvo é um cômodo, um jogador ou nada.
export const ACTION_TYPES = {
  mover: 'comodo',
  apagar_luz: 'comodo',
  piscar_lanterna: 'jogador',
  bater_porta: 'comodo',
  jogar_objeto: 'comodo',
  sussurrar: 'jogador',
  tocar_temperatura: 'comodo',
  aparecer: null,
  iniciar_cacada: null,
  nada: null,
};

// Causas de morte que aparecem no diário. A ficha sorteia uma delas.
export const CAUSES = {
  afogamento: 'Afogamento',
  incendio: 'Incêndio',
  queda: 'Queda',
  envenenamento: 'Envenenamento',
  doenca: 'Doença',
  assassinato: 'Assassinato',
  acidente: 'Acidente',
  enforcamento: 'Enforcamento',
};

export const RAIVA_DELTA_MIN = -10;
export const RAIVA_DELTA_MAX = 15;
export const MAX_ACTIONS = 2;
export const MAX_FALA_WORDS = 12;

// Normaliza um nome para comparar o palpite do diário: sem acento, minúsculo, só o primeiro nome.
export function normalizeName(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .trim()
    .split(/\s+/)[0] || '';
}

export function isRoomCode(s) {
  return typeof s === 'string' && /^[A-Z]{4}$/.test(s);
}
