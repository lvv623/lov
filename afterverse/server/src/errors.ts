import type { ErrorCode } from '@afterverse/shared';
/** Erwarteter Fehler, dessen Code an den Client geht. */
export class Oops extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
  }
}
export const need = <T>(v: T | null | undefined | false, code: ErrorCode): T => {
  if (v === null || v === undefined || v === false) throw new Oops(code);
  return v;
};
