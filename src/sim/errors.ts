export type SimErrorCode =
  'INVALID_CONFIG' | 'DECK_EXHAUSTED' | 'ILLEGAL_ACTION' | 'INVALID_STATE' | 'NO_HAND';

/**
 * Typed simulator error carrying a stable failure code.
 *
 * Design: the reducer and machine distinguish illegal actions from exhausted state by `code`
 * rather than by parsing messages.
 *
 * @spec S-REDUCE
 */
export class SimError extends Error {
  readonly code: SimErrorCode;

  constructor(code: SimErrorCode, message: string) {
    super(message);
    this.name = 'SimError';
    this.code = code;
  }
}
