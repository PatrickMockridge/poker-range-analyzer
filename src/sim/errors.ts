export type SimErrorCode =
  'INVALID_CONFIG' | 'DECK_EXHAUSTED' | 'ILLEGAL_ACTION' | 'INVALID_STATE' | 'NO_HAND';

export class SimError extends Error {
  readonly code: SimErrorCode;

  constructor(code: SimErrorCode, message: string) {
    super(message);
    this.name = 'SimError';
    this.code = code;
  }
}
