// @/app/api/core/workspaces/[workspaceSlug]/tags/reorder/route.ts

import { NextRequest } from 'next/server'
import { WorkspaceRole } from '@prisma/client'
import {
  requireAuth,
  handleApiError
} from '@/utils/api/auth-helpers'
import {
  validateRequest,
  createSuccessResponse
} from '@/utils/api/request-helpers'
import {
  requireExtendedWorkspaceAccess
} from '@/utils/api/workspaces'
import { ReorderTagsSchema } from '@/schemas/tag'
import { logger } from '@/utils/logging/logger'
import { prisma } from '@/lib/prisma'

// =====================================
// POST - Batch reorder tags
// =====================================
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('reorder tags')
    const { workspaceSlug } = await params

    // Validate request body
    const data = await validateRequest(request, ReorderTagsSchema)

    logger.info('Reordering tags', {
      workspaceSlug,
      userId,
      tagsToReorder: data.tagOrders.length
    })

    // Require workspace access (WRITE permission)
    const { workspace } = await requireExtendedWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.WRITE
    )

    // Verify all tags exist and belong to this workspace
    const tagIds = data.tagOrders.map(t => t.id)
    const existingTags = await prisma.tag.findMany({
      where: {
        id: { in: tagIds },
        workspaceId: workspace.id
      },
      select: {
        id: true,
        slug: true,
        name: true,
        parentId: true,
        position: true
      }
    })

    // Check if all tags were found
    if (existingTags.length !== tagIds.length) {
      const foundIds = new Set(existingTags.map(t => t.id))
      const missingIds = tagIds.filter(id => !foundIds.has(id))

      logger.warn('Some tags not found for reordering', {
        workspaceSlug,
        userId,
        missingIds
      })

      throw new Error(`Tags not found: ${missingIds.join(', ')}`)
    }

    // Group tags by parentId to ensure we're only reordering siblings
    const tagsByParent = new Map<string | null, typeof existingTags>()
    for (const tag of existingTags) {
      const parentId = tag.parentId
      if (!tagsByParent.has(parentId)) {
        tagsByParent.set(parentId, [])
      }
      tagsByParent.get(parentId)!.push(tag)
    }

    // Verify all tags have the same parent (are siblings)
    if (tagsByParent.size > 1) {
      logger.warn('Attempted to reorder tags with different parents', {
        workspaceSlug,
        userId,
        parentGroups: Array.from(tagsByParent.keys())
      })

      throw new Error('Cannot reorder tags with different parents. All tags must be siblings.')
    }

    // Get the parent ID (will be the same for all tags, or null for root tags)
    const parentId = existingTags[0].parentId

    // Perform the reordering in a transaction
    const updatedTags = await prisma.$transaction(async (tx) => {
      const updates = []

      // Update each tag's position
      for (const orderUpdate of data.tagOrders) {
        const update = await tx.tag.update({
          where: {
            id: orderUpdate.id,
            workspaceId: workspace.id // Extra safety check
          },
          data: {
            position: orderUpdate.position
          },
          select: {
            id: true,
            slug: true,
            name: true,
            position: true,
            parentId: true
          }
        })
        updates.push(update)
      }

      return updates
    })

    logger.success('Tags reordered successfully', {
      userId,
      workspaceId: workspace.id,
      workspaceSlug,
      parentId,
      reorderedCount: updatedTags.length,
      tagIds: updatedTags.map(t => t.id)
    })

    // Return the updated tags
    return createSuccessResponse({
      tags: updatedTags.map(tag => ({
        id: tag.id,
        slug: tag.slug,
        name: tag.name,
        position: tag.position,
        parentId: tag.parentId
      })),
      message: `Successfully reordered ${updatedTags.length} tags`,
      meta: {
        workspaceId: workspace.id,
        parentId,
        totalReordered: updatedTags.length
      }
    })

  } catch (error) {
    return handleApiError(error, 'Failed to reorder tags')
  }
}
