import { AppError } from '@/errors/AppError'

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: unknown) {
    super(400, 'BAD_REQUEST', message, details)
  }
}
export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(401, 'UNAUTHORIZED', message)
  }
}
export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action') {
    super(403, 'FORBIDDEN', message)
  }
}
export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(404, 'NOT_FOUND', message)
  }
}
export class ConflictError extends AppError {
  constructor(message = 'Conflict', details?: unknown) {
    super(409, 'CONFLICT', message, details)
  }
}
/** A route that was taken away on purpose; the message says what replaces it. */
export class GoneError extends AppError {
  constructor(message = 'This route was removed') {
    super(410, 'GONE', message)
  }
}
export class NotImplementedError extends AppError {
  constructor(message = 'Functionality not implemented...') {
    super(501, 'NOT_IMPLEMENTED', message)
  }
}
