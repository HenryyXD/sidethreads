export const idParams = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', minLength: 1, maxLength: 64 } },
} as const;

export const nameBody = {
  type: 'object',
  required: ['name'],
  additionalProperties: false,
  properties: { name: { type: 'string', minLength: 1, maxLength: 200, pattern: '\\S' } },
} as const;

/** Nome de modelo seguro para ir como valor de `--model` (nunca começa com '-'). */
export const MODEL_PATTERN = '^[A-Za-z0-9][A-Za-z0-9._\\[\\]-]{0,63}$';

export interface IdParams {
  id: string;
}

export class NotFoundError extends Error {
  constructor(what = 'não encontrado') {
    super(what);
  }
}
