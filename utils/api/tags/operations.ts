// @/utils/api/tags/operations.ts

import { prisma } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import { logger } from '@/utils/logging/logger'
import { TAG_VALIDATION_CONSTRAINTS } from '@/schemas/tag'
import { checkCircularReference, validateTagHierarchyDepth, getTagDescendants } from './'

// =====================================
// Tag Update Operations
// =====================================

/**
 * Update depth for all descendants of a tag recursively
 * Used when moving a tag to a new parent
 */
export async function updateDescendantDepths(
  tagId: string,
  newBaseDepth: number,
  workspaceId: string
): Promise<number> {
  try {
    // Get all descendants with their current depths
    const descendants = await prisma.tag.findMany({
      where: {
        workspaceId,
        // Find all tags that have this tag as an ancestor
        OR: [
          { parentId: tagId },
          { parent: { parentId: tagId } },
          { parent: { parent: { parentId: tagId } } }
        ]
      },
      select: {
        id: true,
        parentId: true,
        depth: true
      }
    })

    // Build a tree structure to calculate new depths
    const childrenMap = new Map<string | null, typeof descendants>()
    descendants.forEach(tag => {
      const siblings = childrenMap.get(tag.parentId) || []
      siblings.push(tag)
      childrenMap.set(tag.parentId, siblings)
    })

    // Update depths using BFS
    const updates: Array<{ id: string; newDepth: number }> = []
    const queue: Array<{ id: string; depth: number }> = [{ id: tagId, depth: newBaseDepth }]

    while (queue.length > 0) {
      const current = queue.shift()!
      const children = childrenMap.get(current.id) || []

      for (const child of children) {
        const newDepth = current.depth + 1
        updates.push({ id: child.id, newDepth })
        queue.push({ id: child.id, depth: newDepth })
      }
    }

    // Perform batch update
    if (updates.length > 0) {
      await prisma.$transaction(
        updates.map(({ id, newDepth }) =>
          prisma.tag.update({
            where: { id },
            data: { depth: newDepth }
          })
        )
      )
    }

    logger.info('Updated descendant depths', {
      tagId,
      workspaceId,
      newBaseDepth,
      updatedCount: updates.length
    })

    return updates.length
  } catch (error) {
    logger.error('Failed to update descendant depths', { tagId, workspaceId, newBaseDepth, error })
    throw error
  }
}

/**
 * Move a tag to a new parent with all validations
 */
export async function moveTagToParent(
  tagId: string,
  newParentId: string | null,
  workspaceId: string
): Promise<void> {
  try {
    // Get the tag
    const tag = await prisma.tag.findFirst({
      where: { id: tagId, workspaceId },
      select: { id: true, depth: true, parentId: true }
    })

    if (!tag) {
      throw new Error('Tag not found')
    }

    // If not changing parent, return early
    if (tag.parentId === newParentId) {
      return
    }

    let newDepth = 0

    if (newParentId) {
      // Check circular reference
      const hasCircularRef = await checkCircularReference(tagId, newParentId, workspaceId)
      if (hasCircularRef) {
        throw new Error('Cannot create circular reference in tag hierarchy')
      }

      // Get new parent
      const newParent = await prisma.tag.findFirst({
        where: { id: newParentId, workspaceId },
        select: { depth: true }
      })

      if (!newParent) {
        throw new Error('Parent tag not found')
      }

      // Validate depth
      newDepth = newParent.depth + 1
      if (!validateTagHierarchyDepth(newParent.depth)) {
        throw new Error(`Tag hierarchy cannot exceed ${TAG_VALIDATION_CONSTRAINTS.tag.maxDepth + 1} levels`)
      }
    }

    // Update the tag and its descendants in a transaction
    await prisma.$transaction(async (tx) => {
      // Update the tag's parent and depth
      await tx.tag.update({
        where: { id: tagId },
        data: {
          parentId: newParentId,
          depth: newDepth
        }
      })

      // Update all descendant depths
      await updateDescendantDepthsInTransaction(tx, tagId, newDepth, workspaceId)
    })

    logger.info('Tag moved to new parent', {
      tagId,
      workspaceId,
      oldParentId: tag.parentId,
      newParentId,
      newDepth
    })
  } catch (error) {
    logger.error('Failed to move tag to parent', { tagId, newParentId, workspaceId, error })
    throw error
  }
}

/**
 * Update descendant depths within a transaction
 */
async function updateDescendantDepthsInTransaction(
  tx: Prisma.TransactionClient,
  tagId: string,
  baseDepth: number,
  workspaceId: string
): Promise<void> {
  // Get direct children
  const children = await tx.tag.findMany({
    where: { parentId: tagId, workspaceId },
    select: { id: true }
  })

  // Update each child and recurse
  for (const child of children) {
    await tx.tag.update({
      where: { id: child.id },
      data: { depth: baseDepth + 1 }
    })

    // Recurse for grandchildren
    await updateDescendantDepthsInTransaction(tx, child.id, baseDepth + 1, workspaceId)
  }
}

/**
 * Check if a tag has associated AutoTagRules
 */
export async function getTagAutoTagRules(
  tagId: string,
  workspaceId: string
): Promise<Array<{ id: string; name: string; type: string; isActive: boolean }>> {
  try {
    const rules = await prisma.autoTagRule.findMany({
      where: {
        workspaceId,
        primaryTagId: tagId,
      },
      select: {
        id: true,
        name: true,
        type: true,
        isActive: true,
      },
    })

    return rules
  } catch (error) {
    logger.error('Failed to get tag AutoTagRules', { tagId, workspaceId, error })
    throw error
  }
}

/**
 * Handle AutoTagRules when deleting a tag
 */
async function handleAutoTagRulesForTagDeletion(
  tagId: string,
  handleAutoTagRules: 'delete' | 'reassign',
  reassignToTagId?: string
): Promise<void> {
  try {
    if (handleAutoTagRules === 'delete') {
      // Delete all AutoTagRules that reference this tag as primary
      const deletedRules = await prisma.autoTagRule.deleteMany({
        where: { primaryTagId: tagId },
      })
      
      logger.info('Deleted AutoTagRules for tag deletion', {
        tagId,
        deletedCount: deletedRules.count,
      })
    } else if (handleAutoTagRules === 'reassign' && reassignToTagId) {
      // Reassign AutoTagRules to a different tag
      const updatedRules = await prisma.autoTagRule.updateMany({
        where: { primaryTagId: tagId },
        data: { primaryTagId: reassignToTagId },
      })
      
      logger.info('Reassigned AutoTagRules for tag deletion', {
        tagId,
        reassignToTagId,
        updatedCount: updatedRules.count,
      })
    }
  } catch (error) {
    logger.error('Failed to handle AutoTagRules for tag deletion', {
      tagId,
      handleAutoTagRules,
      reassignToTagId,
      error,
    })
    throw error
  }
}

/**
 * Delete a tag with options for handling children
 */
export async function deleteTagWithChildren(
  tagId: string,
  workspaceId: string,
  handleChildren: 'move' | 'delete' | 'orphan' = 'move',
  handleAutoTagRules: 'delete' | 'reassign' = 'delete',
  reassignToTagId?: string
): Promise<{ deletedCount: number; childrenHandled: number }> {
  try {
    const tag = await prisma.tag.findFirst({
      where: { id: tagId, workspaceId },
      select: {
        id: true,
        parentId: true,
        depth: true,
        _count: { select: { children: true } }
      }
    })

    if (!tag) {
      throw new Error('Tag not found')
    }

    const childrenCount = tag._count.children

    // Handle AutoTagRules that reference this tag
    await handleAutoTagRulesForTagDeletion(tagId, handleAutoTagRules, reassignToTagId)

    if (childrenCount === 0) {
      // No children, simple delete
      await prisma.tag.delete({ where: { id: tagId } })
      return { deletedCount: 1, childrenHandled: 0 }
    }

    // Handle children based on option
    let deletedCount = 1
    let childrenHandled = childrenCount

    await prisma.$transaction(async (tx) => {
      switch (handleChildren) {
        case 'move':
          // Move children to tag's parent
          await tx.tag.updateMany({
            where: { parentId: tagId },
            data: {
              parentId: tag.parentId,
              depth: tag.depth
            }
          })
          break

        case 'delete':
          // Recursively delete all descendants
          const descendantIds = await getTagDescendants(tagId, workspaceId)
          if (descendantIds.length > 0) {
            await tx.tag.deleteMany({
              where: { id: { in: descendantIds } }
            })
            deletedCount += descendantIds.length
            childrenHandled = descendantIds.length
          }
          break

        case 'orphan':
          // Make children top-level tags
          await tx.tag.updateMany({
            where: { parentId: tagId },
            data: {
              parentId: null,
              depth: 0
            }
          })
          break
      }

      // Delete the tag itself
      await tx.tag.delete({ where: { id: tagId } })
    })

    logger.info('Tag deleted with children handling', {
      tagId,
      workspaceId,
      handleChildren,
      deletedCount,
      childrenHandled
    })

    return { deletedCount, childrenHandled }
  } catch (error) {
    logger.error('Failed to delete tag with children', { tagId, workspaceId, handleChildren, error })
    throw error
  }
}

/**
 * Bulk update tags
 */
export async function bulkUpdateTags(
  tagIds: string[],
  updateData: Partial<{
    color: string
    isDefault: boolean
    parentId: string | null
  }>,
  workspaceId: string
): Promise<number> {
  try {
    // Validate all tags belong to workspace
    const existingTags = await prisma.tag.findMany({
      where: {
        id: { in: tagIds },
        workspaceId
      },
      select: { id: true }
    })

    if (existingTags.length !== tagIds.length) {
      throw new Error('Some tags not found or do not belong to workspace')
    }

    // If updating parent, validate each move
    if (updateData.parentId !== undefined) {
      for (const tagId of tagIds) {
        if (updateData.parentId) {
          const hasCircularRef = await checkCircularReference(tagId, updateData.parentId, workspaceId)
          if (hasCircularRef) {
            throw new Error(`Cannot move tag ${tagId}: would create circular reference`)
          }
        }
      }
    }

    // Perform bulk update
    const result = await prisma.tag.updateMany({
      where: {
        id: { in: tagIds },
        workspaceId
      },
      data: updateData
    })

    logger.info('Bulk tag update completed', {
      workspaceId,
      tagIds,
      updateData,
      updatedCount: result.count
    })

    return result.count
  } catch (error) {
    logger.error('Failed to bulk update tags', { tagIds, updateData, workspaceId, error })
    throw error
  }
}

/**
 * Merge tags (move all usages from source to target)
 */
export async function mergeTags(
  sourceTagId: string,
  targetTagId: string,
  workspaceId: string,
  deleteSource: boolean = true
): Promise<{ usagesMoved: number; sourceDeleted: boolean }> {
  try {
    if (sourceTagId === targetTagId) {
      throw new Error('Cannot merge a tag with itself')
    }

    // Validate both tags exist and belong to workspace
    const [sourceTag, targetTag] = await Promise.all([
      prisma.tag.findFirst({
        where: { id: sourceTagId, workspaceId },
        select: { id: true, name: true }
      }),
      prisma.tag.findFirst({
        where: { id: targetTagId, workspaceId },
        select: { id: true, name: true }
      })
    ])

    if (!sourceTag || !targetTag) {
      throw new Error('Source or target tag not found')
    }

    let usagesMoved = 0
    let sourceDeleted = false

    await prisma.$transaction(async (tx) => {
      // Get all usages of source tag
      const sourceUsages = await tx.tagUsage.findMany({
        where: { tagId: sourceTagId },
        select: { entityType: true, entityId: true }
      })

      // For each usage, check if target tag already has it
      for (const usage of sourceUsages) {
        const existingUsage = await tx.tagUsage.findFirst({
          where: {
            tagId: targetTagId,
            entityType: usage.entityType,
            entityId: usage.entityId
          }
        })

        if (!existingUsage) {
          // Create new usage for target tag
          await tx.tagUsage.create({
            data: {
              tagId: targetTagId,
              entityType: usage.entityType,
              entityId: usage.entityId
            }
          })
          usagesMoved++
        }
      }

      // Delete all source tag usages
      await tx.tagUsage.deleteMany({
        where: { tagId: sourceTagId }
      })

      // Optionally delete the source tag
      if (deleteSource) {
        // Move source tag's children to target tag
        await tx.tag.updateMany({
          where: { parentId: sourceTagId },
          data: { parentId: targetTagId }
        })

        await tx.tag.delete({
          where: { id: sourceTagId }
        })
        sourceDeleted = true
      }
    })

    logger.info('Tags merged successfully', {
      sourceTagId,
      targetTagId,
      workspaceId,
      usagesMoved,
      sourceDeleted
    })

    return { usagesMoved, sourceDeleted }
  } catch (error) {
    logger.error('Failed to merge tags', { sourceTagId, targetTagId, workspaceId, error })
    throw error
  }
}
