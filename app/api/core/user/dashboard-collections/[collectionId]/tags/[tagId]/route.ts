// @/app/api/core/user/dashboard-collections/[collectionId]/tags/[tagId]/route.ts

import { NextRequest } from 'next/server'
import {
  requireAuth,
  handleApiError
} from '@/utils/api/auth-helpers'
import {
  createSuccessResponse
} from '@/utils/api/request-helpers'
import { prisma } from '@/lib/prisma'
import { logger } from '@/utils/logging/logger'

// =====================================
// DELETE - Remove specific tag from collection
// =====================================
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ collectionId: string; tagId: string }> }
) {
  try {
    const { userId } = await requireAuth('remove tag from collection')
    const { collectionId, tagId } = await params

    // Verify collection belongs to user
    const collection = await prisma.dashboardTagCollection.findFirst({
      where: {
        id: collectionId,
        userId
      },
      select: { id: true, name: true }
    })

    if (!collection) {
      logger.warn('Collection not found for tag removal', { userId, collectionId })
      return createSuccessResponse(
        { error: 'Collection not found' },
        404
      )
    }

    // Find the specific collection tag
    const collectionTag = await prisma.dashboardCollectionTag.findFirst({
      where: {
        collectionId,
        tagId
      },
      select: {
        id: true,
        tag: {
          select: {
            id: true,
            name: true,
            slug: true
          }
        },
        workspace: {
          select: {
            id: true,
            name: true,
            slug: true
          }
        }
      }
    })

    if (!collectionTag) {
      logger.warn('Tag not found in collection', { userId, collectionId, tagId })
      return createSuccessResponse(
        { error: 'Tag not found in this collection' },
        404
      )
    }

    logger.info('Removing tag from collection', {
      userId,
      collectionId,
      tagId,
      tagName: collectionTag.tag.name
    })

    // Remove the tag from collection
    await prisma.dashboardCollectionTag.delete({
      where: {
        id: collectionTag.id
      }
    })

    logger.success('Tag removed from collection successfully', {
      userId,
      collectionId,
      tagId,
      tagName: collectionTag.tag.name
    })

    return createSuccessResponse({
      message: 'Tag removed from collection successfully',
      removedTag: {
        id: collectionTag.tag.id,
        name: collectionTag.tag.name,
        slug: collectionTag.tag.slug
      },
      workspace: collectionTag.workspace,
      collection: {
        id: collection.id,
        name: collection.name
      }
    })

  } catch (error) {
    return handleApiError(error, 'Failed to remove tag from collection')
  }
}
