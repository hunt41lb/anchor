// @/utils/api/tags/queries.ts

import { prisma } from '@/lib/prisma'
import { logger } from '@/utils/logging/logger'
import {
  TagWithCounts,
  TagQueryOptions,
  TagListOptions,
  TagOrderBy,
  TagWhereConditions
} from './'

// =====================================
// Tag Query Functions
// =====================================

/**
 * Get a single tag by slug with optional related data
 */
export async function getTagBySlug(
  workspaceId: string,
  tagSlug: string,
  options: TagQueryOptions = {}
): Promise<TagWithCounts | null> {
  const {
    includeUsage = false,
    includeChildren = true,
    includeParent = true,
    usageEntityType
  } = options

  try {
    const result = await prisma.tag.findUnique({
      where: {
        workspaceId_slug: {
          workspaceId,
          slug: tagSlug
        }
      },
      include: {
        parent: includeParent ? {
          select: {
            id: true,
            slug: true,
            name: true,
            color: true,
            depth: true,
          }
        } : false,
        // Include parent relationships for multi-parent support
        parentRelations: includeParent ? {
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
        } : false,
        children: includeChildren ? {
          select: {
            id: true,
            slug: true,
            name: true,
            color: true,
            position: true,
            depth: true,
            _count: includeUsage ? { select: { tagUsages: true } } : false,
          },
          orderBy: [{ position: 'asc' }, { name: 'asc' }]
        } : false,
        tagUsages: includeUsage ? {
          where: usageEntityType ? { entityType: usageEntityType } : undefined,
          select: {
            id: true,
            entityType: true,
            entityId: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        } : false,
        _count: {
          select: {
            children: true,
            tagUsages: includeUsage && !usageEntityType ? true : {
              where: usageEntityType ? { entityType: usageEntityType } : undefined
            }
          }
        }
      }
    })

    return result as unknown as TagWithCounts | null
  } catch (error) {
    logger.error('Failed to get tag by slug', { workspaceId, tagSlug, error })
    throw error
  }
}

/**
 * Get a single tag by ID with optional related data
 */
export async function getTagById(
  tagId: string,
  workspaceId: string,
  options: TagQueryOptions = {}
): Promise<TagWithCounts | null> {
  const {
    includeUsage = false,
    includeChildren = true,
    includeParent = true,
    usageEntityType
  } = options

  try {
    const result = await prisma.tag.findFirst({
      where: {
        id: tagId,
        workspaceId
      },
      include: {
        parent: includeParent ? {
          select: {
            id: true,
            slug: true,
            name: true,
            color: true,
            depth: true,
          }
        } : false,
        children: includeChildren ? {
          select: {
            id: true,
            slug: true,
            name: true,
            color: true,
            position: true,
            depth: true,
            _count: includeUsage ? { select: { tagUsages: true } } : false,
          },
          orderBy: [{ position: 'asc' }, { name: 'asc' }]
        } : false,
        tagUsages: includeUsage ? {
          where: usageEntityType ? { entityType: usageEntityType } : undefined,
          select: {
            id: true,
            entityType: true,
            entityId: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        } : false,
        _count: {
          select: {
            children: true,
            tagUsages: includeUsage && !usageEntityType ? true : {
              where: usageEntityType ? { entityType: usageEntityType } : undefined
            }
          }
        }
      }
    })

    return result as unknown as TagWithCounts | null
  } catch (error) {
    logger.error('Failed to get tag by ID', { tagId, workspaceId, error })
    throw error
  }
}

/**
 * List tags with filtering and pagination
 */
export async function listTags(
  workspaceId: string,
  options: TagListOptions = {}
) {
  const {
    parentId,
    depth,
    includeUsage = false,
    orderBy = 'position',
    order = 'asc',
    limit = 50,
    offset = 0,
    lightweight = false
  } = options

  try {
    // Build query conditions
    const whereConditions: TagWhereConditions = {
      workspaceId,
    }

    if (parentId !== undefined) {
      whereConditions.parentId = parentId || null
    }

    if (depth !== undefined) {
      whereConditions.depth = depth
    }

    // Build order by clause
    const orderByClause = buildTagOrderBy(orderBy, order)

    // For lightweight mode, use optimized query with minimal data
    if (lightweight) {
      const [tags, totalCount] = await Promise.all([
        prisma.tag.findMany({
          where: whereConditions,
          select: {
            id: true,
            slug: true,
            name: true,
            color: true,
            position: true,
            depth: true,
            isDefault: true,
            // Only basic parent info for hierarchy
            parent: {
              select: {
                id: true,
                name: true,
              }
            },
            // Get additional parents from TagRelationship
            parentRelations: {
              select: {
                parent: {
                  select: {
                    id: true,
                    name: true,
                  }
                }
              }
            },
            // Check if has children without loading them (both legacy and new relationships)
            _count: {
              select: {
                children: true,
                childRelations: true,
              }
            }
          },
          orderBy: orderByClause,
          skip: offset,
          take: limit,
        }),
        prisma.tag.count({
          where: whereConditions
        })
      ])

      // Transform to lightweight format
      const lightweightTags = tags.map(tag => {
        // Extract additional parents from parentRelations
        const additionalParents = tag.parentRelations
          .map(rel => rel.parent)
          .filter(p => !tag.parent || p.id !== tag.parent.id) // Exclude the primary parent
        
        return {
          id: tag.id,
          slug: tag.slug,
          name: tag.name,
          color: tag.color,
          position: tag.position,
          depth: tag.depth,
          isDefault: tag.isDefault,
          parent: tag.parent,
          additionalParents: additionalParents.length > 0 ? additionalParents : undefined,
          hasChildren: tag._count.children > 0 || tag._count.childRelations > 0,
        }
      })

      return { tags: lightweightTags, totalCount }
    }

    // Full mode - original query with all data
    const [tags, totalCount] = await Promise.all([
      prisma.tag.findMany({
        where: whereConditions,
        include: {
          children: {
            select: {
              id: true,
              slug: true,
              name: true,
              color: true,
              position: true,
              depth: true,
              _count: includeUsage ? { select: { tagUsages: true } } : false,
            },
            orderBy: [{ position: 'asc' }, { name: 'asc' }]
          },
          parent: {
            select: {
              id: true,
              slug: true,
              name: true,
              color: true,
            }
          },
          _count: includeUsage ? {
            select: {
              tagUsages: true,
              children: true,
            }
          } : {
            select: {
              children: true,
            }
          }
        },
        orderBy: orderByClause,
        skip: offset,
        take: limit,
      }),
      prisma.tag.count({
        where: whereConditions
      })
    ])

    return { tags, totalCount }
  } catch (error) {
    logger.error('Failed to list tags', { workspaceId, options, error })
    throw error
  }
}

/**
 * Get next position for a new tag
 */
export async function getNextTagPosition(
  workspaceId: string,
  parentId: string | null = null
): Promise<number> {
  try {
    const lastTag = await prisma.tag.findFirst({
      where: {
        workspaceId,
        parentId
      },
      orderBy: { position: 'desc' },
      select: { position: true }
    })

    return (lastTag?.position || 0) + 1
  } catch (error) {
    logger.error('Failed to get next tag position', { workspaceId, parentId, error })
    throw error
  }
}

/**
 * Check if a tag slug exists in workspace within the same parent scope
 */
export async function tagSlugExists(
  workspaceId: string,
  slug: string,
  excludeTagId?: string,
  parentId?: string | null
): Promise<boolean> {
  try {
    const tag = await prisma.tag.findFirst({
      where: {
        workspaceId,
        slug,
        parentId: parentId, // Check uniqueness within the same parent level
        ...(excludeTagId && { id: { not: excludeTagId } })
      },
      select: { id: true }
    })

    return !!tag
  } catch (error) {
    logger.error('Failed to check tag slug existence', { workspaceId, slug, error })
    throw error
  }
}

/**
 * Get all descendant tags recursively
 */
export async function getTagDescendants(
  tagId: string,
  workspaceId: string
): Promise<string[]> {
  try {
    const descendants: string[] = []
    const queue = [tagId]

    while (queue.length > 0) {
      const currentId = queue.shift()!

      const children = await prisma.tag.findMany({
        where: {
          parentId: currentId,
          workspaceId
        },
        select: { id: true }
      })

      for (const child of children) {
        descendants.push(child.id)
        queue.push(child.id)
      }
    }

    return descendants
  } catch (error) {
    logger.error('Failed to get tag descendants', { tagId, workspaceId, error })
    throw error
  }
}

/**
 * Get all ancestor tags up to root
 */
export async function getTagAncestors(
  tagId: string,
  workspaceId: string
): Promise<Array<{ id: string; name: string; slug: string; depth: number }>> {
  try {
    const ancestors: Array<{ id: string; name: string; slug: string; depth: number }> = []
    let currentId: string | null = tagId

    while (currentId) {
      const parentTag: {
        id: string
        name: string
        slug: string
        depth: number
        parentId: string | null
      } | null = await prisma.tag.findFirst({
        where: {
          id: currentId,
          workspaceId
        },
        select: {
          id: true,
          name: true,
          slug: true,
          depth: true,
          parentId: true
        }
      })

      if (!parentTag) break

      ancestors.push({
        id: parentTag.id,
        name: parentTag.name,
        slug: parentTag.slug,
        depth: parentTag.depth
      })

      currentId = parentTag.parentId
    }

    return ancestors.reverse()
  } catch (error) {
    logger.error('Failed to get tag ancestors', { tagId, workspaceId, error })
    throw error
  }
}

// =====================================
// Helper Functions
// =====================================

/**
 * Build order by clause for tag queries
 */
function buildTagOrderBy(
  orderBy: 'position' | 'name' | 'createdAt' | 'usage',
  order: 'asc' | 'desc'
): TagOrderBy {
  switch (orderBy) {
    case 'position':
      return [{ position: order }, { name: 'asc' }]
    case 'name':
      return { name: order }
    case 'createdAt':
      return { createdAt: order }
    case 'usage':
      // Note: Sorting by usage count requires a different approach
      // This is a placeholder that won't actually sort by usage count
      return { tagUsages: { _count: order } }
    default:
      return [{ position: 'asc' }, { name: 'asc' }]
  }
}
