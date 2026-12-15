import { ACTION_TYPES, CAUSES } from '../../shared/game-defs.js';

const nullableString = { anyOf: [{ type: 'string' }, { type: 'null' }] };

// Formato da resposta do fantasma a cada chamada de /ghost/think.
export const THINK_SCHEMA = {
  type: 'object',
  properties: {
    fala: nullableString,
    acoes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          tipo: { type: 'string', enum: Object.keys(ACTION_TYPES) },
          alvo: nullableString,
        },
        required: ['tipo', 'alvo'],
        additionalProperties: false,
      },
    },
    raiva_delta: { type: 'integer' },
    pensamento: { type: 'string' },
  },
  required: ['fala', 'acoes', 'raiva_delta', 'pensamento'],
  additionalProperties: false,
};

// Ficha secreta gerada no início da partida.
export const FICHA_SCHEMA = {
  type: 'object',
  properties: {
    nome: { type: 'string' },
    genero: { type: 'string', enum: ['feminino', 'masculino'] },
    idade: { type: 'integer' },
    ano_morte: { type: 'integer' },
    causa: { type: 'string', enum: Object.keys(CAUSES) },
    causa_detalhe: { type: 'string' },
    personalidade: { type: 'string' },
    manias: { type: 'array', items: { type: 'string' } },
    lembrancas: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'nome', 'genero', 'idade', 'ano_morte', 'causa',
    'causa_detalhe', 'personalidade', 'manias', 'lembrancas',
  ],
  additionalProperties: false,
};

// Confere a ficha que o cliente manda de volta em cada /ghost/think.
export function isValidFicha(f) {
  return (
    f && typeof f === 'object' &&
    typeof f.nome === 'string' && f.nome.length > 0 && f.nome.length < 80 &&
    typeof f.causa === 'string' && f.causa in CAUSES &&
    Array.isArray(f.manias) && Array.isArray(f.lembrancas)
  );
}
