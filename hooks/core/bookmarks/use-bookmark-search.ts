// @/hooks/core/bookmarks/use-bookmark-search.ts

"use client"

import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { logger } from '@/utils/logging/logger'
import { type Bookmark } from './'

// =====================================
// Types
// =====================================

export type SearchScope = 'all' | 'bookmarks' | 'tags' | 'domains'

export interface BookmarkSearchOptions {
  workspaceSlug: string
  query: string
  limit?: number
  scope?: SearchScope
  include?: string[]
}

export interface BookmarkSearchResponse {
  bookmarks?: Bookmark[]
  tags?: SearchTag[]
  domains?: string[]
  query: string
  scope: SearchScope
  limit: number
  totalResults: number
  stats?: BookmarkStats
  suggestions?: SearchSuggestion[]
  recentSearches?: string[]
}

interface BookmarkStats {
  total: number
  archived: number
  domains: number
  tags: number
}

interface SearchSuggestion {
  type: string
  value: string
  count?: number
}

interface SearchTag {
  id: string
  name: string
  slug: string
  color: string
  _count?: { bookmarkTags: number }
}

interface ApiResponse<T> {
  data?: T
  bookmarks?: Bookmark[]
  tags?: SearchTag[]
  domains?: string[]
  query?: string
  scope?: SearchScope
  limit?: number
  totalResults?: number
  stats?: BookmarkStats
  suggestions?: SearchSuggestion[]
  recentSearches?: string[]
}

// =====================================
// Query Keys
// =====================================

export const searchQueryKeys = {
  all: ['bookmark-search'] as const,
  searches: () => [...searchQueryKeys.all, 'search'] as const,
  search: (workspaceSlug: string, query: string, scope: SearchScope, limit: number) =>
    [...searchQueryKeys.searches(), workspaceSlug, query, scope, limit] as const,
  suggestions: () => [...searchQueryKeys.all, 'suggestions'] as const,
  suggestion: (workspaceSlug: string, query: string) =>
    [...searchQueryKeys.suggestions(), workspaceSlug, query] as const,
}

// =====================================
// Main Hook
// =====================================

export function useBookmarkSearch(options: BookmarkSearchOptions) {
  const {
    workspaceSlug,
    query,
    limit = 10,
    scope = 'all',
    include = []
  } = options

  // Only search if query has meaningful content
  const shouldSearch = query.trim().length >= 1

  const searchQuery = useQuery<BookmarkSearchResponse>({
    queryKey: searchQueryKeys.search(workspaceSlug, query.trim(), scope, limit),
    queryFn: async (): Promise<BookmarkSearchResponse> => {
      const startTime = Date.now()
      logger.info('Searching bookmarks', { workspaceSlug, query, scope, limit })

      // Build query parameters
      const params = new URLSearchParams({
        q: query.trim(),
        limit: limit.toString(),
        scope,
      })

      if (include.length > 0) {
        params.append('include', include.join(','))
      }

      const url = `/api/core/workspaces/${workspaceSlug}/bookmarks/search?${params.toString()}`
      const response = await fetch(url)

      if (!response.ok) {
        const errorMessage = `Failed to search bookmarks: ${response.status} ${response.statusText}`
        logger.error(errorMessage, { workspaceSlug, query, scope, responseStatus: response.status })
        throw new Error(errorMessage)
      }

      const result: ApiResponse<BookmarkSearchResponse> = await response.json()
      const duration = Date.now() - startTime

      // Handle both response formats
      const searchData: BookmarkSearchResponse = result.data || {
        bookmarks: result.bookmarks || [],
        tags: result.tags || [],
        domains: result.domains || [],
        query: result.query || query,
        scope: result.scope || scope,
        limit: result.limit || limit,
        totalResults: result.totalResults || 0,
        stats: result.stats,
        suggestions: result.suggestions,
        recentSearches: result.recentSearches
      }

      logger.success('Bookmark search completed', {
        workspaceSlug,
        query,
        scope,
        totalResults: searchData.totalResults,
        searchDuration: `${duration}ms`,
        cacheHit: duration < 50
      })

      return searchData
    },

    // Search-specific caching
    staleTime: 30 * 1000, // 30 seconds for search results
    gcTime: 2 * 60 * 1000, // Keep for 2 minutes

    // Only fetch when we have a valid query
    enabled: shouldSearch,

    // Don't refetch search results automatically
    refetchOnWindowFocus: false,
    refetchOnMount: false,

    // Faster retry for search
    retry: (failureCount, error) => {
      if (failureCount >= 2) return false

      logger.warn('Retrying bookmark search', {
        attempt: failureCount + 1,
        workspaceSlug,
        query,
        error: error.message
      })
      return true
    },
    retryDelay: 500, // Faster retry for search

    // Better error handling for search
    throwOnError: false,
  })

  // Separate the results by type for easier access
  const results = useMemo(() => {
    if (!searchQuery.data) {
      return {
        bookmarks: [],
        tags: [],
        domains: [],
        totalResults: 0
      }
    }

    return {
      bookmarks: searchQuery.data.bookmarks || [],
      tags: searchQuery.data.tags || [],
      domains: searchQuery.data.domains || [],
      totalResults: searchQuery.data.totalResults || 0
    }
  }, [searchQuery.data])

  return {
    // Data
    results,
    suggestions: searchQuery.data?.suggestions || [],
    recentSearches: searchQuery.data?.recentSearches || [],
    stats: searchQuery.data?.stats,

    // Search metadata
    query: searchQuery.data?.query || query,
    scope: searchQuery.data?.scope || scope,
    limit: searchQuery.data?.limit || limit,
    totalResults: results.totalResults,

    // Loading states
    isLoading: searchQuery.isLoading,
    isSearching: searchQuery.isFetching,
    isError: searchQuery.isError,
    error: searchQuery.error,

    // Utilities
    refetch: searchQuery.refetch,

    // Search control
    canSearch: shouldSearch,

    // Performance info
    lastUpdated: searchQuery.dataUpdatedAt,
    fetchStatus: searchQuery.fetchStatus,
  }
}

// =====================================
// Convenience Hooks
// =====================================

/**
 * Hook for bookmark suggestions based on partial query
 */
export function useBookmarkSuggestions(workspaceSlug: string, query: string) {
  return useBookmarkSearch({
    workspaceSlug,
    query,
    limit: 5,
    scope: 'all',
    include: ['suggestions']
  })
}
