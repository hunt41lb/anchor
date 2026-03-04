// @/app/api/core/workspaces/[workspaceSlug]/tags/route.ts

import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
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
  CreateTagSchema,
  ReorderTagsSchema,
  generateTagSlugFromName,
  getRandomDefaultColor,
  validateTagHierarchyDepth,
  TAG_VALIDATION_CONSTRAINTS
} from '@/schemas/tag'
import {
  listTags,
  getNextTagPosition,
  tagSlugExists,
  TagsQuerySchema,
  type TransformedTag,
  type LightweightTag,
  type LightweightTagListResponse,
  type TagListResponse,
  type TagWithCounts
} from '@/utils/api/tags'
import { logger } from '@/utils/logging/logger'

// =====================================
// GET - List workspace tags
// =====================================
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('list workspace tags')
    const { workspaceSlug } = await params

    // Validate query parameters
    const query = await validateQueryParams(request, TagsQuerySchema)
    const { parentId, depth, includeUsage, orderBy, order, limit, offset, lightweight } = query

    logger.info('Fetching workspace tags', {
      workspaceSlug,
      userId,
      query
    })

    // Require workspace access (READ permission)
    const { workspace } = await requireExtendedWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.READ
    )

    // Use helper function to list tags
    const { tags, totalCount } = await listTags(workspace.id, {
      parentId,
      depth,
      includeUsage,
      orderBy,
      order,
      limit,
      offset,
      lightweight
    })

    logger.success('Workspace tags retrieved successfully', {
      userId,
      workspaceId: workspace.id,
      workspaceSlug,
      tagCount: tags.length,
      totalCount,
      isLightweight: lightweight
    })

    // Handle lightweight response
    if (lightweight) {
      const lightweightResponse: LightweightTagListResponse = {
        tags: tags as LightweightTag[],
        pagination: {
          total: totalCount,
          limit,
          offset,
          hasMore: offset + limit < totalCount,
          hasMoreTags: totalCount > limit // For "View all X tags" functionality
        },
        meta: {
          workspaceId: workspace.id,
          isLightweight: true,
          totalTagCount: totalCount
        }
      }
      return createSuccessResponse(lightweightResponse)
    }

    // Handle full response - transform as before
    // At this point, tags are definitely full tags (not lightweight)
    const fullTags = tags as TagWithCounts[]
    const transformedTags: TransformedTag[] = fullTags.map(tag => ({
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
      parent: tag.parent ? {
        id: tag.parent.id,
        slug: tag.parent.slug,
        name: tag.parent.name,
        color: tag.parent.color
      } : null,
      children: tag.children?.map(child => ({
        id: child.id,
        slug: child.slug,
        name: child.name,
        color: child.color,
        position: child.position,
        depth: child.depth,
        usageCount: includeUsage && child._count ? child._count.tagUsages : undefined
      })),
      usageCount: includeUsage ? (tag._count && 'tagUsages' in tag._count ? tag._count.tagUsages : 0) : undefined,
      childrenCount: tag._count?.children || 0,
    }))

    const fullResponse: TagListResponse = {
      tags: transformedTags,
      pagination: {
        total: totalCount,
        limit,
        offset,
        hasMore: offset + limit < totalCount
      },
      meta: {
        workspaceId: workspace.id,
        isLightweight: false,
        filters: { parentId, depth, includeUsage },
        ordering: { orderBy, order }
      }
    }

    return createSuccessResponse(fullResponse)

  } catch (error) {
    return handleApiError(error, 'Failed to fetch workspace tags')
  }
}

// =====================================
// POST - Create new tag
// =====================================
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('create workspace tag')
    const { workspaceSlug } = await params

    // Validate request body
    const data = await validateRequest(request, CreateTagSchema)

    logger.info('Creating workspace tag', {
      workspaceSlug,
      userId,
      tagData: { name: data.name, slug: data.slug, parentId: data.parentId }
    })

    // Require workspace access (WRITE permission to create tags)
    const { workspace } = await requireExtendedWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.WRITE
    )

    // Generate slug if not provided
    let finalSlug = data.slug
    if (!finalSlug) {
      finalSlug = generateTagSlugFromName(data.name)
    }

    // Check for slug uniqueness within the same parent scope
    const slugExists = await tagSlugExists(workspace.id, finalSlug, undefined, data.parentId || null)
    if (slugExists) {
      logger.warn('Tag slug already exists in parent scope', {
        workspaceSlug,
        userId,
        slug: finalSlug,
        parentId: data.parentId
      })
      const parentScope = data.parentId ? 'under the same parent tag' : 'at the top level'
      throw new Error(`A tag with this name already exists ${parentScope}`)
    }

    // Validate parent tag if provided
    let parentTag = null
    let tagDepth = 0

    if (data.parentId) {
      parentTag = await prisma.tag.findFirst({
        where: {
          id: data.parentId,
          workspaceId: workspace.id
        }
      })

      if (!parentTag) {
        logger.warn('Parent tag not found', {
          workspaceSlug,
          userId,
          parentId: data.parentId
        })
        throw new Error('Parent tag not found or does not belong to this workspace')
      }

      // Check hierarchy depth
      tagDepth = parentTag.depth + 1
      if (!validateTagHierarchyDepth(parentTag.depth)) {
        logger.warn('Tag hierarchy depth exceeded', {
          workspaceSlug,
          userId,
          parentDepth: parentTag.depth,
          maxDepth: TAG_VALIDATION_CONSTRAINTS.tag.maxDepth
        })
        throw new Error(`Tag hierarchy cannot exceed ${TAG_VALIDATION_CONSTRAINTS.tag.maxDepth + 1} levels`)
      }
    }

    // Get next position using helper
    const nextPosition = data.position ?? await getNextTagPosition(workspace.id, data.parentId || null)

    // Use provided color or generate random default
    const finalColor = data.color || getRandomDefaultColor()

    // Create the tag
    const newTag = await prisma.tag.create({
      data: {
        slug: finalSlug,
        name: data.name,
        color: finalColor,
        position: nextPosition,
        depth: tagDepth,
        isDefault: data.isDefault || false,
        isAutoCreated: data.isAutoCreated || false,
        workspaceId: workspace.id,
        parentId: data.parentId || null,
      },
      include: {
        parent: {
          select: {
            id: true,
            slug: true,
            name: true,
            color: true,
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

    logger.success('Workspace tag created successfully', {
      userId,
      workspaceId: workspace.id,
      workspaceSlug,
      tagId: newTag.id,
      tagSlug: newTag.slug,
      tagName: newTag.name,
      parentId: newTag.parentId,
      depth: newTag.depth
    })

    // Return created tag
    return createSuccessResponse({
      tag: {
        id: newTag.id,
        slug: newTag.slug,
        name: newTag.name,
        color: newTag.color,
        position: newTag.position,
        depth: newTag.depth,
        isDefault: newTag.isDefault,
        isAutoCreated: newTag.isAutoCreated,
        createdAt: newTag.createdAt.toISOString(),
        updatedAt: newTag.updatedAt.toISOString(),
        parent: newTag.parent,
        childrenCount: newTag._count.children,
        usageCount: newTag._count.tagUsages,
      }
    }, 201)

  } catch (error) {
    return handleApiError(error, 'Failed to create workspace tag')
  }
}

// =====================================
// PUT - Reorder tags (bulk position updates)
// =====================================
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('reorder workspace tags')
    const { workspaceSlug } = await params

    // Validate request body
    const data = await validateRequest(request, ReorderTagsSchema)

    logger.info('Reordering workspace tags', {
      workspaceSlug,
      userId,
      tagCount: data.tagOrders.length
    })

    // Require workspace access (WRITE permission to reorder tags)
    const { workspace } = await requireExtendedWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.WRITE
    )

    // Verify all tags belong to this workspace
    const tagIds = data.tagOrders.map(order => order.id)
    const existingTags = await prisma.tag.findMany({
      where: {
        id: { in: tagIds },
        workspaceId: workspace.id
      },
      select: { id: true, slug: true, name: true }
    })

    if (existingTags.length !== tagIds.length) {
      const foundIds = new Set(existingTags.map(tag => tag.id))
      const missingIds = tagIds.filter(id => !foundIds.has(id))

      logger.warn('Some tags not found for reordering', {
        workspaceSlug,
        userId,
        missingIds
      })
      throw new Error('Some tags do not exist or do not belong to this workspace')
    }

    // Perform bulk position updates using transaction
    await prisma.$transaction(
      data.tagOrders.map(({ id, position }) =>
        prisma.tag.update({
          where: { id },
          data: { position }
        })
      )
    )

    // Fetch updated tags for response
    const updatedTags = await prisma.tag.findMany({
      where: {
        id: { in: tagIds }
      },
      select: {
        id: true,
        slug: true,
        name: true,
        position: true
      },
      orderBy: { position: 'asc' }
    })

    logger.success('Workspace tags reordered successfully', {
      userId,
      workspaceId: workspace.id,
      workspaceSlug,
      updatedTagCount: updatedTags.length
    })

    return createSuccessResponse({
      message: 'Tags reordered successfully',
      tags: updatedTags,
      updatedCount: updatedTags.length
    })

  } catch (error) {
    return handleApiError(error, 'Failed to reorder workspace tags')
  }
}
