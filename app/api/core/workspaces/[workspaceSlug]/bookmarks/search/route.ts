// @/app/api/core/workspaces/[workspaceSlug]/bookmarks/search/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAuth, handleApiError } from '@/utils/api/auth-helpers'
import { requireWorkspaceAccess } from '@/utils/api/workspaces'
import {
  searchBookmarks,
  getBookmarkStats,
  getUniqueDomains
} from '@/utils/api/bookmarks'

// =====================================
// Query Schemas
// =====================================

const SearchQuerySchema = z.object({
  // Search parameters
  q: z.string().min(1, 'Search query is required'),
  limit: z.string().transform(str => Math.min(parseInt(str, 10), 50)).default(() => 10),

  // Additional data to include
  include: z.string().transform(str => str.split(',').filter(Boolean)).optional(),

  // Search scope
  scope: z.enum(['all', 'bookmarks', 'tags', 'domains']).default('all'),
})

// =====================================
// GET - Search with Stats and Suggestions
// =====================================

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('search bookmarks')
    const { workspaceSlug } = await params
    const access = await requireWorkspaceAccess(workspaceSlug, userId)

    // Parse query parameters
    const url = new URL(request.url)
    const queryParams = Object.fromEntries(url.searchParams.entries())
    const { q: query, limit, include, scope } = SearchQuerySchema.parse(queryParams)

    // Perform search based on scope
    const searchPromises: Promise<Record<string, unknown>>[] = []

    if (scope === 'all' || scope === 'bookmarks') {
      searchPromises.push(
        searchBookmarks(access.workspace.id, query, limit).then(results => ({
          bookmarks: results
        }))
      )
    }

    if (scope === 'all' || scope === 'tags') {
      searchPromises.push(
        searchTags(access.workspace.id, query, limit).then(results => ({
          tags: results
        }))
      )
    }

    if (scope === 'all' || scope === 'domains') {
      searchPromises.push(
        getUniqueDomains(access.workspace.id).then(domains => ({
          domains: domains.filter(domain =>
            domain.toLowerCase().includes(query.toLowerCase())
          ).slice(0, limit)
        }))
      )
    }

    // Execute all searches in parallel
    const searchResults = await Promise.all(searchPromises)
    const response = searchResults.reduce((acc, result) => ({ ...acc, ...result }), {})

    // Add query info
    response.query = query
    response.scope = scope
    response.limit = limit

    // Add additional data if requested
    if (include) {
      const includePromises: Promise<Record<string, unknown>>[] = []

      if (include.includes('stats')) {
        includePromises.push(
          getBookmarkStats(access.workspace.id).then(stats => ({ stats }))
        )
      }

      if (include.includes('suggestions')) {
        // Generate search suggestions based on query
        includePromises.push(
          generateSearchSuggestions(access.workspace.id, query).then(suggestions => ({
            suggestions
          }))
        )
      }

      if (include.includes('recent_searches')) {
        // This would typically come from user preferences or a search history table
        // For now, we'll return empty array
        includePromises.push(
          Promise.resolve({ recentSearches: [] })
        )
      }

      // Execute all includes in parallel
      const additionalData = await Promise.all(includePromises)
      additionalData.forEach(data => Object.assign(response, data))
    }

    // Add search metadata
    type SearchResponse = {
      bookmarks?: unknown[]
      tags?: unknown[]
      domains?: unknown[]
      [key: string]: unknown
    }
    const typedResponse = response as SearchResponse
    const bookmarks = typedResponse.bookmarks || []
    const tags = typedResponse.tags || []
    const domains = typedResponse.domains || []
    typedResponse.totalResults = bookmarks.length + tags.length + domains.length

    return NextResponse.json(response)
  } catch (error) {
    return handleApiError(error, 'Failed to search bookmarks')
  }
}

// =====================================
// Helper Functions
// =====================================

/**
 * Generate search suggestions based on query and workspace data
 */
async function generateSearchSuggestions(
  workspaceId: string,
  query: string,
  limit: number = 5
): Promise<Array<{ type: string; value: string; count?: number }>> {
  try {
    const suggestions: Array<{ type: string; value: string; count?: number }> = []

    // Get all domains and filter by query
    const domains = await getUniqueDomains(workspaceId)
    const matchingDomains = domains
      .filter(domain => domain.toLowerCase().includes(query.toLowerCase()))
      .slice(0, limit)
      .map(domain => ({ type: 'domain', value: domain }))

    suggestions.push(...matchingDomains)

    // Get popular tags that match query
    const tags = await searchTags(workspaceId, query, limit)
    const tagSuggestions = tags.map(tag => ({
      type: 'tag',
      value: tag.name,
      count: tag._count?.bookmarkTags || 0
    }))

    suggestions.push(...tagSuggestions)

    // Add query variations
    if (query.length > 2) {
      // Suggest partial matches
      const queryVariations = [
        `"${query}"`, // Exact phrase
        `${query}*`, // Wildcard
      ]

      queryVariations.forEach(variation => {
        if (!suggestions.some(s => s.value === variation)) {
          suggestions.push({ type: 'query', value: variation })
        }
      })
    }

    return suggestions.slice(0, limit)
  } catch {
    // If suggestions fail, don't break the search
    return []
  }
}

/**
 * Search tags with bookmark count
 */
async function searchTags(
  workspaceId: string,
  query: string,
  limit: number
): Promise<Array<{
  id: string
  name: string
  slug: string
  color: string
  _count?: { bookmarkTags: number }
}>> {
  try {
    // Import here to avoid circular dependencies
    const { prisma } = await import('@/lib/prisma')

    return await prisma.tag.findMany({
      where: {
        workspaceId,
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { slug: { contains: query, mode: 'insensitive' } }
        ]
      },
      include: {
        _count: {
          select: { bookmarkTags: true }
        }
      },
      orderBy: [
        { name: 'asc' }
      ],
      take: limit
    })
  } catch {
    return []
  }
}
