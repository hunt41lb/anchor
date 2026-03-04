// @/app/api/core/workspaces/[workspaceSlug]/search/route.ts

import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import {
  requireAuth,
  handleApiError
} from '@/utils/api/auth-helpers'
import {
  validateQueryParams,
  createSuccessResponse
} from '@/utils/api/request-helpers'
import {
  requireWorkspaceAccess
} from '@/utils/api/workspaces'
import { logger } from '@/utils/logging/logger'

// =====================================
// Query Schema
// =====================================

const SearchQuerySchema = z.object({
  q: z.string().min(1, 'Search query is required').max(255, 'Search query too long'),
  types: z.string().optional().transform(str => 
    str ? str.split(',').filter(type => ['bookmarks', 'tags', 'actions', 'workspaces'].includes(type)) : ['bookmarks', 'tags']
  ),
  limit: z.string().optional().transform(str => Math.min(parseInt(str || '10'), 50)), // Max 50 results
  global: z.string().optional().transform(str => str === 'true') // Enable global search across all workspaces
})

// =====================================
// Types
// =====================================

interface SearchResult {
  id: string
  type: 'bookmark' | 'tag' | 'action' | 'workspace'
  title: string
  subtitle?: string
  url?: string
  color?: string
  badges?: Array<{ name: string; color: string }>
  bookmarkCount?: number
  workspaceName?: string
  workspaceSlug?: string
}

interface SearchResponse {
  query: string
  results: {
    bookmarks: SearchResult[]
    tags: SearchResult[]
    actions: SearchResult[]
    workspaces: SearchResult[]
  }
  totalResults: number
}

// =====================================
// GET - Search workspace content
// =====================================
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('search workspace')
    const { workspaceSlug } = await params

    // Validate query parameters
    const query = validateQueryParams(request, SearchQuerySchema)
    const { q: searchQuery, types, limit, global } = query

    logger.info('Searching content', {
      workspaceSlug,
      userId,
      searchQuery,
      types,
      limit,
      global
    })

    let targetWorkspaces: Array<{ id: string; name: string; slug: string }>
    let workspaceMap: Map<string, { id: string; name: string; slug: string }>

    if (global) {
      // Global search: get all workspaces the user has access to
      logger.info('Performing global search, fetching user workspaces', { userId })
      
      const userWorkspaces = await prisma.workspaceMember.findMany({
        where: {
          userId: userId
        },
        include: {
          workspace: {
            select: {
              id: true,
              name: true,
              slug: true
            }
          }
        }
      })
      
      logger.info('Found user workspaces', { 
        userId, 
        workspaceCount: userWorkspaces.length,
        workspaces: userWorkspaces.map(w => w.workspace.slug)
      })
      
      targetWorkspaces = userWorkspaces.map(member => member.workspace)
      workspaceMap = new Map(targetWorkspaces.map(ws => [ws.id, ws]))
    } else {
      // Single workspace search: check access to specific workspace
      // Only validate workspace access if not doing global search
      const { workspace } = await requireWorkspaceAccess(
        workspaceSlug,
        userId
        // No minimum role - all members can search
      )
      
      targetWorkspaces = [workspace]
      workspaceMap = new Map([[workspace.id, workspace]])
    }

    const results: SearchResponse = {
      query: searchQuery,
      results: {
        bookmarks: [],
        tags: [],
        actions: [],
        workspaces: []
      },
      totalResults: 0
    }

    // Search bookmarks if requested
    if (types.includes('bookmarks') && targetWorkspaces.length > 0) {
      logger.info('Searching bookmarks', { targetWorkspaceCount: targetWorkspaces.length })
      const workspaceIds = targetWorkspaces.map(ws => ws.id)
      const bookmarks = await prisma.bookmark.findMany({
        where: {
          workspaceId: { in: workspaceIds },
          archivedAt: null,
          OR: [
            { title: { contains: searchQuery, mode: 'insensitive' } },
            { description: { contains: searchQuery, mode: 'insensitive' } },
            { url: { contains: searchQuery, mode: 'insensitive' } },
            { domain: { contains: searchQuery, mode: 'insensitive' } }
          ]
        },
        include: {
          tags: {
            include: {
              tag: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  color: true
                }
              }
            }
          }
        },
        orderBy: [
          { updatedAt: 'desc' },
          { createdAt: 'desc' }
        ],
        take: limit
      })

      results.results.bookmarks = bookmarks.map(bookmark => {
        const workspace = workspaceMap.get(bookmark.workspaceId)!
        return {
          id: bookmark.id,
          type: 'bookmark' as const,
          title: bookmark.title,
          subtitle: bookmark.url,
          url: bookmark.url,
          badges: bookmark.tags.map(tagRel => ({
            name: tagRel.tag.name,
            color: tagRel.tag.color
          })).slice(0, 3), // Limit to 3 tags
          workspaceName: workspace.name,
          workspaceSlug: workspace.slug
        }
      })
    }

    // Search tags if requested
    if (types.includes('tags') && targetWorkspaces.length > 0) {
      const workspaceIds = targetWorkspaces.map(ws => ws.id)
      const tags = await prisma.tag.findMany({
        where: {
          workspaceId: { in: workspaceIds },
          name: { contains: searchQuery, mode: 'insensitive' }
        },
        include: {
          parent: {
            include: {
              parent: true // Support 3-level hierarchy
            }
          },
          _count: {
            select: {
              bookmarkTags: {
                where: {
                  bookmark: {
                    archivedAt: null
                  }
                }
              }
            }
          }
        },
        orderBy: [
          { updatedAt: 'desc' },
          { createdAt: 'desc' }
        ],
        take: limit
      })

      // Helper to build hierarchical path
      const buildTagPath = (tag: {
        slug: string
        parent?: {
          slug: string
          parent?: {
            slug: string
          } | null
        } | null
      }): string => {
        const path: string[] = []
        
        // Build path from root to current tag
        if (tag.parent?.parent) {
          path.push(tag.parent.parent.slug) // Grandparent
        }
        if (tag.parent) {
          path.push(tag.parent.slug) // Parent
        }
        path.push(tag.slug) // Current tag
        
        return path.join('/')
      }

      results.results.tags = tags.map(tag => {
        const workspace = workspaceMap.get(tag.workspaceId)!
        return {
          id: tag.id,
          type: 'tag' as const,
          title: tag.name,
          subtitle: `${tag._count.bookmarkTags} bookmark${tag._count.bookmarkTags !== 1 ? 's' : ''}`,
          url: buildTagPath(tag), // Store the full path for navigation
          color: tag.color,
          bookmarkCount: tag._count.bookmarkTags,
          workspaceName: workspace.name,
          workspaceSlug: workspace.slug
        }
      })
    }

    // Add quick actions if requested
    if (types.includes('actions')) {
      const quickActions: SearchResult[] = [
        {
          id: 'create-bookmark',
          type: 'action' as const,
          title: 'Create Bookmark',
          subtitle: 'Add a new bookmark to your workspace'
        },
        {
          id: 'create-tag',
          type: 'action' as const,
          title: 'Create Tag',
          subtitle: 'Add a new tag for organizing'
        }
      ]

      // Filter actions based on search query
      results.results.actions = quickActions.filter(action =>
        action.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        action.subtitle?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    // Search workspaces if requested (only for global search)
    if (types.includes('workspaces') && global && targetWorkspaces.length > 0) {
      const workspaces = targetWorkspaces.filter(workspace =>
        workspace.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        workspace.slug.toLowerCase().includes(searchQuery.toLowerCase())
      ).slice(0, limit)

      // Get bookmark counts for filtered workspaces
      const workspaceBookmarkCounts = await prisma.workspace.findMany({
        where: {
          id: { in: workspaces.map(ws => ws.id) }
        },
        include: {
          _count: {
            select: {
              bookmarks: {
                where: {
                  archivedAt: null
                }
              }
            }
          }
        }
      })

      const bookmarkCountMap = new Map(
        workspaceBookmarkCounts.map(ws => [ws.id, ws._count.bookmarks])
      )

      results.results.workspaces = workspaces.map(workspace => ({
        id: workspace.id,
        type: 'workspace' as const,
        title: workspace.name,
        subtitle: `${bookmarkCountMap.get(workspace.id) || 0} bookmark${bookmarkCountMap.get(workspace.id) !== 1 ? 's' : ''}`,
        url: `/workspaces/${workspace.slug}`,
        workspaceName: workspace.name,
        workspaceSlug: workspace.slug
      }))
    }

    // Calculate total results
    results.totalResults = 
      results.results.bookmarks.length + 
      results.results.tags.length + 
      results.results.actions.length +
      results.results.workspaces.length

    logger.success('Search completed', {
      userId,
      workspaceSlug: global ? 'all' : workspaceSlug,
      searchQuery,
      totalResults: results.totalResults,
      global,
      workspaceCount: targetWorkspaces.length
    })

    return createSuccessResponse(results)

  } catch (error) {
    return handleApiError(error, 'Failed to search workspace')
  }
}