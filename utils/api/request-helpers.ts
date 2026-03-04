// @/utils/api/request-helpers.ts

import { NextRequest, NextResponse } from 'next/server'
import { z, ZodSchema } from 'zod'
import { logger } from '@/utils/logging/logger'
import { ApiErrors } from './auth-helpers'

// =====================================
// Request Validation Utilities
// =====================================

/**
 * Validate request body against Zod schema
 * Throws ApiError on validation failure
 *
 * @param request - NextRequest object
 * @param schema - Zod schema to validate against
 * @returns Promise<T> - Parsed and validated data
 *
 * @example
 * ```typescript
 * const InviteSchema = z.object({ email: z.string().email() })
 * const { email } = await validateRequest(request, InviteSchema)
 * ```
 */
export async function validateRequest<T>(
  request: NextRequest,
  schema: ZodSchema<T>
): Promise<T> {
  try {
    const body = await request.json()
    const result = schema.safeParse(body)

    if (!result.success) {
      logger.warn('Request validation failed', {
        errors: result.error.format(),
        path: request.nextUrl.pathname
      })

      throw ApiErrors.validation(
        `Invalid request data: ${result.error.issues.map(i => i.message).join(', ')}`
      )
    }

    return result.data
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw ApiErrors.validation('Invalid JSON in request body')
    }
    throw error
  }
}

/**
 * Validate query parameters against Zod schema
 */
export function validateQueryParams<T>(
  request: NextRequest,
  schema: ZodSchema<T>
): T {
  const { searchParams } = request.nextUrl
  const params = Object.fromEntries(searchParams.entries())

  const result = schema.safeParse(params)

  if (!result.success) {
    logger.warn('Query parameter validation failed', {
      errors: result.error.format(),
      params,
      path: request.nextUrl.pathname
    })

    throw ApiErrors.validation(
      `Invalid query parameters: ${result.error.issues.map(i => i.message).join(', ')}`
    )
  }

  return result.data
}

// =====================================
// Response Formatting Utilities
// =====================================

/**
 * Create standardized success response
 *
 * @param data - Response data
 * @param status - HTTP status code (default: 200)
 * @returns NextResponse with standardized format
 *
 * @example
 * ```typescript
 * return createSuccessResponse({ user: userData }, 201)
 * ```
 */
export function createSuccessResponse<T = unknown>(
  data: T,
  status: number = 200
): NextResponse {
  return NextResponse.json(
    {
      success: true,
      data,
      timestamp: new Date().toISOString()
    },
    { status }
  )
}

/**
 * Create paginated response
 */
export function createPaginatedResponse<T = unknown>(
  items: T[],
  pagination: {
    page: number
    limit: number
    total: number
    hasMore?: boolean
  },
  status: number = 200
): NextResponse {
  return NextResponse.json(
    {
      success: true,
      data: items,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: pagination.total,
        hasMore: pagination.hasMore ?? (pagination.page * pagination.limit < pagination.total)
      },
      timestamp: new Date().toISOString()
    },
    { status }
  )
}

/**
 * Create empty success response (for DELETE operations)
 */
export function createEmptyResponse(
  message?: string,
  status: number = 204
): NextResponse {
  if (status === 204) {
    return new NextResponse(null, { status: 204 })
  }

  return NextResponse.json(
    {
      success: true,
      ...(message && { message }),
      timestamp: new Date().toISOString()
    },
    { status }
  )
}

// =====================================
// Route Handler Utilities
// =====================================

/**
 * HTTP method handler type
 */
type RouteHandler<TParams = Record<string, string>> = (
  request: NextRequest,
  context: { params: Promise<TParams> }
) => Promise<NextResponse>

/**
 * Create route handler with method-based routing
 * Useful for consolidated routes that handle multiple HTTP methods
 *
 * @param handlers - Object mapping HTTP methods to handler functions
 * @returns Route handler function
 *
 * @example
 * ```typescript
 * export const { GET, POST, DELETE } = createMethodHandler({
 *   GET: async (request, { params }) => { ... },
 *   POST: async (request, { params }) => { ... },
 *   DELETE: async (request, { params }) => { ... }
 * })
 * ```
 */
export function createMethodHandler<TParams = Record<string, string>>(
  handlers: Partial<Record<'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT', RouteHandler<TParams>>>
) {
  const methodHandler = async (
    request: NextRequest,
    context: { params: Promise<TParams> }
  ): Promise<NextResponse> => {
    const method = request.method as keyof typeof handlers
    const handler = handlers[method]

    if (!handler) {
      return NextResponse.json(
        { error: `Method ${method} not allowed` },
        { status: 405, headers: { Allow: Object.keys(handlers).join(', ') } }
      )
    }

    return handler(request, context)
  }

  // Return object with all supported methods
  const result: Partial<Record<'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT', RouteHandler<TParams>>> = {}

  for (const method of Object.keys(handlers) as Array<keyof typeof handlers>) {
    result[method] = methodHandler
  }

  return result
}

// =====================================
// Common Validation Schemas
// =====================================

/**
 * Common pagination schema
 */
export const PaginationSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  orderBy: z.string().optional(),
  order: z.enum(['asc', 'desc']).default('desc')
})

/**
 * Common ID parameter schema
 */
export const IdParamSchema = z.object({
  id: z.string().cuid('Invalid ID format')
})

/**
 * Common bulk operation schema
 */
export const BulkIdsSchema = z.object({
  ids: z.array(z.string().cuid()).min(1).max(50)
})

/**
 * Common action schema for POST requests
 */
export const ActionSchema = z.object({
  action: z.string().min(1)
})

// =====================================
// Workspace-Specific Query Schemas
// =====================================

/**
 * Query parameters for workspace listing endpoints
 */
export const WorkspaceListQuerySchema = z.object({
  status: z.enum(['active', 'archived', 'all'], {
    message: 'Status must be "active", "archived", or "all"'
  }).default('active'),

  // Future expansion options
  limit: z.coerce.number().min(1).max(100).default(50).optional(),
  page: z.coerce.number().min(1).default(1).optional(),
  orderBy: z.enum(['name', 'updatedAt', 'createdAt']).default('updatedAt').optional(),
  order: z.enum(['asc', 'desc']).default('desc').optional(),
  search: z.string().min(1).max(100).optional() // For future search functionality
})

export type WorkspaceListQuery = z.infer<typeof WorkspaceListQuerySchema>

// =====================================
// Workspace Action Schemas
// =====================================

/**
 * Schema for workspace action requests (POST method)
 */
export const WorkspaceActionSchema = z.object({
  action: z.enum(['restore'], {
    message: 'Action must be "restore"'
  })
})

/**
 * Schema for workspace deletion query parameters
 */
export const WorkspaceDeletionQuerySchema = z.object({
  permanent: z.coerce.boolean().default(false)
})

export type WorkspaceActionRequest = z.infer<typeof WorkspaceActionSchema>
export type WorkspaceDeletionQuery = z.infer<typeof WorkspaceDeletionQuerySchema>
