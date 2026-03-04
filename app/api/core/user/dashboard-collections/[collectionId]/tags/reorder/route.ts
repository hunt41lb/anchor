// @/app/api/core/user/dashboard-collections/[collectionId]/tags/reorder/route.ts

import { NextRequest } from 'next/server'
import {
  requireAuth,
  handleApiError
} from '@/utils/api/auth-helpers'
import {
  createSuccessResponse
} from '@/utils/api/request-helpers'
import {
  ReorderTagsInCollectionSchema,
  type ReorderTagsInCollection
} from '@/schemas/dashboard-collections'
import { prisma } from '@/lib/prisma'
import { logger } from '@/utils/logging/logger'

// =====================================
// PATCH - Reorder tags within a collection
// =====================================
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ collectionId: string }> }
) {
  try {
    const { userId } = await requireAuth('reorder collection tags')
    const { collectionId } = await params

    // Parse and validate the request body
    const body = await request.json()
    const validation = ReorderTagsInCollectionSchema.safeParse(body)

    if (!validation.success) {
      logger.warn('Invalid tag reorder data', {
        userId,
        collectionId,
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

    const { tagOrders }: ReorderTagsInCollection = validation.data

    // Verify collection belongs to user
    const collection = await prisma.dashboardTagCollection.findFirst({
      where: {
        id: collectionId,
        userId
      },
      select: {
        id: true,
        name: true,
        tags: {
          select: {
            tagId: true,
            id: true
          }
        }
      }
    })

    if (!collection) {
      logger.warn('Collection not found for tag reordering', { userId, collectionId })
      return createSuccessResponse(
        { error: 'Collection not found' },
        404
      )
    }

    // Validate that all tagIds belong to this collection
    const collectionTagIds = new Set(collection.tags.map(t => t.tagId))
    const invalidTagIds = tagOrders
      .map(order => order.tagId)
      .filter(tagId => !collectionTagIds.has(tagId))

    if (invalidTagIds.length > 0) {
      logger.warn('Invalid tag IDs in reorder request', {
        userId,
        collectionId,
        invalidTagIds
      })
      return createSuccessResponse(
        {
          error: 'Some tags do not belong to this collection',
          invalidTagIds
        },
        400
      )
    }

    logger.info('Reordering collection tags', {
      userId,
      collectionId,
      tagCount: tagOrders.length
    })

    // Update positions in a transaction
    const updatedTags = await prisma.$transaction(async (tx) => {
      const updates = []

      for (const { tagId, position } of tagOrders) {
        const updated = await tx.dashboardCollectionTag.updateMany({
          where: {
            collectionId,
            tagId
          },
          data: {
            position
          }
        })

        if (updated.count === 0) {
          throw new Error(`Failed to update position for tag ${tagId}`)
        }

        updates.push({ tagId, position })
      }

      // Fetch the updated collection with reordered tags
      const updatedCollection = await tx.dashboardTagCollection.findUnique({
        where: { id: collectionId },
        select: {
          tags: {
            select: {
              id: true,
              tagId: true,
              workspaceId: true,
              position: true,
              tag: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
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

      return updatedCollection?.tags || []
    })

    logger.success('Collection tags reordered successfully', {
      userId,
      collectionId,
      reorderedTagCount: tagOrders.length
    })

    return createSuccessResponse({
      message: 'Tags reordered successfully',
      reorderedTags: updatedTags,
      collection: {
        id: collection.id,
        name: collection.name
      }
    })

  } catch (error) {
    return handleApiError(error, 'Failed to reorder collection tags')
  }
}
