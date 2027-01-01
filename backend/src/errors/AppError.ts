/**
 * Base class for all errors we throw on purpose. The error handler turns these
 * into JSON responses. Anything that is NOT an AppError is treated as a bug (500).
 */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
    public readonly isOperational = true,
  ) {
    super(message)
    this.name = new.target.name
    Error.captureStackTrace?.(this, new.target)
  }
}
