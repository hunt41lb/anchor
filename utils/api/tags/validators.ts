// @/utils/api/tags/validators.ts

import { prisma } from '@/lib/prisma'
import { TAG_VALIDATION_CONSTRAINTS } from '@/schemas/tag'
import { logger } from '@/utils/logging/logger'

// =====================================
// Validation Functions
// =====================================

/**
 * Check for circular reference when moving a tag to a new parent
 */
export async function checkCircularReference(
  tagId: string,
  newParentId: string,
  workspaceId: string
): Promise<boolean> {
  // Can't be parent of itself
  if (tagId === newParentId) {
    return true
  }

  try {
    // Check if newParent is a descendant of tag
    let currentParentId: string | null = newParentId
    const visited = new Set<string>()

    while (currentParentId && !visited.has(currentParentId)) {
      visited.add(currentParentId)

      const parent: { parentId: string | null; workspaceId: string } | null = await prisma.tag.findUnique({
        where: { id: currentParentId },
        select: { parentId: true, workspaceId: true }
      })

      if (!parent || parent.workspaceId !== workspaceId) {
        break
      }

      if (parent.parentId === tagId) {
        return true // Circular reference detected
      }

      currentParentId = parent.parentId
    }

    return false
  } catch (error) {
    logger.error('Failed to check circular reference', { tagId, newParentId, workspaceId, error })
    throw error
  }
}

/**
 * Validate tag hierarchy depth
 */
export function validateTagHierarchyDepth(parentDepth: number): boolean {
  return parentDepth < TAG_VALIDATION_CONSTRAINTS.tag.maxDepth
}

/**
 * Calculate the maximum depth in a tag subtree
 */
export async function calculateSubtreeDepth(
  tagId: string,
  workspaceId: string
): Promise<number> {
  try {
    let maxDepth = 0
    const queue: Array<{ id: string; depth: number }> = [{ id: tagId, depth: 0 }]

    while (queue.length > 0) {
      const current = queue.shift()!
      maxDepth = Math.max(maxDepth, current.depth)

      const children = await prisma.tag.findMany({
        where: {
          parentId: current.id,
          workspaceId
        },
        select: { id: true }
      })

      for (const child of children) {
        queue.push({ id: child.id, depth: current.depth + 1 })
      }
    }

    return maxDepth
  } catch (error) {
    logger.error('Failed to calculate subtree depth', { tagId, workspaceId, error })
    throw error
  }
}

/**
 * Validate if moving a tag to a new parent would exceed depth limits
 */
export async function validateTagMove(
  tagId: string,
  newParentId: string | null,
  workspaceId: string
): Promise<{ valid: boolean; reason?: string }> {
  try {
    // If moving to root, always valid
    if (!newParentId) {
      return { valid: true }
    }

    // Check circular reference
    const hasCircularRef = await checkCircularReference(tagId, newParentId, workspaceId)
    if (hasCircularRef) {
      return { 
        valid: false, 
        reason: 'Cannot create circular reference in tag hierarchy' 
      }
    }

    // Get new parent's depth
    const newParent = await prisma.tag.findFirst({
      where: {
        id: newParentId,
        workspaceId
      },
      select: { depth: true }
    })

    if (!newParent) {
      return { 
        valid: false, 
        reason: 'Parent tag not found or does not belong to this workspace' 
      }
    }

    // Calculate the depth of the subtree being moved
    const subtreeDepth = await calculateSubtreeDepth(tagId, workspaceId)
    
    // Check if the new total depth would exceed the limit
    const newTotalDepth = newParent.depth + 1 + subtreeDepth
    if (newTotalDepth > TAG_VALIDATION_CONSTRAINTS.tag.maxDepth) {
      return {
        valid: false,
        reason: `Moving this tag would create a hierarchy deeper than ${TAG_VALIDATION_CONSTRAINTS.tag.maxDepth + 1} levels`
      }
    }

    return { valid: true }
  } catch (error) {
    logger.error('Failed to validate tag move', { tagId, newParentId, workspaceId, error })
    throw error
  }
}

/**
 * Validate tag permissions for a user
 */
export async function validateTagPermissions(
  tagId: string,
  userId: string,
  requiredRole: 'READ' | 'WRITE' | 'ADMIN'
): Promise<boolean> {
  try {
    const tag = await prisma.tag.findUnique({
      where: { id: tagId },
      select: {
        workspace: {
          select: {
            members: {
              where: { userId },
              select: { role: true }
            }
          }
        }
      }
    })

    if (!tag || tag.workspace.members.length === 0) {
      return false
    }

    const member = tag.workspace.members[0]
    const roleHierarchy = { READ: 0, WRITE: 1, ADMIN: 2 }
    
    return roleHierarchy[member.role] >= roleHierarchy[requiredRole]
  } catch (error) {
    logger.error('Failed to validate tag permissions', { tagId, userId, requiredRole, error })
    throw error
  }
}

/**
 * Check if tags can be safely deleted
 */
export async function canDeleteTags(
  tagIds: string[],
  workspaceId: string
): Promise<{ canDelete: boolean; blockers?: string[] }> {
  try {
    // Check for tags with isDefault flag
    const defaultTags = await prisma.tag.findMany({
      where: {
        id: { in: tagIds },
        workspaceId,
        isDefault: true
      },
      select: { id: true, name: true }
    })

    if (defaultTags.length > 0) {
      return {
        canDelete: false,
        blockers: defaultTags.map(t => `${t.name} is a default tag`)
      }
    }

    // Could add more checks here (e.g., tags with many usages)

    return { canDelete: true }
  } catch (error) {
    logger.error('Failed to check if tags can be deleted', { tagIds, workspaceId, error })
    throw error
  }
}

/**
 * Validate bulk tag operations
 */
export async function validateBulkTagOperation(
  tagIds: string[],
  workspaceId: string
): Promise<{ valid: boolean; invalidIds?: string[] }> {
  try {
    const existingTags = await prisma.tag.findMany({
      where: {
        id: { in: tagIds },
        workspaceId
      },
      select: { id: true }
    })

    const existingIds = new Set(existingTags.map(t => t.id))
    const invalidIds = tagIds.filter(id => !existingIds.has(id))

    return {
      valid: invalidIds.length === 0,
      invalidIds: invalidIds.length > 0 ? invalidIds : undefined
    }
  } catch (error) {
    logger.error('Failed to validate bulk tag operation', { tagIds, workspaceId, error })
    throw error
  }
}