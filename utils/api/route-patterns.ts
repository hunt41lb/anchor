// @/utils/api/route-patterns.ts

import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAuth, handleApiError } from './auth-helpers'
import { validateRequest, createSuccessResponse, createMethodHandler } from './request-helpers'

// =====================================
// Common Route Patterns & Templates
// =====================================

/**
 * Template for CRUD + Actions route pattern
 * Useful for resources that need both standard CRUD and custom actions
 *
 * @example
 * ```typescript
 * export const { GET, POST, PATCH, DELETE } = createCrudWithActionsRoute({
 *   resource: 'invite',
 *   getHandler: async (id, userId) => { ... },
 *   updateHandler: async (id, data, userId) => { ... },
 *   deleteHandler: async (id, userId) => { ... },
 *   actions: {
 *     accept: async (id, userId, data) => { ... },
 *     resend: async (id, userId, data) => { ... }
 *   },
 *   schemas: {
 *     update: UpdateSchema,
 *     actions: ActionsSchema
 *   }
 * })
 * ```
 */
export function createCrudWithActionsRoute<
  TResource = unknown,
  TUpdateData = unknown,
  TActionData = unknown
>(config: {
  resource: string
  getHandler: (id: string, userId: string) => Promise<TResource>
  updateHandler?: (id: string, data: TUpdateData, userId: string) => Promise<TResource>
  deleteHandler?: (id: string, userId: string) => Promise<void>
  actions?: Record<string, (id: string, userId: string, data?: TActionData) => Promise<unknown>>
  schemas?: {
    update?: z.ZodSchema<TUpdateData>
    actions?: z.ZodSchema<TActionData & { action: string }>
  }
  authContext?: string
}) {
  return createMethodHandler<{ id: string }>({
    // GET - Retrieve resource
    GET: async (request, { params }) => {
      try {
        const { userId } = await requireAuth(config.authContext)
        const { id } = await params

        const resource = await config.getHandler(id, userId)

        return createSuccessResponse({ [config.resource]: resource })
      } catch (error) {
        return handleApiError(error, `Failed to get ${config.resource}`)
      }
    },

    // PATCH - Update resource
    ...(config.updateHandler && config.schemas?.update ? {
      PATCH: async (request, { params }) => {
        try {
          const { userId } = await requireAuth(config.authContext)
          const { id } = await params

          if (!config.schemas?.update) {
            return NextResponse.json(
              { error: 'Update schema not configured' },
              { status: 500 }
            )
          }

          const data = await validateRequest(request, config.schemas.update)
          const resource = await config.updateHandler!(id, data, userId)

          return createSuccessResponse({
            message: `${config.resource} updated successfully`,
            [config.resource]: resource
          })
        } catch (error) {
          return handleApiError(error, `Failed to update ${config.resource}`)
        }
      }
    } : {}),

    // DELETE - Remove resource
    ...(config.deleteHandler ? {
      DELETE: async (request, { params }) => {
        try {
          const { userId } = await requireAuth(config.authContext)
          const { id } = await params

          await config.deleteHandler!(id, userId)

          return createSuccessResponse({
            message: `${config.resource} deleted successfully`
          })
        } catch (error) {
          return handleApiError(error, `Failed to delete ${config.resource}`)
        }
      }
    } : {}),

    // POST - Custom actions
    ...(config.actions && config.schemas?.actions ? {
      POST: async (request, { params }) => {
        try {
          const { userId } = await requireAuth(config.authContext)
          const { id } = await params

          if (!config.schemas?.actions) {
            return NextResponse.json(
              { error: 'Actions schema not configured' },
              { status: 500 }
            )
          }

          const data = await validateRequest(request, config.schemas.actions)
          const { action, ...actionData } = data

          if (!config.actions) {
            return NextResponse.json(
              { error: 'Actions not configured' },
              { status: 500 }
            )
          }

          const actionHandler = config.actions[action]
          if (!actionHandler) {
            return NextResponse.json(
              { error: `Invalid action: ${action}` },
              { status: 400 }
            )
          }

          const result = await actionHandler(id, userId, actionData as TActionData)

          return createSuccessResponse({
            message: `${action} completed successfully`,
            ...(result && typeof result === 'object' ? result : { result })
          })
        } catch (error) {
          return handleApiError(error, `Failed to process ${config.resource} action`)
        }
      }
    } : {})
  })
}

/**
 * Template for collection routes (workspace members, invites, etc.)
 * Handles listing, creating, and bulk operations
 */
export function createCollectionRoute<
  TItem = unknown,
  TCreateData = unknown,
  TBulkData = unknown,
  TQuery = unknown
>(config: {
  resource: string
  listHandler: (parentId: string, userId: string, query?: TQuery) => Promise<TItem[]>
  createHandler?: (parentId: string, data: TCreateData, userId: string) => Promise<TItem>
  bulkOperations?: {
    delete?: (parentId: string, data: TBulkData, userId: string) => Promise<void>
    update?: (parentId: string, data: TBulkData, userId: string) => Promise<TItem[]>
  }
  schemas?: {
    create?: z.ZodSchema<TCreateData>
    bulk?: z.ZodSchema<TBulkData>
    query?: z.ZodSchema<TQuery>
  }
  authContext?: string
}) {
  return createMethodHandler<{ parentId: string }>({
    // GET - List items
    GET: async (request, { params }) => {
      try {
        const { userId } = await requireAuth(config.authContext)
        const { parentId } = await params

        let query: TQuery | undefined
        if (config.schemas?.query) {
          const { searchParams } = request.nextUrl
          const queryParams = Object.fromEntries(searchParams.entries())
          query = config.schemas.query.parse(queryParams)
        }

        const items = await config.listHandler(parentId, userId, query)

        return createSuccessResponse({ [config.resource]: items })
      } catch (error) {
        return handleApiError(error, `Failed to list ${config.resource}`)
      }
    },

    // POST - Create new item
    ...(config.createHandler && config.schemas?.create ? {
      POST: async (request, { params }) => {
        try {
          const { userId } = await requireAuth(config.authContext)
          const { parentId } = await params

          if (!config.schemas?.create) {
            return NextResponse.json(
              { error: 'Create schema not configured' },
              { status: 500 }
            )
          }

          const data = await validateRequest(request, config.schemas.create)
          const item = await config.createHandler!(parentId, data, userId)

          return createSuccessResponse({
            message: `${config.resource} created successfully`,
            [config.resource.slice(0, -1)]: item // Remove 's' for singular
          }, 201)
        } catch (error) {
          return handleApiError(error, `Failed to create ${config.resource}`)
        }
      }
    } : {}),

    // PATCH - Bulk update
    ...(config.bulkOperations?.update && config.schemas?.bulk ? {
      PATCH: async (request, { params }) => {
        try {
          const { userId } = await requireAuth(config.authContext)
          const { parentId } = await params

          if (!config.schemas?.bulk) {
            return NextResponse.json(
              { error: 'Bulk schema not configured' },
              { status: 500 }
            )
          }

          if (!config.bulkOperations?.update) {
            return NextResponse.json(
              { error: 'Bulk update not configured' },
              { status: 500 }
            )
          }

          const data = await validateRequest(request, config.schemas.bulk)
          const items = await config.bulkOperations.update(parentId, data, userId)

          return createSuccessResponse({
            message: `${config.resource} updated successfully`,
            [config.resource]: items
          })
        } catch (error) {
          return handleApiError(error, `Failed to bulk update ${config.resource}`)
        }
      }
    } : {}),

    // DELETE - Bulk delete
    ...(config.bulkOperations?.delete && config.schemas?.bulk ? {
      DELETE: async (request, { params }) => {
        try {
          const { userId } = await requireAuth(config.authContext)
          const { parentId } = await params

          if (!config.schemas?.bulk) {
            return NextResponse.json(
              { error: 'Bulk schema not configured' },
              { status: 500 }
            )
          }

          if (!config.bulkOperations?.delete) {
            return NextResponse.json(
              { error: 'Bulk delete not configured' },
              { status: 500 }
            )
          }

          const data = await validateRequest(request, config.schemas.bulk)
          await config.bulkOperations.delete(parentId, data, userId)

          return createSuccessResponse({
            message: `${config.resource} deleted successfully`
          })
        } catch (error) {
          return handleApiError(error, `Failed to bulk delete ${config.resource}`)
        }
      }
    } : {})
  })
}

// =====================================
// Example Usage Templates
// =====================================

// Example: Consolidated invite route using the pattern
/*
const InviteActionSchema = z.object({
  action: z.enum(['accept', 'resend'])
})

export const { GET, PATCH, DELETE, POST } = createCrudWithActionsRoute({
  resource: 'invite',
  getHandler: getInviteById,
  deleteHandler: declineWorkspaceInvite,
  actions: {
    accept: acceptWorkspaceInvite,
    resend: resendWorkspaceInvite
  },
  schemas: {
    actions: InviteActionSchema
  },
  authContext: 'workspace invite management'
})
*/

// Example: Workspace members collection route
/*
const CreateMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(['READ', 'write', 'admin'])
})

const BulkMembersSchema = z.object({
  memberIds: z.array(z.string())
})

export const { GET, POST, DELETE } = createCollectionRoute({
  resource: 'members',
  listHandler: getWorkspaceMembers,
  createHandler: addWorkspaceMember,
  bulkOperations: {
    delete: bulkRemoveMembers
  },
  schemas: {
    create: CreateMemberSchema,
    bulk: BulkMembersSchema
  },
  authContext: 'workspace member management'
})
*/
