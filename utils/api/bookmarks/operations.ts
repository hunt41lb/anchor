// @/utils/api/bookmarks/operations.ts

import { prisma } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import { logger } from '@/utils/logging/logger'
import { extractDomainInfo, isLocalUrl } from '@/schemas/bookmark'
import type {
  CreateBookmarkData,
  UpdateBookmarkData,
  BookmarkWithRelations,
  BulkOperationResult,
  TagAssignmentOperation
} from './'

// =====================================
// Bookmark Operation Functions
// =====================================

/**
 * Create a new bookmark with tags
 */
export async function createBookmark(
  data: CreateBookmarkData
): Promise<BookmarkWithRelations> {
  try {
    const { tagIds, ...bookmarkData } = data

    // Extract domain info if not provided
    if (!bookmarkData.domain || !bookmarkData.fullDomain) {
      const domainInfo = extractDomainInfo(bookmarkData.url)
      bookmarkData.domain = domainInfo.domain
      bookmarkData.subdomain = domainInfo.subdomain
      bookmarkData.fullDomain = domainInfo.fullDomain
    }

    // Set isLocal if not explicitly provided (null or undefined)
    // If false is explicitly provided, respect that choice
    if (bookmarkData.isLocal == null) {
      bookmarkData.isLocal = isLocalUrl(bookmarkData.url)
    }

    // Create bookmark with tags in a transaction
    const bookmark = await prisma.$transaction(async (tx) => {
      // Create the bookmark
      const newBookmark = await tx.bookmark.create({
        data: {
          ...bookmarkData,
          metadata: (bookmarkData.metadata || {}) as Prisma.InputJsonValue
        },
        include: {
          tags: {
            include: {
              tag: true
            }
          }
        }
      })

      // Assign tags if provided
      if (tagIds && tagIds.length > 0) {
        await tx.bookmarkTag.createMany({
          data: tagIds.map(tagId => ({
            bookmarkId: newBookmark.id,
            tagId
          }))
        })

        // Fetch the bookmark with tags
        const bookmarkWithTags = await tx.bookmark.findUnique({
          where: { id: newBookmark.id },
          include: {
            tags: {
              include: {
                tag: true
              }
            }
          }
        })

        if (!bookmarkWithTags) {
          throw new Error('Failed to fetch created bookmark')
        }

        return bookmarkWithTags
      }

      return newBookmark
    })

    if (!bookmark) {
      throw new Error('Failed to create bookmark')
    }

    logger.info('Bookmark created', {
      bookmarkId: bookmark.id,
      workspaceId: bookmark.workspaceId,
      url: bookmark.url
    })

    return bookmark
  } catch (error) {
    logger.error('Failed to create bookmark', { data, error })
    throw error
  }
}

/**
 * Update a bookmark
 */
export async function updateBookmark(
  bookmarkId: string,
  workspaceId: string,
  data: UpdateBookmarkData
): Promise<BookmarkWithRelations> {
  try {
    // Create a mutable copy of the data
    const updateData = { ...data } as UpdateBookmarkData

    // If URL is being updated, recalculate domain info
    if (updateData.url) {
      const domainInfo = extractDomainInfo(updateData.url)
      updateData.domain = domainInfo.domain
      updateData.subdomain = domainInfo.subdomain
      updateData.fullDomain = domainInfo.fullDomain

      // Recalculate isLocal flag
      const isLocal = isLocalUrl(updateData.url)
      // Only update isLocal if not explicitly set in data
      if (updateData.isLocal === undefined) {
        // Explicit assignment with type assertion to satisfy TypeScript
        Object.assign(updateData, { isLocal })
      }
    }

    const bookmark = await prisma.bookmark.update({
      where: {
        id: bookmarkId,
        workspaceId // Ensure bookmark belongs to workspace
      },
      data: {
        ...updateData,
        metadata: updateData.metadata as Prisma.InputJsonValue
      },
      include: {
        tags: {
          include: {
            tag: true
          }
        }
      }
    })

    logger.info('Bookmark updated', { bookmarkId, workspaceId })
    return bookmark
  } catch (error) {
    logger.error('Failed to update bookmark', { bookmarkId, workspaceId, data, error })
    throw error
  }
}

/**
 * Delete a bookmark permanently
 */
export async function deleteBookmark(
  bookmarkId: string,
  workspaceId: string
): Promise<void> {
  try {
    await prisma.bookmark.delete({
      where: {
        id: bookmarkId,
        workspaceId // Ensure bookmark belongs to workspace
      }
    })

    logger.info('Bookmark deleted', { bookmarkId, workspaceId })
  } catch (error) {
    logger.error('Failed to delete bookmark', { bookmarkId, workspaceId, error })
    throw error
  }
}

/**
 * Archive a bookmark (soft delete)
 */
export async function archiveBookmark(
  bookmarkId: string,
  workspaceId: string
): Promise<BookmarkWithRelations> {
  try {
    const bookmark = await prisma.bookmark.update({
      where: {
        id: bookmarkId,
        workspaceId
      },
      data: {
        archivedAt: new Date()
      },
      include: {
        tags: {
          include: {
            tag: true
          }
        }
      }
    })

    logger.info('Bookmark archived', { bookmarkId, workspaceId })
    return bookmark
  } catch (error) {
    logger.error('Failed to archive bookmark', { bookmarkId, workspaceId, error })
    throw error
  }
}

/**
 * Restore an archived bookmark
 */
export async function restoreBookmark(
  bookmarkId: string,
  workspaceId: string
): Promise<BookmarkWithRelations> {
  try {
    const bookmark = await prisma.bookmark.update({
      where: {
        id: bookmarkId,
        workspaceId
      },
      data: {
        archivedAt: null
      },
      include: {
        tags: {
          include: {
            tag: true
          }
        }
      }
    })

    logger.info('Bookmark restored', { bookmarkId, workspaceId })
    return bookmark
  } catch (error) {
    logger.error('Failed to restore bookmark', { bookmarkId, workspaceId, error })
    throw error
  }
}

/**
 * Bulk create bookmarks
 */
export async function bulkCreateBookmarks(
  bookmarks: CreateBookmarkData[]
): Promise<BulkOperationResult> {
  const result: BulkOperationResult = {
    success: 0,
    failed: 0,
    errors: []
  }

  for (const bookmarkData of bookmarks) {
    try {
      await createBookmark(bookmarkData)
      result.success++
    } catch (error) {
      result.failed++
      result.errors.push({
        url: bookmarkData.url,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  }

  logger.info('Bulk bookmark creation completed', result)
  return result
}

/**
 * Bulk archive bookmarks
 */
export async function bulkArchiveBookmarks(
  bookmarkIds: string[],
  workspaceId: string
): Promise<BulkOperationResult> {
  try {
    const updateResult = await prisma.bookmark.updateMany({
      where: {
        id: { in: bookmarkIds },
        workspaceId,
        archivedAt: null
      },
      data: {
        archivedAt: new Date()
      }
    })

    const result: BulkOperationResult = {
      success: updateResult.count,
      failed: bookmarkIds.length - updateResult.count,
      errors: []
    }

    logger.info('Bulk bookmark archive completed', { workspaceId, ...result })
    return result
  } catch (error) {
    logger.error('Failed to bulk archive bookmarks', { bookmarkIds, workspaceId, error })
    throw error
  }
}

/**
 * Bulk delete bookmarks permanently
 */
export async function bulkDeleteBookmarks(
  bookmarkIds: string[],
  workspaceId: string
): Promise<BulkOperationResult> {
  try {
    const deleteResult = await prisma.bookmark.deleteMany({
      where: {
        id: { in: bookmarkIds },
        workspaceId
      }
    })

    const result: BulkOperationResult = {
      success: deleteResult.count,
      failed: bookmarkIds.length - deleteResult.count,
      errors: []
    }

    logger.info('Bulk bookmark deletion completed', { workspaceId, ...result })
    return result
  } catch (error) {
    logger.error('Failed to bulk delete bookmarks', { bookmarkIds, workspaceId, error })
    throw error
  }
}

/**
 * Manage tags for bookmarks (add, remove, or replace)
 */
export async function manageBookmarkTags(
  operation: TagAssignmentOperation,
  workspaceId: string
): Promise<BulkOperationResult> {
  const { bookmarkIds, tagIds, operation: op } = operation

  try {
    // Verify all bookmarks belong to workspace
    const validBookmarks = await prisma.bookmark.findMany({
      where: {
        id: { in: bookmarkIds },
        workspaceId
      },
      select: { id: true }
    })

    const validBookmarkIds = validBookmarks.map(b => b.id)
    const invalidCount = bookmarkIds.length - validBookmarkIds.length

    // Verify all tags belong to workspace
    const validTags = await prisma.tag.findMany({
      where: {
        id: { in: tagIds },
        workspaceId
      },
      select: { id: true }
    })

    const validTagIds = validTags.map(t => t.id)

    if (validTagIds.length === 0) {
      return {
        success: 0,
        failed: bookmarkIds.length,
        errors: [{ error: 'No valid tags found for workspace' }]
      }
    }

    let successCount = 0

    await prisma.$transaction(async (tx) => {
      if (op === 'replace') {
        // Remove all existing tags first
        await tx.bookmarkTag.deleteMany({
          where: {
            bookmarkId: { in: validBookmarkIds }
          }
        })
      } else if (op === 'remove') {
        // Remove specific tags
        await tx.bookmarkTag.deleteMany({
          where: {
            bookmarkId: { in: validBookmarkIds },
            tagId: { in: validTagIds }
          }
        })
        successCount = validBookmarkIds.length
        return
      }

      // Add tags (for both 'add' and 'replace' operations)
      if (op === 'add' || op === 'replace') {
        const bookmarkTags: Array<{ bookmarkId: string; tagId: string }> = []

        for (const bookmarkId of validBookmarkIds) {
          for (const tagId of validTagIds) {
            bookmarkTags.push({ bookmarkId, tagId })
          }
        }

        // Use createMany with skipDuplicates for 'add' operation
        await tx.bookmarkTag.createMany({
          data: bookmarkTags,
          skipDuplicates: op === 'add'
        })

        successCount = validBookmarkIds.length
      }
    })

    const result: BulkOperationResult = {
      success: successCount,
      failed: invalidCount,
      errors: invalidCount > 0
        ? [{ error: `${invalidCount} bookmarks not found in workspace` }]
        : []
    }

    logger.info('Bookmark tag management completed', {
      workspaceId,
      operation: op,
      ...result
    })

    return result
  } catch (error) {
    logger.error('Failed to manage bookmark tags', { operation, workspaceId, error })
    throw error
  }
}

/**
 * Update bookmark reachability status
 */
export async function updateBookmarkReachability(
  bookmarkId: string,
  workspaceId: string,
  reachable: boolean
): Promise<void> {
  try {
    await prisma.bookmark.update({
      where: {
        id: bookmarkId,
        workspaceId
      },
      data: {
        reachable,
        updatedAt: new Date()
      }
    })

    logger.info('Bookmark reachability updated', {
      bookmarkId,
      workspaceId,
      reachable
    })
  } catch (error) {
    logger.error('Failed to update bookmark reachability', {
      bookmarkId,
      workspaceId,
      reachable,
      error
    })
    throw error
  }
}

/**
 * Bulk update bookmark reachability
 */
export async function bulkUpdateBookmarkReachability(
  updates: Array<{ bookmarkId: string; reachable: boolean }>,
  workspaceId: string
): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      for (const { bookmarkId, reachable } of updates) {
        await tx.bookmark.update({
          where: {
            id: bookmarkId,
            workspaceId
          },
          data: {
            reachable,
            updatedAt: new Date()
          }
        })
      }
    })

    logger.info('Bulk bookmark reachability update completed', {
      workspaceId,
      count: updates.length
    })
  } catch (error) {
    logger.error('Failed to bulk update bookmark reachability', {
      workspaceId,
      updates,
      error
    })
    throw error
  }
}
