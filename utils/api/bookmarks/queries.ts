// @/utils/api/bookmarks/queries.ts

import { prisma } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import { logger } from '@/utils/logging/logger'
import type {
  BookmarkWithRelations,
  BookmarkFilters,
  BookmarkSortOptions,
  PaginationOptions,
  BookmarkListResponse,
  BookmarkStats
} from './'

// =====================================
// Bookmark Query Functions
// =====================================

/**
 * Get a single bookmark by ID with relations
 */
export async function getBookmarkById(
  bookmarkId: string,
  workspaceId: string
): Promise<BookmarkWithRelations | null> {
  try {
    return await prisma.bookmark.findFirst({
      where: {
        id: bookmarkId,
        workspaceId,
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
  } catch (error) {
    logger.error('Failed to get bookmark by ID', { bookmarkId, workspaceId, error })
    throw error
  }
}

/**
 * Get a bookmark by URL in a workspace
 */
export async function getBookmarkByUrl(
  url: string,
  workspaceId: string
): Promise<BookmarkWithRelations | null> {
  try {
    return await prisma.bookmark.findFirst({
      where: {
        url,
        workspaceId,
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
  } catch (error) {
    logger.error('Failed to get bookmark by URL', { url, workspaceId, error })
    throw error
  }
}

/**
 * List bookmarks with filtering, sorting, and pagination
 */
export async function listBookmarks(
  workspaceId: string,
  filters: BookmarkFilters = {},
  sortOptions: BookmarkSortOptions = {},
  pagination: PaginationOptions = {}
): Promise<BookmarkListResponse> {
  try {
    const {
      search,
      tagIds,
      domains,
      isLocal,
      reachable,
      isArchived,
      isQuickAccess,
      createdAfter,
      createdBefore
    } = filters

    const {
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = sortOptions

    const {
      page = 1,
      pageSize = 50
    } = pagination

    // For tag filtering, we'll use exact tag matching instead of hierarchical expansion
    // This ensures we only see bookmarks with the specific tags requested

    // Build where clause
    const where: Prisma.BookmarkWhereInput = {
      workspaceId,
      ...(isArchived !== undefined && {
        archivedAt: isArchived ? { not: null } : null
      }),
      ...(search && {
        OR: [
          { title: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { url: { contains: search, mode: 'insensitive' } },
          { domain: { contains: search, mode: 'insensitive' } }
        ]
      }),
      ...(tagIds && tagIds.length > 0 && {
        // When multiple tag IDs are provided, bookmarks must have ALL of them (AND logic)
        // This is used for hierarchical tag paths like "Docker > Documentation"
        AND: tagIds.map(tagId => ({
          tags: {
            some: {
              tagId
            }
          }
        }))
      }),
      ...(domains && domains.length > 0 && {
        domain: { in: domains }
      }),
      ...(isLocal !== undefined && { isLocal }),
      ...(reachable !== undefined && { reachable }),
      ...(isQuickAccess !== undefined && { isQuickAccess }),
      ...(createdAfter && {
        createdAt: { gte: createdAfter }
      }),
      ...(createdBefore && {
        createdAt: { lte: createdBefore }
      })
    }

    // Build orderBy
    const orderBy: Prisma.BookmarkOrderByWithRelationInput = {
      [sortBy]: sortOrder
    }

    // Execute queries in parallel
    const [bookmarks, total] = await Promise.all([
      prisma.bookmark.findMany({
        where,
        include: {
          tags: {
            include: {
              tag: true
            }
          }
        },
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.bookmark.count({ where })
    ])

    return {
      bookmarks,
      total,
      page,
      pageSize,
      hasMore: page * pageSize < total
    }
  } catch (error) {
    logger.error('Failed to list bookmarks', { workspaceId, filters, error })
    throw error
  }
}

/**
 * Get bookmarks by domain
 */
export async function getBookmarksByDomain(
  workspaceId: string,
  domain: string,
  includeSubdomains: boolean = false
): Promise<BookmarkWithRelations[]> {
  try {
    const where: Prisma.BookmarkWhereInput = {
      workspaceId,
      archivedAt: null,
      ...(includeSubdomains
        ? { domain }
        : { fullDomain: domain })
    }

    return await prisma.bookmark.findMany({
      where,
      include: {
        tags: {
          include: {
            tag: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })
  } catch (error) {
    logger.error('Failed to get bookmarks by domain', { workspaceId, domain, error })
    throw error
  }
}

/**
 * Get bookmarks by tag
 */
export async function getBookmarksByTag(
  workspaceId: string,
  tagId: string
): Promise<BookmarkWithRelations[]> {
  try {
    return await prisma.bookmark.findMany({
      where: {
        workspaceId,
        archivedAt: null,
        tags: {
          some: {
            tagId
          }
        }
      },
      include: {
        tags: {
          include: {
            tag: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })
  } catch (error) {
    logger.error('Failed to get bookmarks by tag', { workspaceId, tagId, error })
    throw error
  }
}

/**
 * Check if a bookmark URL already exists in workspace
 */
export async function bookmarkUrlExists(
  url: string,
  workspaceId: string,
  excludeId?: string
): Promise<boolean> {
  try {
    const count = await prisma.bookmark.count({
      where: {
        url,
        workspaceId,
        ...(excludeId && { id: { not: excludeId } }),
        archivedAt: null
      }
    })
    return count > 0
  } catch (error) {
    logger.error('Failed to check bookmark URL existence', { url, workspaceId, error })
    throw error
  }
}

/**
 * Get unique domains in workspace
 */
export async function getUniqueDomains(workspaceId: string): Promise<string[]> {
  try {
    const domains = await prisma.bookmark.findMany({
      where: {
        workspaceId,
        archivedAt: null
      },
      select: {
        domain: true
      },
      distinct: ['domain'],
      orderBy: {
        domain: 'asc'
      }
    })

    return domains.map(b => b.domain)
  } catch (error) {
    logger.error('Failed to get unique domains', { workspaceId, error })
    throw error
  }
}

/**
 * Get bookmark statistics for a workspace
 */
export async function getBookmarkStats(workspaceId: string): Promise<BookmarkStats> {
  try {
    const [
      total,
      archived,
      byDomain,
      byTag,
      reachableStats,
      localCount
    ] = await Promise.all([
      // Total bookmarks
      prisma.bookmark.count({
        where: { workspaceId }
      }),

      // Archived bookmarks
      prisma.bookmark.count({
        where: {
          workspaceId,
          archivedAt: { not: null }
        }
      }),

      // Group by domain
      prisma.bookmark.groupBy({
        by: ['domain'],
        where: {
          workspaceId,
          archivedAt: null
        },
        _count: {
          id: true
        }
      }),

      // Group by tag
      prisma.bookmarkTag.groupBy({
        by: ['tagId'],
        where: {
          bookmark: {
            workspaceId,
            archivedAt: null
          }
        },
        _count: {
          bookmarkId: true
        }
      }),

      // Reachability stats
      prisma.bookmark.groupBy({
        by: ['reachable'],
        where: {
          workspaceId,
          archivedAt: null
        },
        _count: {
          id: true
        }
      }),

      // Local bookmarks
      prisma.bookmark.count({
        where: {
          workspaceId,
          isLocal: true,
          archivedAt: null
        }
      })
    ])

    // Transform grouped results
    const domainCounts: Record<string, number> = {}
    byDomain.forEach(item => {
      domainCounts[item.domain] = item._count.id
    })

    const tagCounts: Record<string, number> = {}
    for (const item of byTag) {
      const tag = await prisma.tag.findUnique({
        where: { id: item.tagId },
        select: { name: true }
      })
      if (tag) {
        tagCounts[tag.name] = item._count.bookmarkId
      }
    }

    const reachableCount = reachableStats.find(s => s.reachable === true)?._count.id || 0
    const unreachableCount = reachableStats.find(s => s.reachable === false)?._count.id || 0

    return {
      total,
      archived,
      byDomain: domainCounts,
      byTag: tagCounts,
      reachable: reachableCount,
      unreachable: unreachableCount,
      local: localCount
    }
  } catch (error) {
    logger.error('Failed to get bookmark stats', { workspaceId, error })
    throw error
  }
}

/**
 * Search bookmarks with full-text search
 */
export async function searchBookmarks(
  workspaceId: string,
  query: string,
  limit: number = 10
): Promise<BookmarkWithRelations[]> {
  try {
    return await prisma.bookmark.findMany({
      where: {
        workspaceId,
        archivedAt: null,
        OR: [
          { title: { contains: query, mode: 'insensitive' } },
          { description: { contains: query, mode: 'insensitive' } },
          { url: { contains: query, mode: 'insensitive' } },
          { domain: { contains: query, mode: 'insensitive' } }
        ]
      },
      include: {
        tags: {
          include: {
            tag: true
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: limit
    })
  } catch (error) {
    logger.error('Failed to search bookmarks', { workspaceId, query, error })
    throw error
  }
}
