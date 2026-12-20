import type { SukuErrorCode, SukuErrorLike } from "./types.js";

/**
 * Error type shared by every transport, so a mock failure is
 * indistinguishable from a real one. See the error-shape note in
 * `docs/usage.md`.
 */
export class SukuError extends Error implements SukuErrorLike {
  override readonly name = "SukuError";
  readonly code: SukuErrorCode;

  constructor(code: SukuErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.code = code;
  }

  static is(value: unknown): value is SukuError {
    return value instanceof SukuError;
  }
}
