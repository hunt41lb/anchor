// @/hooks/core/workspaces/use-workspace-search.ts

"use client"

import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { logger } from '@/utils/logging/logger'

// =====================================
// Types
// =====================================

export interface SearchResult {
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
  action?: () => void
}

export interface WorkspaceSearchOptions {
  workspaceSlug: string
  query: string
  types?: string[]
  limit?: number
  global?: boolean
}

export interface WorkspaceSearchResponse {
  query: string
  results: {
    bookmarks: SearchResult[]
    tags: SearchResult[]
    actions: SearchResult[]
    workspaces: SearchResult[]
  }
  totalResults: number
}

interface ApiResponse {
  data: WorkspaceSearchResponse
}

// =====================================
// Query Keys
// =====================================

export const workspaceSearchQueryKeys = {
  all: ['workspace-search'] as const,
  searches: () => [...workspaceSearchQueryKeys.all, 'search'] as const,
  search: (workspaceSlug: string, query: string, types: string[], limit: number, global: boolean) =>
    [...workspaceSearchQueryKeys.searches(), workspaceSlug, query, types.join(','), limit, global] as const,
}

// =====================================
// Main Hook
// =====================================

export function useWorkspaceSearch(options: WorkspaceSearchOptions) {
  const {
    workspaceSlug,
    query,
    types = ['bookmarks', 'tags'],
    limit = 10,
    global = false,
  } = options

  // For global search, we don't need a real workspace slug; for workspace search, we do
  const shouldSearch = Boolean(
    query.trim().length >= 1 && 
    (global || (workspaceSlug && workspaceSlug !== '' && workspaceSlug !== 'global'))
  )

  const searchQuery = useQuery<WorkspaceSearchResponse>({
    queryKey: workspaceSearchQueryKeys.search(workspaceSlug || 'global', query.trim(), types, limit, global),
    queryFn: async (): Promise<WorkspaceSearchResponse> => {
      const startTime = Date.now()
      logger.info('Searching', { workspaceSlug, query, types, limit, global })

      // Build query parameters
      const params = new URLSearchParams({
        q: query.trim(),
        limit: limit.toString(),
      })

      if (types.length > 0) {
        params.append('types', types.join(','))
      }

      if (global) {
        params.append('global', 'true')
      }

      // For global search, we still need a workspace slug for the API route structure
      // If doing global search or no real workspace slug, use a placeholder
      const slugForApi = (global || !workspaceSlug || workspaceSlug === 'global') 
        ? 'global' 
        : workspaceSlug
      const url = `/api/core/workspaces/${slugForApi}/search?${params.toString()}`
      const response = await fetch(url)

      if (!response.ok) {
        const errorMessage = `Failed to search workspace: ${response.status} ${response.statusText}`
        logger.error(errorMessage, { workspaceSlug, query, types, responseStatus: response.status })
        throw new Error(errorMessage)
      }

      const result: ApiResponse = await response.json()
      const duration = Date.now() - startTime

      logger.success('Workspace search completed', {
        workspaceSlug,
        query,
        types,
        totalResults: result.data.totalResults,
        searchDuration: `${duration}ms`,
        cacheHit: duration < 50
      })

      return result.data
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

      logger.warn('Retrying workspace search', {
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
        actions: [],
        totalResults: 0
      }
    }

    return {
      bookmarks: searchQuery.data.results.bookmarks || [],
      tags: searchQuery.data.results.tags || [],
      actions: searchQuery.data.results.actions || [],
      workspaces: searchQuery.data.results.workspaces || [],
      totalResults: searchQuery.data.totalResults || 0
    }
  }, [searchQuery.data])

  return {
    // Data
    results,

    // Search metadata
    query: searchQuery.data?.query || query,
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