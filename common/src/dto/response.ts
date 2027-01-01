import { z } from 'zod'

export const ResponseStatusInfoSchema = z.object({
  errMsg: z.string().default(''),
})
export type ResponseStatusInfo = z.infer<typeof ResponseStatusInfoSchema>

export const ResponseCrudInfoSchema = z.object({
  insertedRowsCount: z.number().int().nonnegative().default(0),
  updatedRowsCount: z.number().int().nonnegative().default(0),
  deletedRowsCount: z.number().int().nonnegative().default(0),
  restoredRowsCount: z.number().int().nonnegative().default(0),
})
export type ResponseCrudInfo = z.infer<typeof ResponseCrudInfoSchema>

export const ResponsePageInfoSchema = z.object({
  totalItems: z.number().int().nonnegative().default(0),
  totalPages: z.number().int().nonnegative().default(0),
  pageNumber: z.number().int().nonnegative().default(0),
  perPage: z.number().int().nonnegative().default(0),
})
export type ResponsePageInfo = z.infer<typeof ResponsePageInfoSchema>

export const ResponseMetadataSchema = z.object({
  responseStatusInfo: ResponseStatusInfoSchema,
  responseCrudInfo: ResponseCrudInfoSchema,
  responsePageInfo: ResponsePageInfoSchema,
})
export type ResponseMetadata = z.infer<typeof ResponseMetadataSchema>

export const ResponseWithMetadataSchema = z.object({
  responseMetadata: ResponseMetadataSchema,
})
export type ResponseWithMetadata = z.infer<typeof ResponseWithMetadataSchema>

export type ApiResponse<T> = {
  data: T[]
  metadata: ResponseMetadata
}
