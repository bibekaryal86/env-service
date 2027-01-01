import { MongoNetworkError, MongoServerError, MongoServerSelectionError } from 'mongodb'
import { ZodError } from 'zod'

import { AppError } from './AppError'
import { BadRequestError, ConflictError } from './httpErrors'

const MONGO_DUPLICATE_KEY = 11000

const isHttpError = (e: unknown): e is { status: number; message: string; expose?: boolean } =>
  typeof e === 'object' &&
  e !== null &&
  typeof (e as { status?: unknown }).status === 'number' &&
  (e as { status: number }).status < 500 &&
  (e as { expose?: unknown }).expose === true

/** Turns anything thrown in a route into an AppError. Anything not known is a 500. */
export function normalizeError(err: unknown): AppError {
  if (err instanceof AppError) return err

  if (err instanceof ZodError) {
    const errMsg = err.issues.map((i) => i.message).join(', ')
    return new BadRequestError(errMsg)
  }

  if (err instanceof MongoServerError && err.code === MONGO_DUPLICATE_KEY) {
    return new ConflictError('A configuration with this name already exists')
  }

  if (err instanceof MongoNetworkError || err instanceof MongoServerSelectionError) {
    return new AppError(503, 'SERVICE_UNAVAILABLE', 'Service temporarily unavailable')
  }

  // e.g. malformed JSON body, from express.json()
  if (isHttpError(err)) return new AppError(err.status, 'BAD_REQUEST', err.message)

  return new AppError(500, 'INTERNAL_ERROR', 'Internal server error', undefined, false)
}
