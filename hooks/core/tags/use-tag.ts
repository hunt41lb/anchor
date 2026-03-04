// @/hooks/core/tags/use-tag.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { logger } from '@/utils/logging/logger'
import { UpdateTagSchema, type UpdateTag, TAG_VALUES } from '@/schemas/tag'
import { tagQueryKeys } from './'
import {
  type TransformedTag,
  type TagDetailQuery
} from '@/utils/api/tags/client-types'

// =====================================
// Types (using shared types from helpers)
// =====================================

// Re-export the transformed tag type for consumers
export type TagDetail = TransformedTag

// Re-export shared types for convenience
export type TagDetailQueryOptions = Partial<TagDetailQuery>

// API Response types
export interface TagDetailResponse {
  tag: TransformedTag
  meta: {
    workspaceId: string
    options: {
      includeUsage: boolean
      includeChildren: boolean
      includeParent: boolean
      usageEntityType?: string
    }
  }
}

export interface UpdateTagResponse {
  tag: TransformedTag
  message: string
}

export interface DeleteTagResponse {
  message: string
  deletedTag: {
    id: string
    slug: string
    name: string
  }
  childrenHandled: string
  deletedCount: number
}

// Mutation request types
export interface UpdateTagRequest {
  workspaceSlug: string
  tagSlug: string
  updates: UpdateTag
}

export interface DeleteTagRequest {
  workspaceSlug: string
  tagSlug: string
  handleChildren?: 'move' | 'delete' | 'orphan'
  handleAutoTagRules?: 'delete' | 'reassign'
  reassignToTagId?: string
}

// =====================================
// Helper Functions
// =====================================

function buildTagDetailQueryParams(options: TagDetailQueryOptions): URLSearchParams {
  const params = new URLSearchParams()

  if (options.includeUsage !== undefined) params.set('includeUsage', options.includeUsage.toString())
  if (options.includeChildren !== undefined) params.set('includeChildren', options.includeChildren.toString())
  if (options.includeParent !== undefined) params.set('includeParent', options.includeParent.toString())
  if (options.usageEntityType) params.set('usageEntityType', options.usageEntityType)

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

export function useTag(
  workspaceSlug: string,
  tagSlug: string,
  options: TagDetailQueryOptions = {}
) {
  const queryClient = useQueryClient()

  // Default options (matching the schema defaults)
  const queryOptions: TagDetailQueryOptions = {
    includeUsage: false,
    includeChildren: true,
    includeParent: true,
    ...options
  }

  // Query to fetch tag details
  const tagQuery = useQuery<TagDetailResponse>({
    queryKey: tagQueryKeys.detail(workspaceSlug, tagSlug),
    queryFn: async (): Promise<TagDetailResponse> => {
      if (!workspaceSlug || !tagSlug) {
        throw new Error('Workspace slug and tag slug are required')
      }

      logger.info('Fetching tag details', {
        workspaceSlug,
        tagSlug,
        options: queryOptions
      })

      const params = buildTagDetailQueryParams(queryOptions)
      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tags/${encodeURIComponent(tagSlug)}?${params}`
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || `Failed to fetch tag: ${response.status}`
        logger.error('Fetch tag failed', {
          workspaceSlug,
          tagSlug,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse<TagDetailResponse>(result)

      logger.success('Tag details fetched successfully', {
        workspaceSlug,
        tagSlug,
        tagId: data.tag.id,
        childrenCount: data.tag.childrenCount,
        usageCount: data.tag.totalUsages || 0
      })

      return data
    },
    enabled: !!(workspaceSlug && tagSlug),
    staleTime: 2 * 60 * 1000, // 2 minutes
    retry: 2,
  })

  // Mutation to update tag
  const updateTagMutation = useMutation<UpdateTagResponse, Error, UpdateTagRequest>({
    mutationFn: async ({ workspaceSlug, tagSlug, updates }: UpdateTagRequest): Promise<UpdateTagResponse> => {
      // Validate input
      const validation = UpdateTagSchema.safeParse(updates)
      if (!validation.success) {
        const errorMessage = `Invalid tag update data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Update tag validation failed', {
          workspaceSlug,
          tagSlug,
          updates,
          errors: validation.error.issues
        })
        throw new Error(errorMessage)
      }

      logger.info('Updating tag', {
        workspaceSlug,
        tagSlug,
        updates: Object.keys(validation.data)
      })

      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tags/${encodeURIComponent(tagSlug)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(validation.data),
        }
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to update tag'
        logger.error('Update tag failed', {
          workspaceSlug,
          tagSlug,
          updates: validation.data,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse<UpdateTagResponse>(result)

      logger.success('Tag updated successfully', {
        workspaceSlug,
        tagSlug,
        tagId: data.tag.id,
        updatedFields: Object.keys(validation.data)
      })

      return data
    },

    onSuccess: (data, variables) => {
      toast.success("Tag updated!", {
        description: `"${data.tag.name}" has been updated`,
        duration: 4000,
      })

      // Update the specific tag in cache with proper meta structure
      queryClient.setQueryData<TagDetailResponse>(
        tagQueryKeys.detail(variables.workspaceSlug, variables.tagSlug),
        (oldData) => {
          if (!oldData) return oldData

          return {
            tag: data.tag,
            meta: oldData.meta // Preserve existing meta data
          }
        }
      )

      // If the slug changed, invalidate the old query and set new one
      if (variables.updates.slug && variables.updates.slug !== variables.tagSlug) {
        queryClient.removeQueries({
          queryKey: tagQueryKeys.detail(variables.workspaceSlug, variables.tagSlug)
        })

        // For new slug, we need to refetch since we don't have the meta for new URL
        queryClient.invalidateQueries({
          queryKey: tagQueryKeys.detail(variables.workspaceSlug, variables.updates.slug)
        })
      }

      // Invalidate tags list to reflect changes
      queryClient.invalidateQueries({
        queryKey: tagQueryKeys.workspace(variables.workspaceSlug)
      })
    },

    onError: (error, variables) => {
      logger.error('Update tag failed', {
        error: error.message,
        workspaceSlug: variables.workspaceSlug,
        tagSlug: variables.tagSlug,
        updates: variables.updates
      })
      toast.error("Failed to update tag", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  // Mutation to delete tag
  const deleteTagMutation = useMutation<DeleteTagResponse, Error, DeleteTagRequest>({
    mutationFn: async ({ 
      workspaceSlug, 
      tagSlug, 
      handleChildren = 'move',
      handleAutoTagRules = 'delete',
      reassignToTagId
    }: DeleteTagRequest): Promise<DeleteTagResponse> => {
      logger.info('Deleting tag', { 
        workspaceSlug, 
        tagSlug, 
        handleChildren,
        handleAutoTagRules,
        reassignToTagId 
      })

      const params = new URLSearchParams()
      if (handleChildren) params.set('handleChildren', handleChildren)
      if (handleAutoTagRules) params.set('handleAutoTagRules', handleAutoTagRules)
      if (reassignToTagId) params.set('reassignToTagId', reassignToTagId)

      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tags/${encodeURIComponent(tagSlug)}?${params}`,
        {
          method: 'DELETE',
        }
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to delete tag'
        logger.error('Delete tag failed', {
          workspaceSlug,
          tagSlug,
          handleChildren,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse<DeleteTagResponse>(result)

      logger.success('Tag deleted successfully', {
        workspaceSlug,
        tagSlug,
        tagId: data.deletedTag.id,
        childrenHandled: data.childrenHandled,
        deletedCount: data.deletedCount
      })

      return data
    },

    onSuccess: (data, variables) => {
      toast.success("Tag deleted!", {
        description: `"${data.deletedTag.name}" has been deleted`,
        duration: 4000,
      })

      // Remove the tag from cache
      queryClient.removeQueries({
        queryKey: tagQueryKeys.detail(variables.workspaceSlug, variables.tagSlug)
      })

      // Remove from tags list cache
      queryClient.setQueryData(
        tagQueryKeys.workspace(variables.workspaceSlug),
        (oldData: unknown) => {
          const typedOldData = oldData as { tags?: { id: string }[]; pagination?: { total: number } } | undefined
          if (!typedOldData) return typedOldData

          return {
            ...typedOldData,
            tags: typedOldData.tags?.filter((tag) => tag.id !== data.deletedTag.id),
            pagination: {
              ...typedOldData.pagination,
              total: Math.max(0, (typedOldData.pagination?.total || 1) - 1)
            }
          }
        }
      )

      // Invalidate workspace tags to ensure fresh hierarchy after children are moved
      queryClient.invalidateQueries({
        queryKey: tagQueryKeys.workspace(variables.workspaceSlug)
      })
    },

    onError: (error, variables) => {
      logger.error('Delete tag failed', {
        error: error.message,
        workspaceSlug: variables.workspaceSlug,
        tagSlug: variables.tagSlug,
        handleChildren: variables.handleChildren
      })
      toast.error("Failed to delete tag", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  return {
    // Data
    tag: tagQuery.data?.tag,
    meta: tagQuery.data?.meta,

    // Loading states
    isLoading: tagQuery.isLoading,
    isError: tagQuery.isError,
    error: tagQuery.error,

    // Actions
    updateTag: updateTagMutation.mutateAsync,
    deleteTag: deleteTagMutation.mutateAsync,

    // Mutation states
    isUpdating: updateTagMutation.isPending,
    isDeleting: deleteTagMutation.isPending,

    // Mutation objects for advanced usage
    updateTagMutation,
    deleteTagMutation,

    // Refetch function
    refetch: tagQuery.refetch,
  }
}

// =====================================
// Specialized Hooks
// =====================================

/**
 * Hook for getting tag with usage analytics
 */
export function useTagWithUsage(
  workspaceSlug: string,
  tagSlug: string,
  entityType?: typeof TAG_VALUES.entityTypes[number]
) {
  return useTag(workspaceSlug, tagSlug, {
    includeUsage: true,
    includeChildren: true,
    includeParent: true,
    usageEntityType: entityType
  })
}

/**
 * Hook for getting minimal tag info (no children or usage)
 */
export function useTagMinimal(workspaceSlug: string, tagSlug: string) {
  return useTag(workspaceSlug, tagSlug, {
    includeUsage: false,
    includeChildren: false,
    includeParent: true
  })
}

/**
 * Hook for getting tag hierarchy (with all children)
 */
export function useTagHierarchy(workspaceSlug: string, tagSlug: string) {
  return useTag(workspaceSlug, tagSlug, {
    includeUsage: false,
    includeChildren: true,
    includeParent: true
  })
}
