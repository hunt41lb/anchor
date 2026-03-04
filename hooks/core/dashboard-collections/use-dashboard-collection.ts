// @/hooks/core/dashboard-collections/use-dashboard-collection.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  UpdateDashboardCollectionSchema,
  ToggleCollectionVisibilitySchema,
  type UpdateDashboardCollection,
  type ToggleCollectionVisibility
} from '@/schemas/dashboard-collections'
import type { DashboardCollectionListItem } from './use-dashboard-collections'
import { logger } from '@/utils/logging/logger'

// =====================================
// Types
// =====================================

interface UpdateCollectionMutationContext {
  previousCollection?: DashboardCollectionListItem
}

interface UpdateCollectionResponse {
  message: string
  collection: DashboardCollectionListItem
}

interface DeleteCollectionResponse {
  message: string
  deletedCollection: {
    id: string
    name: string
  }
}

// =====================================
// Main Hook
// =====================================

export function useDashboardCollection(collectionId: string) {
  console.log('DEBUG: useDashboardCollection hook created for:', collectionId)
  const queryClient = useQueryClient()

  // Query to fetch individual collection
  const collectionQuery = useQuery<DashboardCollectionListItem>({
    queryKey: ['dashboard-collection', collectionId],
    queryFn: async (): Promise<DashboardCollectionListItem> => {
      const startTime = Date.now()
      logger.info('Fetching dashboard collection', { collectionId })

      const response = await fetch(`/api/core/user/dashboard-collections/${collectionId}`)

      if (!response.ok) {
        const errorMessage = `Failed to fetch collection: ${response.status} ${response.statusText}`
        logger.error(errorMessage, { collectionId, responseStatus: response.status })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const duration = Date.now() - startTime

      logger.success('Dashboard collection fetched successfully', {
        collectionId,
        collectionName: result.collection.name,
        tagCount: result.collection.tags?.length || 0,
        fetchDuration: `${duration}ms`
      })

      return result.collection
    },

    enabled: !!collectionId,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 2 * 60 * 1000, // 2 minutes

    retry: (failureCount, error) => {
      if (failureCount >= 2) return false
      logger.warn('Retrying collection fetch', {
        attempt: failureCount + 1,
        collectionId,
        error: error.message
      })
      return true
    },

    throwOnError: false,
  })

  // Mutation to update collection
  const updateCollectionMutation = useMutation<UpdateCollectionResponse, Error, UpdateDashboardCollection, UpdateCollectionMutationContext>({
    mutationFn: async (updateData: UpdateDashboardCollection): Promise<UpdateCollectionResponse> => {
      // Validate on client-side first
      const validation = UpdateDashboardCollectionSchema.safeParse(updateData)

      if (!validation.success) {
        const errorMessage = `Invalid update data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Client-side collection update validation failed', {
          collectionId,
          updateData,
          validationErrors: validation.error.issues
        })
        throw new Error(errorMessage)
      }

      const validatedData = validation.data

      logger.info('Updating dashboard collection', {
        collectionId,
        updates: Object.keys(validatedData)
      })

      const response = await fetch(`/api/core/user/dashboard-collections/${collectionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validatedData)
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to update collection'
        logger.error('Collection update failed', {
          collectionId,
          updateData: validatedData,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()

      logger.success('Dashboard collection updated successfully', {
        collectionId,
        collectionName: result.collection.name,
        updatedFields: Object.keys(validatedData)
      })

      return result
    },

    // Optimistic updates
    onMutate: async (updateData) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['dashboard-collection', collectionId] })
      await queryClient.cancelQueries({ queryKey: ['dashboard-collections'] })

      // Snapshot previous data
      const previousCollection = queryClient.getQueryData<DashboardCollectionListItem>(['dashboard-collection', collectionId])

      // Optimistically update individual collection cache
      if (previousCollection) {
        const optimisticCollection = {
          ...previousCollection,
          ...updateData,
          updatedAt: new Date().toISOString()
        }
        queryClient.setQueryData(['dashboard-collection', collectionId], optimisticCollection)

        // Also update the collections list cache
        const collectionsListKeys = queryClient.getQueriesData({ queryKey: ['dashboard-collections'] })

        collectionsListKeys.forEach(([queryKey, collections]) => {
          if (Array.isArray(collections)) {
            const updatedCollections = collections.map((collection: DashboardCollectionListItem) =>
              collection.id === collectionId
                ? { ...collection, ...updateData, updatedAt: new Date().toISOString() }
                : collection
            )
            queryClient.setQueryData(queryKey, updatedCollections)
          }
        })
      }

      return { previousCollection }
    },

    onSuccess: (data, variables) => {
      logger.success('Collection update completed', {
        collectionId,
        updatedFields: Object.keys(variables)
      })

      toast.success("Collection updated!", {
        description: `${data.collection.name} has been updated successfully.`,
        duration: 3000,
      })

      // Update caches with real data
      const realCollection = data.collection
      queryClient.setQueryData(['dashboard-collection', collectionId], realCollection)

      // Update collections list cache
      const collectionsListKeys = queryClient.getQueriesData({ queryKey: ['dashboard-collections'] })

      collectionsListKeys.forEach(([queryKey, collections]) => {
        if (Array.isArray(collections)) {
          const updatedCollections = collections.map((collection: DashboardCollectionListItem) =>
            collection.id === collectionId ? realCollection : collection
          )
          queryClient.setQueryData(queryKey, updatedCollections)
        }
      })
    },

    onError: (error, variables, context) => {
      logger.error('Collection update failed', {
        error: error.message,
        collectionId,
        variables
      })

      // Revert optimistic updates
      if (context?.previousCollection) {
        queryClient.setQueryData(['dashboard-collection', collectionId], context.previousCollection)
      }

      toast.error("Failed to update collection", {
        description: error.message,
        duration: 4000,
      })
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-collection', collectionId] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-collections'] })
    },
  })

  // Mutation to toggle visibility
  const toggleVisibilityMutation = useMutation<UpdateCollectionResponse, Error, boolean>({
    mutationFn: async (isVisible: boolean): Promise<UpdateCollectionResponse> => {
      const data: ToggleCollectionVisibility = { isVisible }

      const validation = ToggleCollectionVisibilitySchema.safeParse(data)
      if (!validation.success) {
        throw new Error('Invalid visibility data')
      }

      logger.info('Toggling collection visibility', { collectionId, isVisible })

      const response = await fetch(`/api/core/user/dashboard-collections/${collectionId}/visibility`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validation.data)
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to toggle visibility'
        logger.error('Visibility toggle failed', {
          collectionId,
          isVisible,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      logger.success('Collection visibility toggled', {
        collectionId,
        isVisible: result.collection.isVisible
      })

      return result
    },

    onSuccess: (data, isVisible) => {
      const action = isVisible ? 'shown' : 'hidden'
      toast.success(`Collection ${action}!`, {
        description: `${data.collection.name} has been ${action}.`,
        duration: 3000,
      })

      // Update both caches
      queryClient.setQueryData(['dashboard-collection', collectionId], data.collection)

      // Update collections list cache
      const collectionsListKeys = queryClient.getQueriesData({ queryKey: ['dashboard-collections'] })

      collectionsListKeys.forEach(([queryKey, collections]) => {
        if (Array.isArray(collections)) {
          const updatedCollections = collections.map((collection: DashboardCollectionListItem) =>
            collection.id === collectionId ? data.collection : collection
          )
          queryClient.setQueryData(queryKey, updatedCollections)
        }
      })
    },

    onError: (error, isVisible) => {
      const action = isVisible ? 'show' : 'hide'
      toast.error(`Failed to ${action} collection`, {
        description: error.message,
        duration: 4000,
      })
    }
  })

  // Mutation to delete collection
  const deleteCollectionMutation = useMutation<DeleteCollectionResponse, Error>({
    mutationFn: async (): Promise<DeleteCollectionResponse> => {
      console.log('DEBUG: Delete mutation called for collection:', collectionId)
      logger.info('Deleting dashboard collection', { collectionId })

      const response = await fetch(`/api/core/user/dashboard-collections/${collectionId}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to delete collection'
        logger.error('Collection deletion failed', {
          collectionId,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      logger.success('Dashboard collection deleted', {
        collectionId,
        collectionName: result.deletedCollection.name
      })

      return result
    },

    onSuccess: (data) => {
      toast.success("Collection deleted!", {
        description: `${data.deletedCollection.name} has been deleted.`,
        duration: 4000,
      })

      // Remove from all caches
      queryClient.removeQueries({ queryKey: ['dashboard-collection', collectionId] })

      // Update collections list cache
      const collectionsListKeys = queryClient.getQueriesData({ queryKey: ['dashboard-collections'] })

      collectionsListKeys.forEach(([queryKey, collections]) => {
        if (Array.isArray(collections)) {
          const updatedCollections = collections.filter((collection: DashboardCollectionListItem) =>
            collection.id !== collectionId
          )
          queryClient.setQueryData(queryKey, updatedCollections)
        }
      })
    },

    onError: (error) => {
      toast.error("Failed to delete collection", {
        description: error.message,
        duration: 4000,
      })
    }
  })

  return {
    // Data
    collection: collectionQuery.data,

    // Loading states
    isLoading: collectionQuery.isLoading,
    isError: collectionQuery.isError,
    error: collectionQuery.error,

    // Actions
    updateCollection: updateCollectionMutation.mutate,
    updateCollectionAsync: updateCollectionMutation.mutateAsync,
    isUpdating: updateCollectionMutation.isPending,

    toggleVisibility: toggleVisibilityMutation.mutate,
    isTogglingVisibility: toggleVisibilityMutation.isPending,

    deleteCollection: () => {
      console.log('DEBUG: deleteCollection function called for:', collectionId)
      deleteCollectionMutation.mutate()
    },
    deleteCollectionAsync: deleteCollectionMutation.mutateAsync,
    isDeleting: deleteCollectionMutation.isPending,

    // Utilities
    refetch: collectionQuery.refetch,
  }
}

// =====================================
// Convenience Hooks
// =====================================

/**
 * Hook for quick visibility toggle
 */
export function useToggleCollectionVisibility(collectionId: string) {
  const { toggleVisibility, isTogglingVisibility } = useDashboardCollection(collectionId)

  return {
    showCollection: () => toggleVisibility(true),
    hideCollection: () => toggleVisibility(false),
    toggleVisibility,
    isToggling: isTogglingVisibility
  }
}
