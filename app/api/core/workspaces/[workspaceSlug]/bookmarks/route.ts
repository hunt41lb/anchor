// @/app/api/core/workspaces/[workspaceSlug]/bookmarks/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAuth, handleApiError, ApiErrors } from '@/utils/api/auth-helpers'
import { requireWorkspaceAccess } from '@/utils/api/workspaces'
import { WorkspaceRole } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import {
  CreateBookmarkSchema,
  BookmarkFilterSchema
} from '@/schemas/bookmark'
import {
  listBookmarks,
  createBookmark,
  getUniqueDomains,
  getBookmarkStats,
  bulkArchiveBookmarks,
  bulkDeleteBookmarks,
  manageBookmarkTags,
  validateTagsBelongToWorkspace,
  validateBulkBookmarkOperation,
  validateBookmarkLimits,
  type BookmarkSortOptions,
  type PaginationOptions
} from '@/utils/api/bookmarks'
import { listTags } from '@/utils/api/tags'
import { autoTagBookmarkV2, applyAutoTagsToBookmarkV2 } from '@/utils/api/auto-tags'

// =====================================
// Query Schemas
// =====================================

const BookmarkListQuerySchema = z.object({
  // Filtering
  search: z.string().optional(),
  tagIds: z.string().transform(str => str.split(',').filter(Boolean)).optional(),
  domains: z.string().transform(str => str.split(',').filter(Boolean)).optional(),
  isLocal: z.string().transform(str => str === 'true').optional(),
  reachable: z.string().transform(str => str === 'true').optional(),
  isArchived: z.string().transform(str => str === 'true').optional(),
  isQuickAccess: z.string().transform(str => str === 'true').optional(),
  createdAfter: z.string().transform(str => new Date(str)).optional(),
  createdBefore: z.string().transform(str => new Date(str)).optional(),

  // Sorting
  sortBy: z.enum(['createdAt', 'updatedAt', 'title', 'domain']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),

  // Pagination
  page: z.string().optional(),
  limit: z.string().optional(),

  // Includes (what additional data to return)
  include: z.string().transform(str => str.split(',').filter(Boolean)).optional(),
})

const BulkOperationSchema = z.object({
  operation: z.enum(['archive', 'delete', 'add_tags', 'remove_tags', 'replace_tags']),
  bookmarkIds: z.array(z.string()).min(1, 'At least one bookmark ID required'),
  tagIds: z.array(z.string()).optional(), // Required for tag operations
})

// =====================================
// GET - List Bookmarks with Filtering
// =====================================

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('list bookmarks')
    const { workspaceSlug } = await params
    const access = await requireWorkspaceAccess(workspaceSlug, userId)

    // Parse query parameters
    const url = new URL(request.url)
    const queryParams = Object.fromEntries(url.searchParams.entries())
    const parsed = BookmarkListQuerySchema.parse(queryParams)

    // Extract with defaults
    const {
      search,
      tagIds,
      domains,
      isLocal,
      reachable,
      isArchived,
      isQuickAccess,
      createdAfter,
      createdBefore,
      sortBy,
      sortOrder,
      include
    } = parsed

    // Handle pagination with defaults
    const page = parsed.page ? parseInt(parsed.page, 10) : 1
    const limit = parsed.limit ? Math.min(parseInt(parsed.limit, 10), 100) : 50

    // Build filters - validate with schema
    const filters = BookmarkFilterSchema.parse({
      ...(search && { search }),
      ...(tagIds && { tagIds }),
      ...(domains && { domains }),
      ...(isLocal !== undefined && { isLocal }),
      ...(reachable !== undefined && { reachable }),
      ...(isArchived !== undefined && { isArchived }),
      ...(isQuickAccess !== undefined && { isQuickAccess }),
      ...(createdAfter && { createdAfter }),
      ...(createdBefore && { createdBefore })
    })

    const sortOptions: BookmarkSortOptions = { sortBy, sortOrder }
    const pagination: PaginationOptions = { page, pageSize: limit }

    // Get bookmarks
    const bookmarksResult = await listBookmarks(
      access.workspace.id,
      filters,
      sortOptions,
      pagination
    )

    // Build response with additional data based on include parameter
    const response: Record<string, unknown> = {
      ...bookmarksResult,
      filters: {
        search,
        tagIds,
        domains,
        isLocal,
        reachable,
        isArchived,
        isQuickAccess,
        createdAfter,
        createdBefore
      },
      sort: { sortBy, sortOrder }
    }

    // Add additional data if requested
    if (include) {
      const includePromises: Promise<Record<string, unknown>>[] = []

      if (include.includes('stats')) {
        includePromises.push(
          getBookmarkStats(access.workspace.id).then(stats => ({ stats }))
        )
      }

      if (include.includes('domains')) {
        includePromises.push(
          getUniqueDomains(access.workspace.id).then(domains => ({ availableDomains: domains }))
        )
      }

      if (include.includes('tags')) {
        includePromises.push(
          listTags(access.workspace.id).then(tags => ({ availableTags: tags }))
        )
      }

      // Execute all includes in parallel
      const additionalData = await Promise.all(includePromises)
      additionalData.forEach(data => Object.assign(response, data))
    }

    return NextResponse.json(response)
  } catch (error) {
    return handleApiError(error, 'Failed to list bookmarks')
  }
}

// =====================================
// POST - Create Bookmark
// =====================================

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('create bookmark')
    const { workspaceSlug } = await params
    const access = await requireWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.WRITE
    )

    const body = await request.json()
    const data = CreateBookmarkSchema.parse(body)

    // Validate bookmark limits
    await validateBookmarkLimits(access.workspace.id)

    // Extract skipAutoTagging flag if provided (default to false)
    const skipAutoTagging = body.skipAutoTagging === true

    // Validate user-provided tags belong to workspace
    if (data.tagIds) {
      await validateTagsBelongToWorkspace(data.tagIds, access.workspace.id)
    }

    // Create bookmark
    const bookmark = await createBookmark({
      ...data,
      workspaceId: access.workspace.id,
      createdById: userId,
      // Let the operation function handle domain extraction
      domain: '', // Will be calculated
      fullDomain: '', // Will be calculated
      // Don't override isLocal - let it pass through from the request
    })

    // Apply auto-tagging if not skipped
    let autoTagResult = null
    if (!skipAutoTagging && bookmark.url) {
      try {
        autoTagResult = await autoTagBookmarkV2({
          workspaceId: access.workspace.id,
          url: bookmark.url,
          skipAutoTagging: false,
        })

        // Apply auto-generated tags to the bookmark
        if (autoTagResult.tags.length > 0) {
          const tagIds = autoTagResult.tags.map(tag => tag.id)
          await applyAutoTagsToBookmarkV2(bookmark.id, tagIds)
          
          // Fetch the updated bookmark with all tags
          const updatedBookmark = await prisma.bookmark.findUnique({
            where: { id: bookmark.id },
            include: {
              tags: {
                include: {
                  tag: true
                }
              }
            }
          })
          
          if (updatedBookmark) {
            Object.assign(bookmark, updatedBookmark)
          }
        }
      } catch (error) {
        // Log auto-tagging error but don't fail the bookmark creation
        console.error('Auto-tagging failed:', error)
        // Could optionally include this in the response as a warning
      }
    }

    // Get updated stats for optimistic updates
    const [stats, domains] = await Promise.all([
      getBookmarkStats(access.workspace.id),
      getUniqueDomains(access.workspace.id)
    ])

    return NextResponse.json({
      bookmark,
      stats,
      domains,
      totalCount: stats.total,
      autoTagging: autoTagResult ? {
        applied: true,
        createdTags: autoTagResult.createdTags.map(t => ({
          id: t.id,
          name: t.name,
          color: t.color
        })),
        existingTags: autoTagResult.existingTags.map(t => ({
          id: t.id,
          name: t.name,
          color: t.color
        })),
        errors: autoTagResult.errors
      } : {
        applied: skipAutoTagging ? false : !!autoTagResult,
        skipped: skipAutoTagging
      }
    }, { status: 201 })
  } catch (error) {
    return handleApiError(error, 'Failed to create bookmark')
  }
}

// =====================================
// PATCH - Bulk Operations
// =====================================

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('bulk bookmark operations')
    const { workspaceSlug } = await params

    const body = await request.json()
    const { operation, bookmarkIds, tagIds } = BulkOperationSchema.parse(body)

    // Determine required role based on operation
    const requiredRole = operation === 'delete' ? WorkspaceRole.ADMIN : WorkspaceRole.WRITE
    const access = await requireWorkspaceAccess(workspaceSlug, userId, requiredRole)

    // Validate bookmarks belong to workspace
    const validBookmarkIds = await validateBulkBookmarkOperation(
      bookmarkIds,
      access.workspace.id,
      access,
      operation === 'delete' ? 'delete' : operation === 'archive' ? 'archive' : 'tag'
    )

    let result

    switch (operation) {
      case 'archive':
        result = await bulkArchiveBookmarks(validBookmarkIds, access.workspace.id)
        break

      case 'delete':
        result = await bulkDeleteBookmarks(validBookmarkIds, access.workspace.id)
        break

      case 'add_tags':
      case 'remove_tags':
      case 'replace_tags':
        if (!tagIds || tagIds.length === 0) {
          throw ApiErrors.validation('Tag IDs required for tag operations')
        }

        await validateTagsBelongToWorkspace(tagIds, access.workspace.id)

        const tagOperation = operation === 'add_tags' ? 'add' :
                           operation === 'remove_tags' ? 'remove' : 'replace'

        result = await manageBookmarkTags(
          {
            bookmarkIds: validBookmarkIds,
            tagIds,
            operation: tagOperation
          },
          access.workspace.id
        )
        break

      default:
        throw ApiErrors.validation('Invalid bulk operation')
    }

    // Get updated stats
    const stats = await getBookmarkStats(access.workspace.id)

    return NextResponse.json({
      result,
      stats,
      operation,
      processedCount: validBookmarkIds.length
    })
  } catch (error) {
    return handleApiError(error, 'Failed to perform bulk operation')
  }
}
