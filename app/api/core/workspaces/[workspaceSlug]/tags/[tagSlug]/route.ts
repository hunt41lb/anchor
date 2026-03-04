// @/app/api/core/workspaces/[workspaceSlug]/tags/[tagSlug]/route.ts

import { NextRequest } from 'next/server'
import { WorkspaceRole } from '@prisma/client'
import {
  requireAuth,
  handleApiError
} from '@/utils/api/auth-helpers'
import {
  validateRequest,
  validateQueryParams,
  createSuccessResponse
} from '@/utils/api/request-helpers'
import {
  requireExtendedWorkspaceAccess
} from '@/utils/api/workspaces'
import {
  UpdateTagSchema
} from '@/schemas/tag'
import {
  createTagRelationship,
  removeTagRelationship
} from '@/utils/api/tags/multi-parent-helpers'
import {
  getTagBySlug,
  tagSlugExists,
  validateTagMove,
  moveTagToParent,
  deleteTagWithChildren,
  TagDetailQuerySchema,
  type TransformedTag
} from '@/utils/api/tags'
import { logger } from '@/utils/logging/logger'
import { prisma } from '@/lib/prisma'

// =====================================
// GET - Get specific tag details
// =====================================
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string; tagSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('get tag details')
    const { workspaceSlug, tagSlug } = await params

    // Validate query parameters
    const query = await validateQueryParams(request, TagDetailQuerySchema)
    const { includeUsage, includeChildren, includeParent, usageEntityType } = query

    logger.info('Fetching tag details', {
      workspaceSlug,
      tagSlug,
      userId,
      query
    })

    // Require workspace access (READ permission)
    const { workspace } = await requireExtendedWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.READ
    )

    // Get tag with details using helper
    const tag = await getTagBySlug(workspace.id, tagSlug, {
      includeUsage,
      includeChildren,
      includeParent,
      usageEntityType
    })

    if (!tag) {
      logger.warn('Tag not found', { workspaceSlug, tagSlug, userId })
      throw new Error('Tag not found')
    }

    // Transform response
    const response: TransformedTag = {
      id: tag.id,
      slug: tag.slug,
      name: tag.name,
      color: tag.color,
      position: tag.position,
      depth: tag.depth,
      isDefault: tag.isDefault,
      isAutoCreated: tag.isAutoCreated,
      createdAt: tag.createdAt.toISOString(),
      updatedAt: tag.updatedAt.toISOString(),
      parent: tag.parent,
      parentRelations: tag.parentRelations?.map(rel => ({
        parent: {
          id: rel.parent.id,
          slug: rel.parent.slug,
          name: rel.parent.name,
          color: rel.parent.color,
        }
      })),
      children: tag.children?.map((child) => ({
        id: child.id,
        slug: child.slug,
        name: child.name,
        color: child.color,
        position: child.position,
        depth: child.depth,
        usageCount: includeUsage ? child._count?.tagUsages : undefined,
      })),
      usageCount: includeUsage ? tag._count.tagUsages : undefined,
      childrenCount: tag._count.children,
      ...(includeUsage && {
        usages: tag.tagUsages?.map((usage) => ({
          id: usage.id,
          entityType: usage.entityType,
          entityId: usage.entityId,
          createdAt: usage.createdAt.toISOString(),
        })),
        totalUsages: tag._count.tagUsages || tag.tagUsages?.length || 0,
      })
    }

    logger.success('Tag details retrieved successfully', {
      userId,
      workspaceId: workspace.id,
      workspaceSlug,
      tagId: tag.id,
      tagSlug,
      includeUsage,
      usageCount: includeUsage ? (tag._count.tagUsages || 0) : 0
    })

    return createSuccessResponse({
      tag: response,
      meta: {
        workspaceId: workspace.id,
        options: { includeUsage, includeChildren, includeParent, usageEntityType }
      }
    })

  } catch (error) {
    return handleApiError(error, 'Failed to fetch tag details')
  }
}

// =====================================
// PATCH - Update tag
// =====================================
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string; tagSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('update tag')
    const { workspaceSlug, tagSlug } = await params

    // Validate request body
    const data = await validateRequest(request, UpdateTagSchema)

    logger.info('Updating tag', {
      workspaceSlug,
      tagSlug,
      userId,
      updateData: Object.keys(data)
    })

    // Require workspace access (WRITE permission)
    const { workspace } = await requireExtendedWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.WRITE
    )

    // Get existing tag
    const existingTag = await getTagBySlug(workspace.id, tagSlug, {
      includeChildren: false,
      includeParent: true,
      includeUsage: false
    })

    if (!existingTag) {
      logger.warn('Tag not found for update', { workspaceSlug, tagSlug, userId })
      throw new Error('Tag not found')
    }

    // Handle multiple parent relationships
    if (data.parentIds !== undefined) {
      // Get current parent relationships
      const currentRelationships = await prisma.tagRelationship.findMany({
        where: { childId: existingTag.id },
        select: { parentId: true }
      })
      const currentParentIds = currentRelationships.map(r => r.parentId)

      // Also include legacy parent if exists
      if (existingTag.parentId && !currentParentIds.includes(existingTag.parentId)) {
        currentParentIds.push(existingTag.parentId)
      }

      // Find parents to add and remove
      const newParentIds = data.parentIds || []
      const parentsToAdd = newParentIds.filter(id => !currentParentIds.includes(id))
      const parentsToRemove = currentParentIds.filter(id => !newParentIds.includes(id))

      // Validate all new parent relationships
      for (const parentId of parentsToAdd) {
        const validation = await validateTagMove(existingTag.id, parentId, workspace.id)
        if (!validation.valid) {
          logger.warn('Tag parent validation failed', {
            workspaceSlug,
            tagSlug,
            parentId,
            reason: validation.reason,
            userId
          })
          throw new Error(validation.reason || 'Invalid parent relationship')
        }
      }

      // Remove old relationships
      for (const parentId of parentsToRemove) {
        // Try to remove from tagRelationship table (handles the case where relationship doesn't exist)
        await removeTagRelationship(parentId, existingTag.id)

        // If this was the legacy parent, clear it
        if (existingTag.parentId === parentId) {
          await prisma.tag.update({
            where: { id: existingTag.id },
            data: { parentId: null }
          })
          // Update our in-memory reference
          existingTag.parentId = null
        }
      }

      // Add new relationships
      for (const parentId of parentsToAdd) {
        await createTagRelationship(parentId, existingTag.id)
      }

      // Update the primary parent (for backward compatibility)
      // Use the first parent ID if available, otherwise null
      if (newParentIds.length > 0) {
        await prisma.tag.update({
          where: { id: existingTag.id },
          data: { parentId: newParentIds[0] }
        })
      } else {
        await prisma.tag.update({
          where: { id: existingTag.id },
          data: { parentId: null }
        })
      }
    } else if (data.parentId !== undefined && data.parentId !== existingTag.parentId) {
      // Legacy single parent change
      const validation = await validateTagMove(existingTag.id, data.parentId, workspace.id)
      if (!validation.valid) {
        logger.warn('Tag move validation failed', {
          workspaceSlug,
          tagSlug,
          newParentId: data.parentId,
          reason: validation.reason,
          userId
        })
        throw new Error(validation.reason || 'Invalid tag move')
      }

      // Use helper to move tag and update all depths
      await moveTagToParent(existingTag.id, data.parentId, workspace.id)
    }

    // Prepare update data for other fields
    const updateData: Partial<{
      name: string
      slug: string
      color: string
      position: number
      isDefault: boolean
      isAutoCreated: boolean
    }> = {}

    // Handle name update
    if (data.name !== undefined) {
      updateData.name = data.name
    }

    // Handle slug update
    if (data.slug !== undefined && data.slug !== existingTag.slug) {
      // Use the tag's current parent for scoped uniqueness check
      const slugExists = await tagSlugExists(workspace.id, data.slug, existingTag.id, existingTag.parentId)
      if (slugExists) {
        logger.warn('Tag slug already exists in parent scope', {
          workspaceSlug,
          tagSlug,
          newSlug: data.slug,
          parentId: existingTag.parentId,
          userId
        })
        const parentScope = existingTag.parentId ? 'under the same parent tag' : 'at the top level'
        throw new Error(`A tag with this name already exists ${parentScope}`)
      }
      updateData.slug = data.slug
    }

    // Handle other updates
    if (data.color !== undefined) updateData.color = data.color
    if (data.position !== undefined) updateData.position = data.position
    if (data.isDefault !== undefined) updateData.isDefault = data.isDefault
    if (data.isAutoCreated !== undefined) updateData.isAutoCreated = data.isAutoCreated

    // Perform update if there are fields to update
    let updatedTag
    if (Object.keys(updateData).length > 0 || data.parentId !== undefined) {
      updatedTag = await prisma.tag.update({
        where: { id: existingTag.id },
        data: updateData,
        include: {
          parent: {
            select: {
              id: true,
              slug: true,
              name: true,
              color: true,
              depth: true,
            }
          },
          parentRelations: {
            select: {
              parent: {
                select: {
                  id: true,
                  slug: true,
                  name: true,
                  color: true,
                  depth: true,
                }
              }
            }
          },
          _count: {
            select: {
              children: true,
              tagUsages: true,
            }
          }
        }
      })
    } else {
      // No changes, return existing tag
      updatedTag = await prisma.tag.findUnique({
        where: { id: existingTag.id },
        include: {
          parent: {
            select: {
              id: true,
              slug: true,
              name: true,
              color: true,
              depth: true,
            }
          },
          parentRelations: {
            select: {
              parent: {
                select: {
                  id: true,
                  slug: true,
                  name: true,
                  color: true,
                  depth: true,
                }
              }
            }
          },
          _count: {
            select: {
              children: true,
              tagUsages: true,
            }
          }
        }
      })
    }

    logger.success('Tag updated successfully', {
      userId,
      workspaceId: workspace.id,
      workspaceSlug,
      tagId: updatedTag!.id,
      tagSlug: updatedTag!.slug,
      updatedFields: Object.keys(data)
    })

    // Return updated tag
    return createSuccessResponse({
      tag: {
        id: updatedTag!.id,
        slug: updatedTag!.slug,
        name: updatedTag!.name,
        color: updatedTag!.color,
        position: updatedTag!.position,
        depth: updatedTag!.depth,
        isDefault: updatedTag!.isDefault,
        isAutoCreated: updatedTag!.isAutoCreated,
        createdAt: updatedTag!.createdAt.toISOString(),
        updatedAt: updatedTag!.updatedAt.toISOString(),
        parent: updatedTag!.parent,
        parentRelations: updatedTag!.parentRelations?.map(rel => ({
          parent: {
            id: rel.parent.id,
            slug: rel.parent.slug,
            name: rel.parent.name,
            color: rel.parent.color,
          }
        })),
        childrenCount: updatedTag!._count.children,
        usageCount: updatedTag!._count.tagUsages,
      },
      message: 'Tag updated successfully'
    })

  } catch (error) {
    return handleApiError(error, 'Failed to update tag')
  }
}

// =====================================
// DELETE - Delete tag
// =====================================
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string; tagSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('delete tag')
    const { workspaceSlug, tagSlug } = await params

    // Check for optional query parameters
    const url = new URL(request.url)
    const handleChildren = (url.searchParams.get('handleChildren') as 'move' | 'delete' | 'orphan') || 'move'
    const handleAutoTagRules = (url.searchParams.get('handleAutoTagRules') as 'delete' | 'reassign') || 'delete'
    const reassignToTagId = url.searchParams.get('reassignToTagId') || undefined

    logger.info('Deleting tag', {
      workspaceSlug,
      tagSlug,
      userId,
      handleChildren,
      handleAutoTagRules,
      reassignToTagId
    })

    // Require workspace access (WRITE permission)
    const { workspace } = await requireExtendedWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.WRITE
    )

    // Get tag to check if it exists
    const tag = await getTagBySlug(workspace.id, tagSlug, {
      includeChildren: false,
      includeParent: false,
      includeUsage: false
    })

    if (!tag) {
      logger.warn('Tag not found for deletion', { workspaceSlug, tagSlug, userId })
      throw new Error('Tag not found')
    }

    // Use helper to delete tag with proper child handling
    const { deletedCount, childrenHandled } = await deleteTagWithChildren(
      tag.id,
      workspace.id,
      handleChildren,
      handleAutoTagRules,
      reassignToTagId
    )

    logger.success('Tag deleted successfully', {
      userId,
      workspaceId: workspace.id,
      workspaceSlug,
      tagId: tag.id,
      tagSlug,
      handleChildren,
      deletedCount,
      childrenHandled
    })

    return createSuccessResponse({
      message: 'Tag deleted successfully',
      deletedTag: {
        id: tag.id,
        slug: tag.slug,
        name: tag.name,
      },
      childrenHandled: childrenHandled > 0
        ? `${childrenHandled} children ${handleChildren === 'delete' ? 'deleted' : handleChildren === 'orphan' ? 'orphaned' : 'moved to parent level'}`
        : 'No children to handle',
      deletedCount
    })

  } catch (error) {
    return handleApiError(error, 'Failed to delete tag')
  }
}
