// @/app/api/core/user/dashboard-collections/[collectionId]/visibility/route.ts

import { NextRequest } from 'next/server'
import {
  requireAuth,
  handleApiError
} from '@/utils/api/auth-helpers'
import {
  createSuccessResponse
} from '@/utils/api/request-helpers'
import {
  ToggleCollectionVisibilitySchema,
  type ToggleCollectionVisibility
} from '@/schemas/dashboard-collections'
import { prisma } from '@/lib/prisma'
import { logger } from '@/utils/logging/logger'

// =====================================
// PATCH - Toggle collection visibility
// =====================================
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ collectionId: string }> }
) {
  try {
    const { userId } = await requireAuth('toggle collection visibility')
    const { collectionId } = await params

    // Parse and validate the request body
    const body = await request.json()
    const validation = ToggleCollectionVisibilitySchema.safeParse(body)

    if (!validation.success) {
      logger.warn('Invalid visibility toggle data', {
        userId,
        collectionId,
        errors: validation.error.format()
      })

      return createSuccessResponse(
        {
          error: 'Invalid visibility data',
          details: validation.error.format()
        },
        400
      )
    }

    const { isVisible }: ToggleCollectionVisibility = validation.data

    // Check if collection exists and belongs to user
    const existingCollection = await prisma.dashboardTagCollection.findFirst({
      where: {
        id: collectionId,
        userId
      },
      select: {
        id: true,
        name: true,
        isVisible: true,
        isDefault: true
      }
    })

    if (!existingCollection) {
      logger.warn('Collection not found for visibility toggle', { userId, collectionId })
      return createSuccessResponse(
        { error: 'Collection not found' },
        404
      )
    }

    // Check if visibility is already in the desired state
    if (existingCollection.isVisible === isVisible) {
      logger.info('Collection visibility already in desired state', {
        userId,
        collectionId,
        isVisible
      })
      return createSuccessResponse({
        message: 'Collection visibility unchanged',
        collection: {
          id: existingCollection.id,
          name: existingCollection.name,
          isVisible: existingCollection.isVisible
        }
      })
    }

    logger.info('Toggling collection visibility', {
      userId,
      collectionId,
      from: existingCollection.isVisible,
      to: isVisible,
      collectionName: existingCollection.name
    })

    // Update visibility
    const updatedCollection = await prisma.dashboardTagCollection.update({
      where: {
        id: collectionId
      },
      data: {
        isVisible
      },
      select: {
        id: true,
        name: true,
        color: true,
        icon: true,
        position: true,
        isDefault: true,
        isVisible: true,
        updatedAt: true
      }
    })

    const action = isVisible ? 'shown' : 'hidden'

    logger.success(`Collection ${action} successfully`, {
      userId,
      collectionId,
      collectionName: updatedCollection.name,
      isVisible
    })

    return createSuccessResponse({
      message: `Collection ${action} successfully`,
      collection: updatedCollection
    })

  } catch (error) {
    return handleApiError(error, 'Failed to toggle collection visibility')
  }
}
