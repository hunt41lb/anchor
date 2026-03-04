// @/hooks/core/tags/use-reorder-tags.ts

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { logger } from '@/utils/logging/logger'
import type { TagListResponse, TransformedTag } from '@/utils/api/tags/client-types'
import type { LightweightHierarchicalTag } from '@/hooks/core/tags'

export interface ReorderTagsParams {
  workspaceSlug: string
  tagOrders: Array<{
    id: string
    position: number
  }>
}

export interface ReorderTagsResponse {
  success: boolean
  data: {
    tags: Array<{
      id: string
      slug: string
      name: string
      position: number
      parentId: string | null
    }>
    message: string
    meta: {
      workspaceId: string
      parentId: string | null
      totalReordered: number
    }
  }
  timestamp: string
}

async function reorderTags({
  workspaceSlug,
  tagOrders
}: ReorderTagsParams): Promise<ReorderTagsResponse> {
  const response = await fetch(
    `/api/core/workspaces/${workspaceSlug}/tags/reorder`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ tagOrders }),
    }
  )

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to reorder tags')
  }

  return response.json()
}

export function useReorderTags(workspaceSlug: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (tagOrders: Array<{ id: string; position: number }>) =>
      reorderTags({ workspaceSlug, tagOrders }),

    onMutate: async (tagOrders) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({
        queryKey: ['tags', workspaceSlug]
      })
      await queryClient.cancelQueries({
        queryKey: ['tag-hierarchy', workspaceSlug]
      })

      // Snapshot the previous values
      const previousTags = queryClient.getQueryData(['tags', workspaceSlug])
      const previousHierarchy = queryClient.getQueryData(['tag-hierarchy', workspaceSlug])

      // Optimistically update the cache
      queryClient.setQueriesData(
        { queryKey: ['tags', workspaceSlug] },
        (old: TagListResponse | undefined) => {
          if (!old?.tags) return old

          // Update positions in the tags array
          const updatedTags = old.tags.map((tag: TransformedTag) => {
            const orderUpdate = tagOrders.find(o => o.id === tag.id)
            if (orderUpdate) {
              return { ...tag, position: orderUpdate.position }
            }
            return tag
          })

          // Sort by position for consistent display
          updatedTags.sort((a: TransformedTag, b: TransformedTag) => {
            if (a.parent?.id === b.parent?.id) {
              return a.position - b.position
            }
            return 0
          })

          return { ...old, tags: updatedTags }
        }
      )

      // Also update hierarchy cache if it exists
      interface HierarchyCache {
        hierarchy: LightweightHierarchicalTag[]
        [key: string]: unknown
      }

      queryClient.setQueriesData(
        { queryKey: ['tag-hierarchy', workspaceSlug] },
        (old: HierarchyCache | undefined) => {
          if (!old?.hierarchy) return old

          // Helper to recursively update positions in hierarchy
          const updateHierarchyPositions = (tags: LightweightHierarchicalTag[]): LightweightHierarchicalTag[] => {
            return tags.map(tag => {
              const orderUpdate = tagOrders.find(o => o.id === tag.id)
              const updatedTag = orderUpdate
                ? { ...tag, position: orderUpdate.position }
                : tag

              if (updatedTag.children?.length > 0) {
                updatedTag.children = updateHierarchyPositions(updatedTag.children)
              }

              return updatedTag
            }).sort((a, b) => a.position - b.position)
          }

          return {
            ...old,
            hierarchy: updateHierarchyPositions(old.hierarchy)
          }
        }
      )

      logger.info('Optimistically reordering tags', {
        workspaceSlug,
        tagCount: tagOrders.length
      })

      // Return context with snapshots
      return { previousTags, previousHierarchy }
    },

    onError: (error, variables, context) => {
      // Rollback on error
      if (context?.previousTags) {
        queryClient.setQueryData(['tags', workspaceSlug], context.previousTags)
      }
      if (context?.previousHierarchy) {
        queryClient.setQueryData(['tag-hierarchy', workspaceSlug], context.previousHierarchy)
      }

      logger.error('Failed to reorder tags', {
        error: error instanceof Error ? error.message : String(error),
        errorName: error instanceof Error ? error.name : 'Unknown',
        errorStack: error instanceof Error ? error.stack : undefined,
        workspaceSlug,
        tagCount: variables.length
      })
    },

    onSuccess: (data) => {
      // Invalidate relevant queries to ensure consistency
      queryClient.invalidateQueries({
        queryKey: ['tags', workspaceSlug]
      })
      queryClient.invalidateQueries({
        queryKey: ['tag-hierarchy', workspaceSlug]
      })

      logger.success('Tags reordered successfully', {
        workspaceSlug,
        reorderedCount: data?.data?.meta?.totalReordered ?? data?.data?.tags?.length ?? 'unknown'
      })
    },
  })
}
