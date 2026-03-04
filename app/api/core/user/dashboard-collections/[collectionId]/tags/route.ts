// @/app/api/core/user/dashboard-collections/[collectionId]/tags/route.ts

import { NextRequest } from 'next/server'
import {
  requireAuth,
  handleApiError
} from '@/utils/api/auth-helpers'
import {
  createSuccessResponse
} from '@/utils/api/request-helpers'
import {
  AddTagsToCollectionSchema,
  type AddTagsToCollection
} from '@/schemas/dashboard-collections'
import { prisma } from '@/lib/prisma'
import { logger } from '@/utils/logging/logger'

// =====================================
// GET - List tags in collection
// =====================================
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ collectionId: string }> }
) {
  try {
    const { userId } = await requireAuth('get collection tags')
    const { collectionId } = await params

    // Verify collection belongs to user
    const collection = await prisma.dashboardTagCollection.findFirst({
      where: {
        id: collectionId,
        userId
      },
      select: { id: true, name: true }
    })

    if (!collection) {
      logger.warn('Collection not found for tag listing', { userId, collectionId })
      return createSuccessResponse(
        { error: 'Collection not found' },
        404
      )
    }

    logger.info('Fetching collection tags', { userId, collectionId })

    const tags = await prisma.dashboardCollectionTag.findMany({
      where: {
        collectionId
      },
      select: {
        id: true,
        tagId: true,
        workspaceId: true,
        position: true,
        createdAt: true,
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
    })

    logger.success('Collection tags retrieved successfully', {
      userId,
      collectionId,
      tagCount: tags.length
    })

    return createSuccessResponse({
      tags,
      count: tags.length,
      collection: {
        id: collection.id,
        name: collection.name
      }
    })

  } catch (error) {
    return handleApiError(error, 'Failed to fetch collection tags')
  }
}

// =====================================
// POST - Add tags to collection
// =====================================
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ collectionId: string }> }
) {
  try {
    const { userId } = await requireAuth('add tags to collection')
    const { collectionId } = await params

    // Parse and validate the request body
    const body = await request.json()
    const validation = AddTagsToCollectionSchema.safeParse(body)

    if (!validation.success) {
      logger.warn('Invalid add tags to collection data', {
        userId,
        collectionId,
        errors: validation.error.format()
      })

      return createSuccessResponse(
        {
          error: 'Invalid tag data',
          details: validation.error.format()
        },
        400
      )
    }

    const { tags }: AddTagsToCollection = validation.data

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
          select: { tagId: true }
        }
      }
    })

    if (!collection) {
      logger.warn('Collection not found for adding tags', { userId, collectionId })
      return createSuccessResponse(
        { error: 'Collection not found' },
        404
      )
    }

    // Check for duplicate tags already in collection
    const existingTagIds = new Set(collection.tags.map(t => t.tagId))
    const duplicateTags = tags.filter(tag => existingTagIds.has(tag.tagId))

    if (duplicateTags.length > 0) {
      logger.warn('Attempted to add duplicate tags to collection', {
        userId,
        collectionId,
        duplicateTagIds: duplicateTags.map(t => t.tagId)
      })
      return createSuccessResponse(
        {
          error: 'Some tags are already in this collection',
          duplicateTagIds: duplicateTags.map(t => t.tagId)
        },
        409
      )
    }

    logger.info('Adding tags to collection', {
      userId,
      collectionId,
      tagCount: tags.length
    })

    // Validate all tags exist and user has access
    const result = await prisma.$transaction(async (tx) => {
      const validatedTags = []

      for (const tagData of tags) {
        // Check tag exists and user has access to workspace
        const tag = await tx.tag.findFirst({
          where: {
            id: tagData.tagId,
            workspaceId: tagData.workspaceId,
            workspace: {
              members: {
                some: {
                  userId
                }
              }
            }
          },
          select: {
            id: true,
            name: true,
            slug: true,
            color: true,
            depth: true,
            workspace: {
              select: {
                id: true,
                name: true,
                slug: true
              }
            }
          }
        })

        if (!tag) {
          throw new Error(`Tag ${tagData.tagId} not found or access denied`)
        }

        validatedTags.push({
          tagData,
          tag
        })
      }

      // Get the next position for each tag
      const maxPosition = await tx.dashboardCollectionTag.aggregate({
        where: { collectionId },
        _max: { position: true }
      })

      let nextPosition = (maxPosition._max.position || 0) + 1

      // Create all collection tags
      const createdTags = []
      for (const { tagData, tag } of validatedTags) {
        const createdTag = await tx.dashboardCollectionTag.create({
          data: {
            collectionId,
            tagId: tagData.tagId,
            workspaceId: tagData.workspaceId,
            position: tagData.position || nextPosition++
          },
          select: {
            id: true,
            tagId: true,
            workspaceId: true,
            position: true,
            createdAt: true
          }
        })

        createdTags.push({
          ...createdTag,
          tag: {
            id: tag.id,
            name: tag.name,
            slug: tag.slug,
            color: tag.color,
            depth: tag.depth
          },
          workspace: tag.workspace
        })
      }

      return createdTags
    })

    logger.success('Tags added to collection successfully', {
      userId,
      collectionId,
      addedTagCount: result.length
    })

    return createSuccessResponse(
      {
        message: 'Tags added to collection successfully',
        addedTags: result,
        collection: {
          id: collection.id,
          name: collection.name
        }
      },
      201
    )

  } catch (error) {
    return handleApiError(error, 'Failed to add tags to collection')
  }
}
