// @/app/api/core/user/dashboard-collections/route.ts

import { NextRequest } from 'next/server'
import {
  requireAuth,
  handleApiError
} from '@/utils/api/auth-helpers'
import {
  createSuccessResponse,
  validateQueryParams
} from '@/utils/api/request-helpers'
import {
  CreateDashboardCollectionSchema,
} from '@/schemas/dashboard-collections'
import { prisma } from '@/lib/prisma'
import { logger } from '@/utils/logging/logger'
import * as z from 'zod'

// Query schema for GET requests
const DashboardCollectionListQuerySchema = z.object({
  includeTags: z.string().optional().transform(val => val === 'true'),
  includeHidden: z.string().optional().transform(val => val === 'true')
})

// =====================================
// GET - List user's dashboard collections
// =====================================
export async function GET(request: NextRequest) {
  try {
    const { userId } = await requireAuth('list dashboard collections')

    // Validate query parameters
    const query = validateQueryParams(request, DashboardCollectionListQuerySchema)
    const { includeTags = true, includeHidden = false } = query

    logger.info('Fetching dashboard collections', { userId, includeTags, includeHidden })


    // Build query with optional tag inclusion
    const collections = await prisma.dashboardTagCollection.findMany({
      where: {
        userId,
        ...(includeHidden ? {} : { isVisible: true })
      },
      select: {
        id: true,
        name: true,
        color: true,
        icon: true,
        position: true,
        isDefault: true,
        isVisible: true,
        createdAt: true,
        updatedAt: true,
        ...(includeTags && {
          tags: {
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
          }
        })
      },
      orderBy: {
        position: 'asc'
      }
    })


    logger.success('Dashboard collections retrieved successfully', {
      userId,
      collectionCount: collections.length,
      includeTags
    })

    return createSuccessResponse({
      collections,
      count: collections.length,
      includeTags
    })

  } catch (error) {
    return handleApiError(error, 'Failed to fetch dashboard collections')
  }
}

// =====================================
// POST - Create new dashboard collection from tag selection
// =====================================
export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuth('create dashboard collection')

    // Parse and validate the request body
    const body = await request.json()
    const validation = CreateDashboardCollectionSchema.safeParse(body)

    if (!validation.success) {
      logger.warn('Invalid dashboard collection creation data', {
        userId,
        errors: validation.error.format()
      })

      return createSuccessResponse(
        {
          error: 'Invalid collection data',
          details: validation.error.format()
        },
        400
      )
    }

    const { tagId, workspaceId, position, isDefault, isVisible } = validation.data

    // Fetch tag details and verify user access
    const tagDetails = await prisma.tag.findFirst({
      where: {
        id: tagId,
        workspaceId,
        workspace: {
          members: {
            some: {
              userId,
              // User must have at least READ access
            }
          }
        }
      },
      select: {
        id: true,
        name: true,
        color: true,
        workspace: {
          select: {
            id: true,
            name: true,
            slug: true
          }
        }
      }
    })

    if (!tagDetails) {
      logger.warn('Tag not found or access denied', { userId, tagId, workspaceId })
      return createSuccessResponse(
        { error: 'Tag not found or access denied' },
        404
      )
    }

    // Check if collection for this tag already exists (by tag association, not name)
    const existingCollection = await prisma.dashboardTagCollection.findFirst({
      where: {
        userId,
        tags: {
          some: {
            tagId,
            workspaceId
          }
        }
      },
      select: { id: true, name: true }
    })

    if (existingCollection) {
      logger.warn('Collection for this tag already exists', {
        userId,
        tagId,
        existingCollectionName: existingCollection.name
      })
      return createSuccessResponse(
        {
          error: 'Collection for this tag already exists',
          existingCollection: existingCollection.name
        },
        409
      )
    }

    // Get the next position for this user
    const maxPosition = await prisma.dashboardTagCollection.aggregate({
      where: { userId },
      _max: { position: true }
    })
    const nextPosition = (maxPosition._max.position || 0) + 1

    logger.info('Creating dashboard collection from tag', {
      userId,
      tagId,
      tagName: tagDetails.name,
      workspaceName: tagDetails.workspace.name,
      position: position || nextPosition
    })

    // Create collection and tag association in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Use just the tag name for the collection name
      const collectionName = tagDetails.name

      // Create the collection with auto-generated properties from tag
      const collection = await tx.dashboardTagCollection.create({
        data: {
          userId,
          name: collectionName, // Use tag name + workspace name for uniqueness
          color: tagDetails.color, // Use tag color as collection color
          icon: null, // No icon for tag-based collections
          position: position || nextPosition,
          isDefault: isDefault || false,
          isVisible: isVisible ?? true
        },
        select: {
          id: true,
          name: true,
          color: true,
          icon: true,
          position: true,
          isDefault: true,
          isVisible: true,
          createdAt: true,
          updatedAt: true
        }
      })

      // Create the single tag association
      await tx.dashboardCollectionTag.create({
        data: {
          collectionId: collection.id,
          tagId,
          workspaceId,
          position: 0 // Only one tag, so position is 0
        }
      })

      // Fetch the created collection with tag details
      const collectionWithTag = await tx.dashboardTagCollection.findUnique({
        where: { id: collection.id },
        select: {
          id: true,
          name: true,
          color: true,
          icon: true,
          position: true,
          isDefault: true,
          isVisible: true,
          createdAt: true,
          updatedAt: true,
          tags: {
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
            }
          }
        }
      })

      return collectionWithTag!
    })

    logger.success('Dashboard collection created from tag successfully', {
      userId,
      collectionId: result.id,
      collectionName: result.name,
      tagName: tagDetails.name,
      workspaceName: tagDetails.workspace.name
    })

    return createSuccessResponse(
      {
        message: 'Collection created successfully',
        collection: result
      },
      201
    )

  } catch (error) {
    return handleApiError(error, 'Failed to create dashboard collection')
  }
}
