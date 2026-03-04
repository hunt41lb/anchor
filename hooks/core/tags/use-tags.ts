// @/hooks/core/tags/use-tags.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { logger } from '@/utils/logging/logger'
import {
  CreateTagSchema,
  ReorderTagsSchema,
  type CreateTag,
  type ReorderTags
} from '@/schemas/tag'
import {
  type TransformedTag,
  type TagListResponse,
  type LightweightTagListResponse,
  type TagsQuery,
  type TagsResponse,
//  isLightweightResponse
} from '@/utils/api/tags/client-types'

// =====================================
// Types (using shared types from helpers)
// =====================================

// Re-export the transformed tag type for consumers
export type Tag = TransformedTag

// Re-export shared types for convenience
export type TagsQueryOptions = Partial<TagsQuery>

// Progressive enhancement types
export interface ProgressiveTagsState {
  lightweight: LightweightTagListResponse | null
  full: TagListResponse | null
  currentMode: 'lightweight' | 'full' | 'loading'
  isEnhancing: boolean
}

// API Response types
export interface CreateTagResponse {
  tag: TransformedTag
}

export interface ReorderTagsResponse {
  message: string
  tags: Array<{
    id: string
    slug: string
    name: string
    position: number
  }>
  updatedCount: number
}

// Mutation request types
export interface CreateTagRequest {
  workspaceSlug: string
  tag: CreateTag
}

export interface ReorderTagsRequest {
  workspaceSlug: string
  tagOrders: ReorderTags['tagOrders']
}

// =====================================
// Query Key Factory
// =====================================

export const tagQueryKeys = {
  all: ['tags'] as const,
  workspace: (workspaceSlug: string) => ['tags', workspaceSlug] as const,
  list: (workspaceSlug: string, options?: TagsQueryOptions) =>
    ['tags', workspaceSlug, 'list', options] as const,
  hierarchy: (workspaceSlug: string, parentId?: string) =>
    ['tags', workspaceSlug, 'hierarchy', parentId] as const,
  detail: (workspaceSlug: string, tagSlug: string) =>
    ['tags', workspaceSlug, 'detail', tagSlug] as const,
  usage: (workspaceSlug: string, tagSlug: string) =>
    ['tags', workspaceSlug, tagSlug, 'usage'] as const,
}

// =====================================
// Helper Functions
// =====================================

function buildTagsQueryParams(options: TagsQueryOptions): URLSearchParams {
  const params = new URLSearchParams()

  if (options.parentId !== undefined) params.set('parentId', options.parentId)
  if (options.depth !== undefined) params.set('depth', options.depth.toString())
  if (options.includeUsage !== undefined) params.set('includeUsage', options.includeUsage.toString())
  if (options.orderBy) params.set('orderBy', options.orderBy)
  if (options.order) params.set('order', options.order)
  if (options.limit !== undefined) params.set('limit', options.limit.toString())
  if (options.offset !== undefined) params.set('offset', options.offset.toString())
  if (options.lightweight !== undefined) params.set('lightweight', options.lightweight.toString())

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

export function useTags(workspaceSlug: string, options: TagsQueryOptions = {}) {
  const queryClient = useQueryClient()

  // Default options (matching the schema defaults)
  const queryOptions: TagsQueryOptions = {
    includeUsage: false,
    orderBy: 'position',
    order: 'asc',
    limit: 50,
    offset: 0,
    ...options
  }

  // Query to fetch tags
  const tagsQuery = useQuery<TagsResponse>({
    queryKey: tagQueryKeys.list(workspaceSlug, queryOptions),
    queryFn: async (): Promise<TagsResponse> => {
      if (!workspaceSlug) {
        throw new Error('Workspace slug is required')
      }

      logger.info('Fetching workspace tags', { workspaceSlug, options: queryOptions })

      const params = buildTagsQueryParams(queryOptions)
      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tags?${params}`
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || `Failed to fetch tags: ${response.status}`
        logger.error('Fetch tags failed', {
          workspaceSlug,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse<TagsResponse>(result)

      logger.success('Tags fetched successfully', {
        workspaceSlug,
        tagCount: data.tags.length,
        total: data.pagination.total
      })

      return data
    },
    enabled: !!workspaceSlug,
    staleTime: 2 * 60 * 1000, // 2 minutes
    retry: 2,
  })

  // Mutation to create new tag
  const createTagMutation = useMutation<CreateTagResponse, Error, CreateTagRequest>({
    mutationFn: async ({ workspaceSlug, tag }: CreateTagRequest): Promise<CreateTagResponse> => {
      // Validate input
      const validation = CreateTagSchema.safeParse(tag)
      if (!validation.success) {
        const errorMessage = `Invalid tag data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Create tag validation failed', {
          workspaceSlug,
          tag,
          errors: validation.error.issues
        })
        throw new Error(errorMessage)
      }

      logger.info('Creating tag', { workspaceSlug, tag: validation.data })

      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tags`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(validation.data),
        }
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to create tag'
        logger.error('Create tag failed', {
          workspaceSlug,
          tag: validation.data,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse<CreateTagResponse>(result)

      logger.success('Tag created successfully', {
        workspaceSlug,
        tagId: data.tag.id,
        tagSlug: data.tag.slug,
        tagName: data.tag.name
      })

      return data
    },

    onSuccess: (data, variables) => {
      toast.success("Tag created!", {
        description: `"${data.tag.name}" has been created`,
        duration: 4000,
      })

      // Invalidate and refetch tags list
      queryClient.invalidateQueries({
        queryKey: tagQueryKeys.workspace(variables.workspaceSlug)
      })

      // Note: Skipping optimistic cache update due to complexity with lightweight vs full responses
      // The invalidation above will trigger a fresh fetch
    },

    onError: (error, variables) => {
      logger.error('Create tag failed', {
        error: error.message,
        workspaceSlug: variables.workspaceSlug,
        tag: variables.tag
      })
      toast.error("Failed to create tag", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  // Mutation to reorder tags
  const reorderTagsMutation = useMutation<ReorderTagsResponse, Error, ReorderTagsRequest>({
    mutationFn: async ({ workspaceSlug, tagOrders }: ReorderTagsRequest): Promise<ReorderTagsResponse> => {
      // Validate input
      const validation = ReorderTagsSchema.safeParse({ tagOrders })
      if (!validation.success) {
        const errorMessage = `Invalid reorder data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Reorder tags validation failed', {
          workspaceSlug,
          tagOrders,
          errors: validation.error.issues
        })
        throw new Error(errorMessage)
      }

      logger.info('Reordering tags', {
        workspaceSlug,
        tagCount: validation.data.tagOrders.length
      })

      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tags`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(validation.data),
        }
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to reorder tags'
        logger.error('Reorder tags failed', {
          workspaceSlug,
          tagOrders: validation.data.tagOrders,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse<ReorderTagsResponse>(result)

      logger.success('Tags reordered successfully', {
        workspaceSlug,
        updatedCount: data.updatedCount
      })

      return data
    },

    onSuccess: (data, variables) => {
      toast.success("Tags reordered!", {
        description: `${data.updatedCount} tags have been reordered`,
        duration: 3000,
      })

      // Invalidate all tag queries for this workspace to refetch fresh order
      queryClient.invalidateQueries({
        queryKey: tagQueryKeys.workspace(variables.workspaceSlug)
      })

      // Note: Skipping optimistic cache update due to complexity with lightweight vs full responses
      // The invalidation above will trigger a fresh fetch
    },

    onError: (error, variables) => {
      logger.error('Reorder tags failed', {
        error: error.message,
        workspaceSlug: variables.workspaceSlug,
        tagOrders: variables.tagOrders
      })
      toast.error("Failed to reorder tags", {
        description: error.message,
        duration: 4000,
      })
    },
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

    // Actions
    createTag: createTagMutation.mutateAsync,
    reorderTags: reorderTagsMutation.mutateAsync,

    // Mutation states
    isCreating: createTagMutation.isPending,
    isReordering: reorderTagsMutation.isPending,

    // Mutation objects for advanced usage
    createTagMutation,
    reorderTagsMutation,

    // Refetch function
    refetch: tagsQuery.refetch,
  }
}

// =====================================
// Specialized Hooks
// =====================================

/**
 * Hook for getting hierarchical tags (top-level only)
 */
export function useTopLevelTags(workspaceSlug: string, includeUsage = false) {
  return useTags(workspaceSlug, {
    parentId: '', // Empty string for top-level
    includeUsage,
    orderBy: 'position',
    order: 'asc'
  })
}

/**
 * Hook for getting child tags of a specific parent
 */
export function useChildTags(workspaceSlug: string, parentId: string, includeUsage = false) {
  return useTags(workspaceSlug, {
    parentId,
    includeUsage,
    orderBy: 'position',
    order: 'asc'
  })
}

/**
 * Hook for getting all tags (flat list)
 */
export function useAllTags(workspaceSlug: string, includeUsage = false) {
  return useTags(workspaceSlug, {
    includeUsage,
    orderBy: 'name',
    order: 'asc',
    limit: 100 // Get more for flat list
  })
}

/**
 * Hook for getting tags at a specific depth level
 */
export function useTagsByDepth(workspaceSlug: string, depth: number, includeUsage = false) {
  return useTags(workspaceSlug, {
    depth,
    includeUsage,
    orderBy: 'position',
    order: 'asc'
  })
}
