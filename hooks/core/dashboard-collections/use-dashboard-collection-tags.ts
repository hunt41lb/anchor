// @/hooks/core/dashboard-collections/use-dashboard-collection-tags.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  AddTagsToCollectionSchema,
  ReorderTagsInCollectionSchema,
  type AddTagsToCollection,
  type ReorderTagsInCollection
} from '@/schemas/dashboard-collections'
import type { DashboardCollectionListItem } from './use-dashboard-collections'
import { logger } from '@/utils/logging/logger'

// =====================================
// Types
// =====================================

export interface CollectionTag {
  id: string
  tagId: string
  workspaceId: string
  position: number
  createdAt: string
  tag: {
    id: string
    name: string
    slug: string
    color: string
    depth: number
  }
  workspace: {
    id: string
    name: string
    slug: string
  }
}

interface CollectionTagsResponse {
  tags: CollectionTag[]
  count: number
  collection: {
    id: string
    name: string
  }
}

interface AddTagsResponse {
  message: string
  addedTags: CollectionTag[]
  collection: {
    id: string
    name: string
  }
}

interface RemoveTagResponse {
  message: string
  removedTag: {
    id: string
    name: string
    slug: string
  }
  workspace: {
    id: string
    name: string
    slug: string
  }
  collection: {
    id: string
    name: string
  }
}

interface ReorderTagsResponse {
  message: string
  reorderedTags: CollectionTag[]
  collection: {
    id: string
    name: string
  }
}

// =====================================
// Main Hook
// =====================================

export function useDashboardCollectionTags(collectionId: string) {
  const queryClient = useQueryClient()

  // Query to fetch tags in collection
  const tagsQuery = useQuery<CollectionTag[]>({
    queryKey: ['dashboard-collection-tags', collectionId],
    queryFn: async (): Promise<CollectionTag[]> => {
      const startTime = Date.now()
      logger.info('Fetching collection tags', { collectionId })

      const response = await fetch(`/api/core/user/dashboard-collections/${collectionId}/tags`)

      if (!response.ok) {
        const errorMessage = `Failed to fetch collection tags: ${response.status} ${response.statusText}`
        logger.error(errorMessage, { collectionId, responseStatus: response.status })
        throw new Error(errorMessage)
      }

      const result: CollectionTagsResponse = await response.json()
      const duration = Date.now() - startTime

      logger.success('Collection tags fetched successfully', {
        collectionId,
        tagCount: result.tags.length,
        fetchDuration: `${duration}ms`
      })

      return result.tags
    },

    enabled: !!collectionId,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 2 * 60 * 1000, // 2 minutes

    retry: (failureCount, error) => {
      if (failureCount >= 2) return false
      logger.warn('Retrying collection tags fetch', {
        attempt: failureCount + 1,
        collectionId,
        error: error.message
      })
      return true
    },

    throwOnError: false,
  })

  // Mutation to add tags to collection
  const addTagsMutation = useMutation<AddTagsResponse, Error, AddTagsToCollection>({
    mutationFn: async (tagsData: AddTagsToCollection): Promise<AddTagsResponse> => {
      const validation = AddTagsToCollectionSchema.safeParse(tagsData)

      if (!validation.success) {
        const errorMessage = `Invalid tags data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Client-side add tags validation failed', {
          collectionId,
          tagsData,
          validationErrors: validation.error.issues
        })
        throw new Error(errorMessage)
      }

      const validatedData = validation.data

      logger.info('Adding tags to collection', {
        collectionId,
        tagCount: validatedData.tags.length
      })

      const response = await fetch(`/api/core/user/dashboard-collections/${collectionId}/tags`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validatedData)
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to add tags to collection'
        logger.error('Add tags to collection failed', {
          collectionId,
          tagsData: validatedData,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()

      logger.success('Tags added to collection successfully', {
        collectionId,
        addedTagCount: result.addedTags.length
      })

      return result
    },

    onSuccess: (data) => {
      toast.success("Tags added!", {
        description: `${data.addedTags.length} tag(s) added to ${data.collection.name}.`,
        duration: 3000,
      })

      // Update tags cache
      queryClient.setQueryData(['dashboard-collection-tags', collectionId], (oldTags: CollectionTag[] | undefined) => {
        if (!oldTags) return data.addedTags
        return [...oldTags, ...data.addedTags].sort((a, b) => a.position - b.position)
      })

      // Update collection cache to include new tags
      queryClient.setQueryData(['dashboard-collection', collectionId], (oldCollection: DashboardCollectionListItem | undefined) => {
        if (!oldCollection) return oldCollection

        const existingTags = oldCollection.tags || []
        const newTags = data.addedTags.map(tag => ({
          id: tag.id,
          tagId: tag.tagId,
          workspaceId: tag.workspaceId,
          position: tag.position,
          createdAt: tag.createdAt,
          tag: tag.tag,
          workspace: tag.workspace
        }))

        return {
          ...oldCollection,
          tags: [...existingTags, ...newTags].sort((a, b) => a.position - b.position)
        }
      })

      // Invalidate related caches
      queryClient.invalidateQueries({ queryKey: ['dashboard-collections'] })
    },

    onError: (error) => {
      toast.error("Failed to add tags", {
        description: error.message,
        duration: 4000,
      })
    }
  })

  // Mutation to remove tag from collection
  const removeTagMutation = useMutation<RemoveTagResponse, Error, string>({
    mutationFn: async (tagId: string): Promise<RemoveTagResponse> => {
      logger.info('Removing tag from collection', { collectionId, tagId })

      const response = await fetch(`/api/core/user/dashboard-collections/${collectionId}/tags/${tagId}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to remove tag from collection'
        logger.error('Remove tag from collection failed', {
          collectionId,
          tagId,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()

      logger.success('Tag removed from collection successfully', {
        collectionId,
        tagId,
        tagName: result.removedTag.name
      })

      return result
    },

    onSuccess: (data, tagId) => {
      toast.success("Tag removed!", {
        description: `${data.removedTag.name} removed from ${data.collection.name}.`,
        duration: 3000,
      })

      // Update tags cache
      queryClient.setQueryData(['dashboard-collection-tags', collectionId], (oldTags: CollectionTag[] | undefined) => {
        if (!oldTags) return []
        return oldTags.filter(tag => tag.tagId !== tagId)
      })

      // Update collection cache
      queryClient.setQueryData(['dashboard-collection', collectionId], (oldCollection: DashboardCollectionListItem | undefined) => {
        if (!oldCollection || !oldCollection.tags) return oldCollection

        return {
          ...oldCollection,
          tags: oldCollection.tags.filter(tag => tag.tagId !== tagId)
        }
      })

      // Invalidate related caches
      queryClient.invalidateQueries({ queryKey: ['dashboard-collections'] })
    },

    onError: (error) => {
      toast.error("Failed to remove tag", {
        description: error.message,
        duration: 4000,
      })
    }
  })

  // Mutation to reorder tags in collection
  const reorderTagsMutation = useMutation<ReorderTagsResponse, Error, ReorderTagsInCollection>({
    mutationFn: async (reorderData: ReorderTagsInCollection): Promise<ReorderTagsResponse> => {
      const validation = ReorderTagsInCollectionSchema.safeParse(reorderData)

      if (!validation.success) {
        const errorMessage = `Invalid reorder data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Client-side reorder tags validation failed', {
          collectionId,
          reorderData,
          validationErrors: validation.error.issues
        })
        throw new Error(errorMessage)
      }

      const validatedData = validation.data

      logger.info('Reordering tags in collection', {
        collectionId,
        tagCount: validatedData.tagOrders.length
      })

      const response = await fetch(`/api/core/user/dashboard-collections/${collectionId}/tags/reorder`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validatedData)
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to reorder tags'
        logger.error('Reorder tags failed', {
          collectionId,
          reorderData: validatedData,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()

      logger.success('Tags reordered successfully', {
        collectionId,
        reorderedTagCount: result.reorderedTags.length
      })

      return result
    },

    onSuccess: (data) => {
      toast.success("Tags reordered!", {
        description: `Reordered tags in ${data.collection.name}.`,
        duration: 2000,
      })

      // Update tags cache with new order
      queryClient.setQueryData(['dashboard-collection-tags', collectionId], data.reorderedTags)

      // Update collection cache with new tag order
      queryClient.setQueryData(['dashboard-collection', collectionId], (oldCollection: DashboardCollectionListItem | undefined) => {
        if (!oldCollection) return oldCollection

        const updatedTags = data.reorderedTags.map(tag => ({
          id: tag.id,
          tagId: tag.tagId,
          workspaceId: tag.workspaceId,
          position: tag.position,
          createdAt: tag.createdAt,
          tag: tag.tag,
          workspace: tag.workspace
        }))

        return {
          ...oldCollection,
          tags: updatedTags
        }
      })
    },

    onError: (error) => {
      toast.error("Failed to reorder tags", {
        description: error.message,
        duration: 4000,
      })
    }
  })

  return {
    // Data
    tags: tagsQuery.data || [],

    // Loading states
    isLoading: tagsQuery.isLoading,
    isError: tagsQuery.isError,
    error: tagsQuery.error,

    // Actions
    addTags: addTagsMutation.mutate,
    addTagsAsync: addTagsMutation.mutateAsync,
    isAddingTags: addTagsMutation.isPending,

    removeTag: removeTagMutation.mutate,
    removeTagAsync: removeTagMutation.mutateAsync,
    isRemovingTag: removeTagMutation.isPending,

    reorderTags: reorderTagsMutation.mutate,
    reorderTagsAsync: reorderTagsMutation.mutateAsync,
    isReorderingTags: reorderTagsMutation.isPending,

    // Utilities
    refetch: tagsQuery.refetch,
  }
}

// =====================================
// Convenience Functions
// =====================================

/**
 * Helper function to generate reorder data from new tag order
 */
export function generateTagReorderData(
  tags: CollectionTag[],
  newOrder: string[]
): ReorderTagsInCollection {
  const tagOrders = newOrder.map((tagId, index) => ({
    tagId,
    position: index
  }))

  return { tagOrders }
}

/**
 * Helper function to move a tag to a new position
 */
export function moveTagInArray(
  tags: CollectionTag[],
  fromIndex: number,
  toIndex: number
): CollectionTag[] {
  const result = [...tags]
  const [movedTag] = result.splice(fromIndex, 1)
  result.splice(toIndex, 0, movedTag)
  return result
}

/**
 * Helper function to get reorder data from drag and drop operation
 */
export function getTagReorderDataFromDragDrop(
  tags: CollectionTag[],
  sourceIndex: number,
  destinationIndex: number
): ReorderTagsInCollection {
  const reorderedTags = moveTagInArray(tags, sourceIndex, destinationIndex)
  const newOrder = reorderedTags.map(tag => tag.tagId)
  return generateTagReorderData(tags, newOrder)
}
