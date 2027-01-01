import type { ApiResponse, ResponseCrudInfo, ResponsePageInfo, ResponseStatusInfo } from 'env-service-common'
import type { Request, RequestHandler, Response } from 'express'

type MetadataInput = {
  crud?: Partial<ResponseCrudInfo>
  page?: Partial<ResponsePageInfo>
}

const emptyStatus = (): ResponseStatusInfo => ({ errMsg: '' })

const emptyCrud = (): ResponseCrudInfo => ({
  insertedRowsCount: 0,
  updatedRowsCount: 0,
  deletedRowsCount: 0,
  restoredRowsCount: 0,
})

const emptyPage = (): ResponsePageInfo => ({
  totalItems: 0,
  totalPages: 0,
  pageNumber: 0,
  perPage: 0,
})

/** Success envelope. Unspecified metadata fields default to zero/empty. */
export function okResponse<T>(data: T[], meta: MetadataInput = {}): ApiResponse<T> {
  return {
    data,
    metadata: {
      responseStatusInfo: emptyStatus(),
      responseCrudInfo: { ...emptyCrud(), ...meta.crud },
      responsePageInfo: { ...emptyPage(), ...meta.page },
    },
  }
}

/** Error envelope: empty data, message only. */
export function failResponse(errMsg: string): ApiResponse<never> {
  return {
    data: [],
    metadata: {
      responseStatusInfo: { errMsg },
      responseCrudInfo: emptyCrud(),
      responsePageInfo: emptyPage(),
    },
  }
}

/**
 * Wraps a route so that:
 *  - it must return an ApiResponse (enforced by the compiler),
 *  - sync throws and rejected promises are forwarded to the error handler
 */
export const handleRoute =
  <T>(fn: (req: Request, res: Response) => Promise<ApiResponse<T>> | ApiResponse<T>, status?: number): RequestHandler =>
  async (req, res, next) => {
    try {
      const body = await fn(req, res)
      if (status) res.status(status)
      res.json(body)
    } catch (err) {
      next(err)
    }
  }
