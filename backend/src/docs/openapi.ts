import { extendZodWithOpenApi, OpenAPIRegistry, OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi'
import {
  AppDtoSchema,
  AppNameParamSchema,
  ConfigDtoSchema,
  ConfigParamsSchema,
  ConfigUpsertSchema,
  ReadConfigsQuerySchema,
  LegacyEnvDetailsResponseSchema,
  ResponseMetadataSchema,
} from 'env-service-common'
import { z } from 'zod'

extendZodWithOpenApi(z)

const registry = new OpenAPIRegistry()

registry.registerComponent('securitySchemes', 'bearerAuth', { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
registry.registerComponent('securitySchemes', 'basicAuth', { type: 'http', scheme: 'basic' })

const bearer = [{ bearerAuth: [] }]
const basic = [{ basicAuth: [] }]

const Metadata = z.object(ResponseMetadataSchema.shape).openapi('Metadata')
const App = z.object(AppDtoSchema.shape).openapi('App')
const Config = z.object(ConfigDtoSchema.shape).openapi('Config')
const LegacyResponse = z.object(LegacyEnvDetailsResponseSchema.shape).openapi('EnvDetailsResponse')

const apiResponse = <T extends z.ZodType>(item: T) => z.object({ data: z.array(item), metadata: Metadata })
const apiErrorResponse = z.object({ data: z.tuple([]), metadata: Metadata }).openapi('ErrorResponse')

const json = (schema: z.ZodType) => ({ 'application/json': { schema } })
const body = (schema: z.ZodType) => ({ content: json(schema), required: true })
const error = (description: string) => ({ description, content: json(apiErrorResponse) })
const legacyError = (description: string) => ({ description, content: json(LegacyResponse) })

const v2Errors = {
  400: error('Validation error'),
  401: error('Authentication required'),
  403: error('Insufficient permissions'),
  500: error('Server error'),
  503: error('Service temporarily unavailable'),
}

registry.registerPath({
  method: 'get',
  path: '/api/v1/tests/ping',
  tags: ['Health'],
  responses: {
    200: {
      description: 'Health check',
      content: json(z.object({ ping: z.string(), isDbReady: z.boolean(), uptime: z.number() })),
    },
  },
})

// v2, for the frontend

registry.registerPath({
  method: 'get',
  path: '/api/v2/apps',
  tags: ['Apps'],
  security: bearer,
  responses: { 200: { description: 'Apps that have configurations', content: json(apiResponse(App)) }, ...v2Errors },
})

registry.registerPath({
  method: 'get',
  path: '/api/v2/apps/{appName}/configs',
  tags: ['Configs'],
  security: bearer,
  description:
    'Encrypted values are returned as stored, or decrypted with decrypted=true, which needs ENVSVC_CONFIG_DECRYPT',
  request: { params: AppNameParamSchema, query: ReadConfigsQuerySchema },
  responses: { 200: { description: 'Configurations of the app', content: json(apiResponse(Config)) }, ...v2Errors },
})

registry.registerPath({
  method: 'post',
  path: '/api/v2/apps/{appName}/configs',
  tags: ['Configs'],
  security: bearer,
  description:
    'Creates the app too, if it has no configurations yet. Values are sent plain, and encrypted before saving when isEncrypted is true',
  request: { params: AppNameParamSchema, body: body(ConfigUpsertSchema) },
  responses: {
    200: { description: 'Created', content: json(apiResponse(Config)) },
    409: error('Name already used in this app'),
    ...v2Errors,
  },
})

registry.registerPath({
  method: 'put',
  path: '/api/v2/apps/{appName}/configs/{id}',
  tags: ['Configs'],
  security: bearer,
  description:
    'Replaces the whole configuration: a value left out is cleared. Values are sent plain, and encrypted before saving when isEncrypted is true',
  request: { params: ConfigParamsSchema, body: body(ConfigUpsertSchema) },
  responses: {
    200: { description: 'Updated', content: json(apiResponse(Config)) },
    404: error('Not found'),
    409: error('Name already used in this app'),
    ...v2Errors,
  },
})

registry.registerPath({
  method: 'delete',
  path: '/api/v2/apps/{appName}/configs/{id}',
  tags: ['Configs'],
  security: bearer,
  description: 'Deleting the last configuration of an app removes the app',
  request: { params: ConfigParamsSchema },
  responses: {
    200: { description: 'Deleted', content: json(z.object({ data: z.tuple([]), metadata: Metadata })) },
    404: error('Not found'),
    ...v2Errors,
  },
})

// v1, kept from the old env-service for the apps that read their configuration

registry.registerPath({
  method: 'get',
  path: '/api/v1/{appName}',
  tags: ['v1 (old env-service)'],
  description:
    'The one route kept from the old env-service. Its other routes (GET and DELETE /api/v1/appNames, ' +
    'POST /api/v1/{appName}, PUT /api/v1/{appName}/{id}, DELETE /api/v1/{appName}/{name}) answer 410 Gone, ' +
    'naming the /api/v2 route to call instead, with a Link header where one replaces it exactly.',
  security: basic,
  request: { params: AppNameParamSchema },
  responses: {
    200: { description: 'Configurations of the app', content: json(LegacyResponse) },
    400: legacyError('Validation error'),
    401: legacyError('Authentication required'),
    500: legacyError('Server error'),
  },
})

export const openApiDocument = () =>
  new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: '3.1.0',
    info: { title: 'Env Service API', version: '1.0.0' },
  })
