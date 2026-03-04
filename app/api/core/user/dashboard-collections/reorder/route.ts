// @/app/api/core/user/dashboard-collections/reorder/route.ts

import { NextRequest } from 'next/server'
import {
  requireAuth,
  handleApiError
} from '@/utils/api/auth-helpers'
import {
  createSuccessResponse
} from '@/utils/api/request-helpers'
import {
  ReorderCollectionsSchema,
  type ReorderCollections
} from '@/schemas/dashboard-collections'
import { prisma } from '@/lib/prisma'
import { logger } from '@/utils/logging/logger'

// =====================================
// PATCH - Reorder user's dashboard collections
// =====================================
export async function PATCH(request: NextRequest) {
  try {
    const { userId } = await requireAuth('reorder dashboard collections')

    // Parse and validate the request body
    const body = await request.json()
    const validation = ReorderCollectionsSchema.safeParse(body)

    if (!validation.success) {
      logger.warn('Invalid collection reorder data', {
        userId,
        errors: validation.error.format()
      })

      return createSuccessResponse(
        {
          error: 'Invalid reorder data',
          details: validation.error.format()
        },
        400
      )
    }

    const { collectionOrders }: ReorderCollections = validation.data

    // Get user's collections to validate IDs
    const userCollections = await prisma.dashboardTagCollection.findMany({
      where: {
        userId
      },
      select: {
        id: true,
        name: true,
        isDefault: true
      }
    })

    const userCollectionIds = new Set(userCollections.map(c => c.id))

    // Validate that all collection IDs belong to the user
    const invalidCollectionIds = collectionOrders
      .map(order => order.id)
      .filter(id => !userCollectionIds.has(id))

    if (invalidCollectionIds.length > 0) {
      logger.warn('Invalid collection IDs in reorder request', {
        userId,
        invalidCollectionIds
      })
      return createSuccessResponse(
        {
          error: 'Some collections do not belong to this user',
          invalidCollectionIds
        },
        400
      )
    }

    // Check if we're trying to reorder fewer collections than the user has
    if (collectionOrders.length !== userCollections.length) {
      logger.warn('Incomplete collection reorder - missing collections', {
        userId,
        providedCount: collectionOrders.length,
        totalCount: userCollections.length
      })
      return createSuccessResponse(
        {
          error: 'All collections must be included in reorder operation',
          providedCount: collectionOrders.length,
          requiredCount: userCollections.length
        },
        400
      )
    }

    logger.info('Reordering dashboard collections', {
      userId,
      collectionCount: collectionOrders.length
    })

    // Update positions in a transaction
    const updatedCollections = await prisma.$transaction(async (tx) => {
      const updates = []

      for (const { id, position } of collectionOrders) {
        const updated = await tx.dashboardTagCollection.update({
          where: {
            id,
            userId // Ensure we only update user's own collections
          },
          data: {
            position
          },
          select: {
            id: true,
            name: true,
            position: true,
            isDefault: true
          }
        })

        updates.push(updated)
      }

      // Return collections ordered by new position
      return updates.sort((a, b) => a.position - b.position)
    })

    logger.success('Dashboard collections reordered successfully', {
      userId,
      reorderedCollectionCount: collectionOrders.length
    })

    return createSuccessResponse({
      message: 'Collections reordered successfully',
      collections: updatedCollections,
      reorderedCount: updatedCollections.length
    })

  } catch (error) {
    return handleApiError(error, 'Failed to reorder dashboard collections')
  }
}
