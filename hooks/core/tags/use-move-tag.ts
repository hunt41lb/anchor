// @/hooks/core/tags/use-move-tag.ts

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { logger } from '@/utils/logging/logger'
import type { TagListResponse, TransformedTag } from '@/utils/api/tags/client-types'

export interface MoveTagParams {
  workspaceSlug: string
  tagSlug: string
  newParentId: string | null
  newPosition?: number
}

export interface MoveTagResponse {
  tag: {
    id: string
    slug: string
    name: string
    color: string
    position: number
    depth: number
    parentId: string | null
    parent?: {
      id: string
      slug: string
      name: string
      color: string
      depth: number
    } | null
  }
  message: string
}

export interface MoveTagBody {
  parentId: string | null
  position?: number
}

async function moveTag({ 
  workspaceSlug, 
  tagSlug,
  newParentId,
  newPosition
}: MoveTagParams): Promise<MoveTagResponse> {
  const body: MoveTagBody = { parentId: newParentId }
  if (newPosition !== undefined) {
    body.position = newPosition
  }

  const response = await fetch(
    `/api/core/workspaces/${workspaceSlug}/tags/${tagSlug}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }
  )

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to move tag')
  }

  return response.json()
}

export function useMoveTag(workspaceSlug: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ tagSlug, newParentId, newPosition }: Omit<MoveTagParams, 'workspaceSlug'>) =>
      moveTag({ workspaceSlug, tagSlug, newParentId, newPosition }),
    
    onMutate: async ({ tagSlug, newParentId, newPosition }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ 
        queryKey: ['tags', workspaceSlug] 
      })
      await queryClient.cancelQueries({ 
        queryKey: ['tag-hierarchy', workspaceSlug] 
      })
      await queryClient.cancelQueries({ 
        queryKey: ['tag', workspaceSlug, tagSlug] 
      })

      // Snapshot the previous values
      const previousTags = queryClient.getQueryData(['tags', workspaceSlug])
      const previousHierarchy = queryClient.getQueryData(['tag-hierarchy', workspaceSlug])
      const previousTag = queryClient.getQueryData(['tag', workspaceSlug, tagSlug])

      // Optimistically update the tag's parent and position
      queryClient.setQueriesData(
        { queryKey: ['tags', workspaceSlug] },
        (old: TagListResponse | undefined) => {
          if (!old?.tags) return old

          const updatedTags = old.tags.map((tag: TransformedTag) => {
            if (tag.slug === tagSlug) {
              const updated = { 
                ...tag, 
                parentId: newParentId,
                // Calculate new depth based on parent
                depth: newParentId 
                  ? (old.tags.find((t: TransformedTag) => t.id === newParentId)?.depth ?? 0) + 1
                  : 0
              }
              if (newPosition !== undefined) {
                updated.position = newPosition
              }
              return updated
            }
            return tag
          })

          return { ...old, tags: updatedTags }
        }
      )

      logger.info('Optimistically moving tag', {
        workspaceSlug,
        tagSlug,
        newParentId,
        newPosition
      })

      // Return context with snapshots
      return { previousTags, previousHierarchy, previousTag }
    },

    onError: (error, variables, context) => {
      // Rollback on error
      if (context?.previousTags) {
        queryClient.setQueryData(['tags', workspaceSlug], context.previousTags)
      }
      if (context?.previousHierarchy) {
        queryClient.setQueryData(['tag-hierarchy', workspaceSlug], context.previousHierarchy)
      }
      if (context?.previousTag) {
        queryClient.setQueryData(['tag', workspaceSlug, variables.tagSlug], context.previousTag)
      }

      logger.error('Failed to move tag', {
        error: error.message,
        workspaceSlug,
        tagSlug: variables.tagSlug,
        newParentId: variables.newParentId
      })
    },

    onSuccess: (data, variables) => {
      // Invalidate relevant queries to ensure consistency
      queryClient.invalidateQueries({ 
        queryKey: ['tags', workspaceSlug] 
      })
      queryClient.invalidateQueries({ 
        queryKey: ['tag-hierarchy', workspaceSlug] 
      })
      queryClient.invalidateQueries({ 
        queryKey: ['tag', workspaceSlug, variables.tagSlug] 
      })

      logger.success('Tag moved successfully', {
        workspaceSlug,
        tagSlug: variables.tagSlug,
        newParentId: variables.newParentId
      })
    },
  })
}
