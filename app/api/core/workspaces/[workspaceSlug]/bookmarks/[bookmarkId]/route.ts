// @/app/api/core/workspaces/[workspaceSlug]/bookmarks/[bookmarkId]/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAuth, handleApiError, ApiErrors } from '@/utils/api/auth-helpers'
import { requireWorkspaceAccess } from '@/utils/api/workspaces'
import { WorkspaceRole } from '@prisma/client'
import {
  UpdateBookmarkSchema
} from '@/schemas/bookmark'
import {
  getBookmarkById,
  updateBookmark,
  deleteBookmark,
  manageBookmarkTags,
  validateBookmarkPermissions,
  validateTagsBelongToWorkspace,
  getBookmarkStats
} from '@/utils/api/bookmarks'

// =====================================
// Query Schemas
// =====================================

const BookmarkDetailQuerySchema = z.object({
  include: z.string().transform(str => str.split(',').filter(Boolean)).optional(),
})

const BookmarkUpdateSchema = z.object({
  // Bookmark update data
  bookmark: UpdateBookmarkSchema.optional(),

  // Tag operations (can be combined with bookmark updates)
  addTags: z.array(z.string()).optional(),
  removeTags: z.array(z.string()).optional(),
  replaceTags: z.array(z.string()).optional(),
})

// =====================================
// GET - Get Individual Bookmark
// =====================================

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string; bookmarkId: string }> }
) {
  try {
    const { userId } = await requireAuth('get bookmark')
    const { workspaceSlug, bookmarkId } = await params
    const access = await requireWorkspaceAccess(workspaceSlug, userId)

    // Parse query parameters
    const url = new URL(request.url)
    const queryParams = Object.fromEntries(url.searchParams.entries())
    const { include } = BookmarkDetailQuerySchema.parse(queryParams)

    // Validate bookmark permissions
    await validateBookmarkPermissions(
      bookmarkId,
      access.workspace.id,
      access,
      'view'
    )

    // Get bookmark
    const bookmark = await getBookmarkById(bookmarkId, access.workspace.id)

    if (!bookmark) {
      throw ApiErrors.notFound('Bookmark')
    }

    // Build response
    const response: Record<string, unknown> = { bookmark }

    // Add additional data if requested
    if (include) {
      const includePromises: Promise<Record<string, unknown>>[] = []

      if (include.includes('stats')) {
        includePromises.push(
          getBookmarkStats(access.workspace.id).then(stats => ({ stats }))
        )
      }

      // Add related bookmarks from same domain
      if (include.includes('related')) {
        includePromises.push(
          // Get other bookmarks from the same domain (limit 5)
          import('@/utils/api/bookmarks').then(({ getBookmarksByDomain }) =>
            getBookmarksByDomain(access.workspace.id, bookmark.domain, true)
              .then(related => ({
                relatedBookmarks: related
                  .filter(b => b.id !== bookmark.id)
                  .slice(0, 5)
              }))
          )
        )
      }

      // Execute all includes in parallel
      const additionalData = await Promise.all(includePromises)
      additionalData.forEach(data => Object.assign(response, data))
    }

    return NextResponse.json(response)
  } catch (error) {
    return handleApiError(error, 'Failed to get bookmark')
  }
}

// =====================================
// PATCH - Update Bookmark and/or Tags
// =====================================

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string; bookmarkId: string }> }
) {
  try {
    const { userId } = await requireAuth('update bookmark')
    const { workspaceSlug, bookmarkId } = await params
    const access = await requireWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.WRITE
    )

    const body = await request.json()
    const { bookmark: bookmarkData, addTags, removeTags, replaceTags } = BookmarkUpdateSchema.parse(body)

    // Validate bookmark permissions
    await validateBookmarkPermissions(
      bookmarkId,
      access.workspace.id,
      access,
      'edit'
    )

    // Validate all tag operations
    const allTagIds = [
      ...(addTags || []),
      ...(removeTags || []),
      ...(replaceTags || [])
    ]

    if (allTagIds.length > 0) {
      await validateTagsBelongToWorkspace(allTagIds, access.workspace.id)
    }

    // Update bookmark data if provided
    if (bookmarkData) {
      await updateBookmark(
        bookmarkId,
        access.workspace.id,
        bookmarkData
      )
    }

    // Handle tag operations
    if (replaceTags) {
      // Replace all tags
      await manageBookmarkTags(
        {
          bookmarkIds: [bookmarkId],
          tagIds: replaceTags,
          operation: 'replace'
        },
        access.workspace.id
      )
    } else {
      // Add tags if specified
      if (addTags && addTags.length > 0) {
        await manageBookmarkTags(
          {
            bookmarkIds: [bookmarkId],
            tagIds: addTags,
            operation: 'add'
          },
          access.workspace.id
        )
      }

      // Remove tags if specified
      if (removeTags && removeTags.length > 0) {
        await manageBookmarkTags(
          {
            bookmarkIds: [bookmarkId],
            tagIds: removeTags,
            operation: 'remove'
          },
          access.workspace.id
        )
      }
    }

    // Get final updated bookmark with all relations
    const finalBookmark = await getBookmarkById(bookmarkId, access.workspace.id)

    if (!finalBookmark) {
      throw ApiErrors.notFound('Bookmark')
    }

    // Get updated stats for client cache updates
    const stats = await getBookmarkStats(access.workspace.id)

    return NextResponse.json({
      bookmark: finalBookmark,
      stats,
      operations: {
        bookmarkUpdated: !!bookmarkData,
        tagsAdded: addTags?.length || 0,
        tagsRemoved: removeTags?.length || 0,
        tagsReplaced: !!replaceTags
      }
    })
  } catch (error) {
    return handleApiError(error, 'Failed to update bookmark')
  }
}

// =====================================
// DELETE - Delete Bookmark
// =====================================

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string; bookmarkId: string }> }
) {
  try {
    const { userId } = await requireAuth('delete bookmark')
    const { workspaceSlug, bookmarkId } = await params
    const access = await requireWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.ADMIN // Only admins can delete bookmarks
    )

    // Validate bookmark permissions
    await validateBookmarkPermissions(
      bookmarkId,
      access.workspace.id,
      access,
      'delete'
    )

    // Get bookmark info before deletion for response
    const bookmark = await getBookmarkById(bookmarkId, access.workspace.id)

    if (!bookmark) {
      throw ApiErrors.notFound('Bookmark')
    }

    // Delete bookmark
    await deleteBookmark(bookmarkId, access.workspace.id)

    // Get updated stats
    const stats = await getBookmarkStats(access.workspace.id)

    return NextResponse.json({
      success: true,
      deletedBookmark: {
        id: bookmark.id,
        title: bookmark.title,
        url: bookmark.url,
        domain: bookmark.domain
      },
      stats,
      totalCount: stats.total
    })
  } catch (error) {
    return handleApiError(error, 'Failed to delete bookmark')
  }
}
