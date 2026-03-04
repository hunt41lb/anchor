// @/hooks/core/dashboard-collections/use-dashboard-collection-mutations.ts

"use client"

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  ReorderCollectionsSchema,
  type ReorderCollections
} from '@/schemas/dashboard-collections'
import type { DashboardCollectionListItem } from './use-dashboard-collections'
import { logger } from '@/utils/logging/logger'

// =====================================
// Types
// =====================================

interface ReorderCollectionsResponse {
  message: string
  collections: Array<{
    id: string
    name: string
    slug: string
    position: number
    isDefault: boolean
  }>
  reorderedCount: number
}

interface ReorderCollectionsMutationContext {
  previousCollections?: DashboardCollectionListItem[]
  queryKey?: readonly unknown[]
}

// =====================================
// Reorder Collections Hook
// =====================================

export function useReorderDashboardCollections() {
  const queryClient = useQueryClient()

  const reorderCollectionsMutation = useMutation<ReorderCollectionsResponse, Error, ReorderCollections, ReorderCollectionsMutationContext>({
    mutationFn: async (reorderData: ReorderCollections): Promise<ReorderCollectionsResponse> => {
      // Validate on client-side first
      const validation = ReorderCollectionsSchema.safeParse(reorderData)

      if (!validation.success) {
        const errorMessage = `Invalid reorder data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Client-side reorder validation failed', {
          reorderData,
          validationErrors: validation.error.issues
        })
        throw new Error(errorMessage)
      }

      const validatedData = validation.data

      logger.info('Reordering dashboard collections', {
        collectionCount: validatedData.collectionOrders.length
      })

      const response = await fetch('/api/core/user/dashboard-collections/reorder', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validatedData)
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to reorder collections'
        logger.error('Collection reorder failed', {
          reorderData: validatedData,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()

      logger.success('Dashboard collections reordered successfully', {
        reorderedCount: result.reorderedCount
      })

      return result
    },

    // Optimistic updates
    onMutate: async (reorderData) => {
      // Find which dashboard-collections query to update
      const queriesData = queryClient.getQueriesData({ queryKey: ['dashboard-collections'] })

      if (queriesData.length === 0) {
        return { previousCollections: undefined, queryKey: undefined as readonly unknown[] | undefined }
      }

      // Use the first matching query (usually the main one)
      const [queryKey, collections] = queriesData[0]

      if (!Array.isArray(collections)) {
        return { previousCollections: undefined, queryKey: queryKey as readonly unknown[] }
      }

      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey })

      // Snapshot previous data
      const previousCollections = [...collections] as DashboardCollectionListItem[]

      // Create optimistic reordered collections
      const reorderedCollections = [...collections] as DashboardCollectionListItem[]

      // Update positions based on reorder data
      reorderData.collectionOrders.forEach(({ id, position }) => {
        const collection = reorderedCollections.find(c => c.id === id)
        if (collection) {
          collection.position = position
        }
      })

      // Sort by new position
      reorderedCollections.sort((a, b) => a.position - b.position)

      // Optimistically update cache
      queryClient.setQueryData(queryKey, reorderedCollections)

      return { previousCollections, queryKey: queryKey as readonly unknown[] }
    },

    onSuccess: (data, variables, context) => {
      logger.success('Collection reorder completed', {
        reorderedCount: data.reorderedCount
      })

      toast.success("Collections reordered!", {
        description: `Successfully reordered ${data.reorderedCount} collections.`,
        duration: 3000,
      })

      // Update with real data from server
      if (context?.queryKey) {
        const currentCollections = queryClient.getQueryData(context.queryKey) as DashboardCollectionListItem[]

        if (currentCollections && Array.isArray(currentCollections)) {
          // Update positions with real data from server
          const updatedCollections = currentCollections.map(collection => {
            const serverCollection = data.collections.find(sc => sc.id === collection.id)
            if (serverCollection) {
              return {
                ...collection,
                position: serverCollection.position
              }
            }
            return collection
          })

          // Sort by position
          updatedCollections.sort((a, b) => a.position - b.position)

          queryClient.setQueryData(context.queryKey, updatedCollections)
        }
      }
    },

    onError: (error, variables, context) => {
      logger.error('Collection reorder failed', {
        error: error.message,
        variables
      })

      // Revert optimistic updates
      if (context?.previousCollections && context?.queryKey) {
        queryClient.setQueryData(context.queryKey, context.previousCollections)
      }

      toast.error("Failed to reorder collections", {
        description: error.message,
        duration: 4000,
      })
    },

    onSettled: () => {
      // Always refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['dashboard-collections'] })
    },
  })

  return {
    reorderCollections: reorderCollectionsMutation.mutate,
    reorderCollectionsAsync: reorderCollectionsMutation.mutateAsync,
    isReordering: reorderCollectionsMutation.isPending,
    reorderError: reorderCollectionsMutation.error,
  }
}

// =====================================
// Convenience Functions
// =====================================

/**
 * Helper function to generate reorder data from new order
 */
export function generateCollectionReorderData(
  collections: DashboardCollectionListItem[],
  newOrder: string[]
): ReorderCollections {
  const collectionOrders = newOrder.map((id, index) => ({
    id,
    position: index
  }))

  return { collectionOrders }
}

/**
 * Helper function to move a collection to a new position
 */
export function moveCollectionInArray(
  collections: DashboardCollectionListItem[],
  fromIndex: number,
  toIndex: number
): DashboardCollectionListItem[] {
  const result = [...collections]
  const [movedCollection] = result.splice(fromIndex, 1)
  result.splice(toIndex, 0, movedCollection)
  return result
}

/**
 * Helper function to get reorder data from drag and drop operation
 */
export function getReorderDataFromDragDrop(
  collections: DashboardCollectionListItem[],
  sourceIndex: number,
  destinationIndex: number
): ReorderCollections {
  const reorderedCollections = moveCollectionInArray(collections, sourceIndex, destinationIndex)
  const newOrder = reorderedCollections.map(c => c.id)
  return generateCollectionReorderData(collections, newOrder)
}

// =====================================
// Combined Hook for All Mutations
// =====================================

/**
 * Hook that combines all collection mutations for convenience
 */
export function useDashboardCollectionMutations() {
  const { reorderCollections, reorderCollectionsAsync, isReordering, reorderError } = useReorderDashboardCollections()

  return {
    // Reordering
    reorderCollections,
    reorderCollectionsAsync,
    isReordering,
    reorderError,

    // Utility functions
    generateReorderData: generateCollectionReorderData,
    moveInArray: moveCollectionInArray,
    getReorderDataFromDragDrop,

    // Combined loading state
    isMutating: isReordering,
  }
}
