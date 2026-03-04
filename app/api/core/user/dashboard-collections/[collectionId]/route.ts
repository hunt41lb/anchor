// @/app/api/core/user/dashboard-collections/[collectionId]/route.ts

import { NextRequest } from 'next/server'
import {
  requireAuth,
  handleApiError
} from '@/utils/api/auth-helpers'
import {
  createSuccessResponse
} from '@/utils/api/request-helpers'
import {
  UpdateDashboardCollectionSchema,
  isSystemCollection,
  type UpdateDashboardCollection
} from '@/schemas/dashboard-collections'
import { prisma } from '@/lib/prisma'
import { logger } from '@/utils/logging/logger'

// =====================================
// GET - Get specific dashboard collection
// =====================================
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ collectionId: string }> }
) {
  try {
    const { userId } = await requireAuth('get dashboard collection')
    const { collectionId } = await params

    logger.info('Fetching dashboard collection', { userId, collectionId })

    const collection = await prisma.dashboardTagCollection.findFirst({
      where: {
        id: collectionId,
        userId
      },
      select: {
        id: true,
        name: true,
        color: true,
        icon: true,
        position: true,
        isDefault: true,
        isVisible: true,
        createdAt: true,
        updatedAt: true,
        tags: {
          select: {
            id: true,
            tagId: true,
            workspaceId: true,
            position: true,
            createdAt: true,
            tag: {
              select: {
                id: true,
                name: true,
                        color: true,
                depth: true
              }
            },
            workspace: {
              select: {
                id: true,
                name: true,
                slug: true
              }
            }
          },
          orderBy: {
            position: 'asc'
          }
        }
      }
    })

    if (!collection) {
      logger.warn('Dashboard collection not found', { userId, collectionId })
      return createSuccessResponse(
        { error: 'Collection not found' },
        404
      )
    }

    logger.success('Dashboard collection retrieved successfully', {
      userId,
      collectionId,
      collectionName: collection.name,
      tagCount: collection.tags.length
    })

    return createSuccessResponse({
      collection
    })

  } catch (error) {
    return handleApiError(error, 'Failed to fetch dashboard collection')
  }
}

// =====================================
// PATCH - Update dashboard collection
// =====================================
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ collectionId: string }> }
) {
  try {
    const { userId } = await requireAuth('update dashboard collection')
    const { collectionId } = await params

    // Parse and validate the request body
    const body = await request.json()
    const validation = UpdateDashboardCollectionSchema.safeParse(body)

    if (!validation.success) {
      logger.warn('Invalid dashboard collection update data', {
        userId,
        collectionId,
        errors: validation.error.format()
      })

      return createSuccessResponse(
        {
          error: 'Invalid update data',
          details: validation.error.format()
        },
        400
      )
    }

    const updateData: UpdateDashboardCollection = validation.data

    // Check if collection exists and belongs to user
    const existingCollection = await prisma.dashboardTagCollection.findFirst({
      where: {
        id: collectionId,
        userId
      },
      select: {
        id: true,
        isDefault: true
      }
    })

    if (!existingCollection) {
      logger.warn('Dashboard collection not found for update', { userId, collectionId })
      return createSuccessResponse(
        { error: 'Collection not found' },
        404
      )
    }

    // Prevent updating system collections beyond visibility
    if (existingCollection.isDefault && updateData.name) {
      logger.warn('Attempt to update system collection properties', {
        userId,
        collectionId
      })
      return createSuccessResponse(
        { error: 'Cannot modify name of system collections' },
        403
      )
    }

    // Check if new name conflicts with existing collections
    if (updateData.name) {
      const nameConflict = await prisma.dashboardTagCollection.findFirst({
        where: {
          userId,
          name: updateData.name,
          NOT: {
            id: collectionId
          }
        },
        select: { id: true }
      })

      if (nameConflict) {
        logger.warn('Collection name already exists during update', { userId, name: updateData.name, collectionId })
        return createSuccessResponse(
          {
            error: 'Collection name already exists'
          },
          409
        )
      }
    }

    logger.info('Updating dashboard collection', {
      userId,
      collectionId,
      updates: Object.keys(updateData)
    })

    // Perform the update
    const updatedCollection = await prisma.dashboardTagCollection.update({
      where: {
        id: collectionId
      },
      data: {
        ...(updateData.name && { name: updateData.name }),
        ...(updateData.color !== undefined && { color: updateData.color }),
        ...(updateData.icon !== undefined && { icon: updateData.icon }),
        ...(updateData.position !== undefined && { position: updateData.position }),
        ...(updateData.isVisible !== undefined && { isVisible: updateData.isVisible })
      },
      select: {
        id: true,
        name: true,
        color: true,
        icon: true,
        position: true,
        isDefault: true,
        isVisible: true,
        createdAt: true,
        updatedAt: true,
        tags: {
          select: {
            id: true,
            tagId: true,
            workspaceId: true,
            position: true,
            createdAt: true,
            tag: {
              select: {
                id: true,
                name: true,
                        color: true,
                depth: true
              }
            },
            workspace: {
              select: {
                id: true,
                name: true,
                slug: true
              }
            }
          },
          orderBy: {
            position: 'asc'
          }
        }
      }
    })

    logger.success('Dashboard collection updated successfully', {
      userId,
      collectionId,
      collectionName: updatedCollection.name,
      updatedFields: Object.keys(updateData)
    })

    return createSuccessResponse({
      message: 'Collection updated successfully',
      collection: updatedCollection
    })

  } catch (error) {
    return handleApiError(error, 'Failed to update dashboard collection')
  }
}

// =====================================
// DELETE - Delete dashboard collection
// =====================================
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ collectionId: string }> }
) {
  try {
    const { userId } = await requireAuth('delete dashboard collection')
    const { collectionId } = await params

    // Check if collection exists and belongs to user
    const existingCollection = await prisma.dashboardTagCollection.findFirst({
      where: {
        id: collectionId,
        userId
      },
      select: {
        id: true,
        name: true,
        isDefault: true
      }
    })

    if (!existingCollection) {
      logger.warn('Dashboard collection not found for deletion', { userId, collectionId })
      return createSuccessResponse(
        { error: 'Collection not found' },
        404
      )
    }

    // Prevent deletion of system collections (unless explicitly allowed)
    if (existingCollection.isDefault && !isSystemCollection(existingCollection.name)) {
      logger.warn('Attempt to delete system collection', {
        userId,
        collectionId,
        name: existingCollection.name
      })
      return createSuccessResponse(
        { error: 'Cannot delete system collections' },
        403
      )
    }

    logger.info('Deleting dashboard collection', {
      userId,
      collectionId,
      collectionName: existingCollection.name
    })

    // Delete collection (cascade will handle collection tags)
    await prisma.dashboardTagCollection.delete({
      where: {
        id: collectionId
      }
    })

    logger.success('Dashboard collection deleted successfully', {
      userId,
      collectionId,
      collectionName: existingCollection.name
    })

    return createSuccessResponse({
      message: 'Collection deleted successfully',
      deletedCollection: {
        id: existingCollection.id,
        name: existingCollection.name
      }
    })

  } catch (error) {
    return handleApiError(error, 'Failed to delete dashboard collection')
  }
}
