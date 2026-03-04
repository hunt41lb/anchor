// @/hooks/core/tags/use-lightweight-tags.ts

"use client"

import { useQuery } from '@tanstack/react-query'
import { logger } from '@/utils/logging/logger'
import {
  type LightweightTagListResponse,
  type TagsQuery,
  isLightweightResponse
} from '@/utils/api/tags/client-types'

// =====================================
// Types
// =====================================

export type LightweightTagsResponse = LightweightTagListResponse
export type LightweightTagsQueryOptions = Partial<Omit<TagsQuery, 'includeUsage'>>

// =====================================
// Query Key Extensions
// =====================================

export const lightweightTagQueryKeys = {
  workspace: (workspaceSlug: string) => ['tags', workspaceSlug, 'lightweight'] as const,
  list: (workspaceSlug: string, options?: LightweightTagsQueryOptions) =>
    ['tags', workspaceSlug, 'lightweight', 'list', options] as const,
}

// =====================================
// Helper Functions
// =====================================

function buildLightweightTagsQueryParams(options: LightweightTagsQueryOptions): URLSearchParams {
  const params = new URLSearchParams()

  // Always set lightweight=true for this hook
  params.set('lightweight', 'true')

  if (options.parentId !== undefined) params.set('parentId', options.parentId)
  if (options.depth !== undefined) params.set('depth', options.depth.toString())
  if (options.orderBy) params.set('orderBy', options.orderBy)
  if (options.order) params.set('order', options.order)
  if (options.limit !== undefined) params.set('limit', options.limit.toString())
  if (options.offset !== undefined) params.set('offset', options.offset.toString())

  return params
}

function handleApiResponse<T>(result: unknown): T {
  const typedResult = result as { success?: boolean; data?: T; error?: string }
  if (typedResult.success && typedResult.data) {
    return typedResult.data
  }
  throw new Error(typedResult.error || 'API request failed')
}

// =====================================
// Main Hook
// =====================================

/**
 * Hook for fetching lightweight tags optimized for sidebar display
 * - 70% smaller response size
 * - No usage counts or full children arrays
 * - Perfect for initial loading and navigation
 */
export function useLightweightTags(
  workspaceSlug: string,
  options: LightweightTagsQueryOptions = {}
) {
  // Default options optimized for sidebar
  const queryOptions: LightweightTagsQueryOptions = {
    orderBy: 'position',
    order: 'asc',
    limit: 15, // Sidebar-optimized limit
    offset: 0,
    ...options
  }

  const tagsQuery = useQuery<LightweightTagListResponse>({
    queryKey: lightweightTagQueryKeys.list(workspaceSlug, queryOptions),
    queryFn: async (): Promise<LightweightTagListResponse> => {
      if (!workspaceSlug) {
        throw new Error('Workspace slug is required')
      }

      logger.info('Fetching lightweight tags', {
        workspaceSlug,
        options: queryOptions
      })

      const params = buildLightweightTagsQueryParams(queryOptions)
      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tags?${params}`
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || `Failed to fetch tags: ${response.status}`
        logger.error('Fetch lightweight tags failed', {
          workspaceSlug,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse<LightweightTagListResponse>(result)

      // Verify this is actually a lightweight response
      if (!isLightweightResponse(data)) {
        logger.warn('Expected lightweight response but got full response', {
          workspaceSlug,
          responseType: 'full'
        })
      }

      logger.success('Lightweight tags fetched successfully', {
        workspaceSlug,
        tagCount: data.tags.length,
        totalCount: data.pagination.total,
        hasMoreTags: data.pagination.hasMoreTags
      })

      return data
    },
    enabled: !!workspaceSlug,
    staleTime: 10 * 60 * 1000, // 10 minutes - aggressive caching for performance
    gcTime: 15 * 60 * 1000, // 15 minutes
    retry: 2,
    refetchOnWindowFocus: false, // Prevent unnecessary refetches
    refetchOnMount: false, // Use cached data when possible
  })

  return {
    // Data
    tags: tagsQuery.data?.tags || [],
    pagination: tagsQuery.data?.pagination,
    meta: tagsQuery.data?.meta,

    // Loading states
    isLoading: tagsQuery.isLoading,
    isError: tagsQuery.isError,
    error: tagsQuery.error,

    // Pagination helpers
    hasMore: tagsQuery.data?.pagination.hasMore || false,
    hasMoreTags: tagsQuery.data?.pagination.hasMoreTags || false,
    totalCount: tagsQuery.data?.pagination.total || 0,

    // Actions
    refetch: tagsQuery.refetch,

    // Raw query for advanced usage
    query: tagsQuery,
  }
}

// =====================================
// Specialized Lightweight Hooks
// =====================================

/**
 * Hook for sidebar tag display - extremely fast loading
 * - Limited to 15 most relevant tags
 * - Optimized for navigation
 */
export function useSidebarTags(workspaceSlug: string) {
  return useLightweightTags(workspaceSlug, {
    limit: 15,
    orderBy: 'position', // Most organized tags first
    order: 'asc'
  })
}

/**
 * Hook for top-level tags only (no hierarchy) - fastest possible loading
 */
export function useTopLevelLightweightTags(workspaceSlug: string) {
  return useLightweightTags(workspaceSlug, {
    depth: 0, // Only root tags
    limit: 20,
    orderBy: 'position',
    order: 'asc'
  })
}

/**
 * Hook for child tags of a specific parent - with lightweight loading
 */
export function useChildLightweightTags(workspaceSlug: string, parentId: string) {
  return useLightweightTags(workspaceSlug, {
    parentId,
    limit: 50, // More children expected
    orderBy: 'position',
    order: 'asc'
  })
}