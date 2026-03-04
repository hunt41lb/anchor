// @/hooks/core/dashboard-collections/use-dashboard-collections.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { toast } from 'sonner'
import {
  CreateDashboardCollectionSchema,
  getRandomDefaultColor,
  type CreateDashboardCollection
} from '@/schemas/dashboard-collections'
import { logger } from '@/utils/logging/logger'

// =====================================
// Types
// =====================================

export interface DashboardCollectionListItem {
  id: string
  name: string
  color: string | null
  icon: string | null
  position: number
  isDefault: boolean
  isVisible: boolean
  createdAt: string
  updatedAt: string
  tags?: Array<{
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
  }>
}

interface UseDashboardCollectionsOptions {
  includeTags?: boolean
  includeHidden?: boolean
}

interface CreateCollectionMutationContext {
  previousCollections?: DashboardCollectionListItem[]
}

interface CreateCollectionResponse {
  message: string
  collection: DashboardCollectionListItem
}

interface CollectionsApiResponse {
  success?: boolean
  data?: {
    collections: DashboardCollectionListItem[]
    count: number
    includeTags: boolean
  }
  collections?: DashboardCollectionListItem[]  // Fallback for direct response
  count?: number
  includeTags?: boolean
  timestamp?: string
}

// =====================================
// Main Hook
// =====================================

export function useDashboardCollections(options: UseDashboardCollectionsOptions = {}) {
  const { includeTags = true, includeHidden = false } = options
  const queryClient = useQueryClient()

  // Query to fetch dashboard collections
  const collectionsQuery = useQuery<DashboardCollectionListItem[]>({
    queryKey: ['dashboard-collections', { includeTags, includeHidden }],
    queryFn: async (): Promise<DashboardCollectionListItem[]> => {
      const startTime = Date.now()
      logger.info('Fetching dashboard collections', { includeTags, includeHidden })

      const params = new URLSearchParams({
        includeTags: includeTags.toString(),
        includeHidden: includeHidden.toString()
      })
      const url = `/api/core/user/dashboard-collections?${params}`
      const response = await fetch(url)

      if (!response.ok) {
        const errorMessage = `Failed to fetch dashboard collections: ${response.status} ${response.statusText}`
        logger.error(errorMessage, { includeTags, includeHidden, responseStatus: response.status })
        throw new Error(errorMessage)
      }

      const result: CollectionsApiResponse = await response.json()
      const duration = Date.now() - startTime


      // Defensive check for collections array
      if (!result || typeof result !== 'object') {
        logger.error('Invalid API response format', { result, includeTags, includeHidden })
        throw new Error('Invalid response format from dashboard collections API')
      }

      const collections = result.data?.collections || result.collections || []
      
      logger.success('Dashboard collections fetched successfully', {
        collectionCount: collections.length,
        includeTags,
        includeHidden,
        fetchDuration: `${duration}ms`,
        cacheHit: duration < 50
      })

      return collections
    },

    // Optimized caching strategy
    staleTime: 1 * 60 * 1000, // 1 minute (shorter than workspaces since collections change more frequently)
    gcTime: 5 * 60 * 1000, // Keep in cache for 5 minutes

    // Refetch behavior
    refetchOnWindowFocus: true,
    refetchOnMount: 'always',

    // Retry strategy
    retry: (failureCount, error) => {
      if (failureCount >= 3) return false

      logger.warn('Retrying dashboard collections fetch', {
        attempt: failureCount + 1,
        error: error.message,
        nextRetryIn: `${Math.min(1000 * Math.pow(2, failureCount), 4000)}ms`
      })
      return true
    },
    retryDelay: (attemptIndex) => Math.min(1000 * Math.pow(2, attemptIndex), 4000),

    throwOnError: false,
  })

  // Mutation to create new collection from tag selection
  const createCollectionMutation = useMutation<CreateCollectionResponse, Error, CreateDashboardCollection, CreateCollectionMutationContext>({
    mutationFn: async (collectionData: CreateDashboardCollection): Promise<CreateCollectionResponse> => {
      // Validate on client-side first
      const validation = CreateDashboardCollectionSchema.safeParse(collectionData)

      if (!validation.success) {
        const errorMessage = `Invalid collection data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Client-side collection validation failed', {
          collectionData,
          validationErrors: validation.error.issues
        })
        throw new Error(errorMessage)
      }

      const validatedData = validation.data

      logger.info('Creating dashboard collection from tag', {
        tagId: validatedData.tagId,
        workspaceId: validatedData.workspaceId
      })

      const response = await fetch('/api/core/user/dashboard-collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validatedData)
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to create collection'
        logger.error('Collection creation failed', {
          collectionData: validatedData,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()

      logger.success('Dashboard collection created from tag successfully', {
        collectionId: result.data.collection?.id,
        collectionName: result.data.collection?.name,
        tagId: validatedData.tagId
      })

      return result.data
    },

    // Simplified optimistic updates (no tag details available until response)
    onMutate: async (newCollection) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['dashboard-collections'] })

      // Snapshot previous collections
      const previousCollections = queryClient.getQueryData<DashboardCollectionListItem[]>(['dashboard-collections', { includeTags, includeHidden }])

      // Create minimal optimistic collection (we don't know tag details yet)
      const optimisticCollection: DashboardCollectionListItem = {
        id: `temp-${Date.now()}`,
        name: 'Creating...', // We don't know the tag name yet
        color: getRandomDefaultColor(), // Placeholder color
        icon: null,
        position: newCollection.position || 0,
        isDefault: newCollection.isDefault || false,
        isVisible: newCollection.isVisible ?? true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tags: [{
          id: `temp-tag-${Date.now()}`,
          tagId: newCollection.tagId,
          workspaceId: newCollection.workspaceId,
          position: 0,
          createdAt: new Date().toISOString(),
          tag: {
            id: newCollection.tagId,
            name: 'Loading...',
            slug: '',
            color: '#6B7280',
            depth: 0
          },
          workspace: {
            id: newCollection.workspaceId,
            name: 'Loading...',
            slug: ''
          }
        }]
      }

      // Update cache optimistically
      if (previousCollections) {
        const updatedCollections = [optimisticCollection, ...previousCollections]
          .sort((a, b) => a.position - b.position)

        queryClient.setQueryData<DashboardCollectionListItem[]>(
          ['dashboard-collections', { includeTags, includeHidden }],
          updatedCollections
        )
      }

      return { previousCollections }
    },

    onSuccess: (data, variables) => {
      logger.success('Collection creation completed', {
        created: {
          id: data.collection.id,
          name: data.collection.name,
          tagCount: data.collection.tags?.length || 0
        },
        requested: {
          tagId: variables.tagId,
          workspaceId: variables.workspaceId
        }
      })

      toast.success("Collection created!", {
        description: `${data.collection.name} collection has been created successfully.`,
        duration: 4000,
      })

      // Debug logging

      // Replace optimistic update with real data
      const realCollection = data.collection
      const currentCollections = queryClient.getQueryData<DashboardCollectionListItem[]>(['dashboard-collections', { includeTags, includeHidden }])

      if (currentCollections) {
        // Remove temporary collection and add real one
        const filteredCollections = currentCollections.filter(c => !c.id.startsWith('temp-'))
        const updatedCollections = [realCollection, ...filteredCollections]
          .sort((a, b) => a.position - b.position)

        queryClient.setQueryData<DashboardCollectionListItem[]>(
          ['dashboard-collections', { includeTags, includeHidden }],
          updatedCollections
        )
      }

      // Invalidate to ensure fresh data
      queryClient.invalidateQueries({ queryKey: ['dashboard-collections'] })
    },

    onError: (error, variables, context) => {
      logger.error('Collection creation failed', {
        error: error.message,
        variables
      })

      // Revert optimistic updates
      if (context?.previousCollections) {
        queryClient.setQueryData<DashboardCollectionListItem[]>(
          ['dashboard-collections', { includeTags, includeHidden }],
          context.previousCollections
        )
      }

      toast.error("Failed to create collection", {
        description: error.message,
        duration: 4000,
      })
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-collections'] })
    },
  })

  // Enhanced loading states
  const isInitialLoading = collectionsQuery.isLoading && !collectionsQuery.data
  const isBackgroundRefreshing = collectionsQuery.isFetching && !!collectionsQuery.data

  return {
    // Data
    collections: collectionsQuery.data || [],

    // Loading states
    isLoading: collectionsQuery.isLoading,
    isInitialLoading,
    isBackgroundRefreshing,

    // Error handling
    error: collectionsQuery.error,
    isError: collectionsQuery.isError,

    // Actions
    createCollection: createCollectionMutation.mutate,
    createCollectionAsync: createCollectionMutation.mutateAsync,
    isCreating: createCollectionMutation.isPending,

    // Utilities
    refetch: collectionsQuery.refetch,
    lastUpdated: collectionsQuery.dataUpdatedAt,
  }
}

// =====================================
// Convenience Hooks
// =====================================

/**
 * Hook for visible collections only
 */
export function useVisibleDashboardCollections() {
  return useDashboardCollections({ includeTags: true, includeHidden: false })
}

/**
 * Hook for collection statistics
 */
export function useDashboardCollectionStats() {
  const { collections, isLoading } = useDashboardCollections({ includeHidden: true })

  const stats = useMemo(() => {
    if (!collections.length) {
      return {
        total: 0,
        visible: 0,
        hidden: 0,
        system: 0,
        custom: 0,
        totalTags: 0,
        averageTagsPerCollection: 0
      }
    }

    const totalTags = collections.reduce((sum, c) => sum + (c.tags?.length || 0), 0)

    return {
      total: collections.length,
      visible: collections.filter(c => c.isVisible).length,
      hidden: collections.filter(c => !c.isVisible).length,
      system: collections.filter(c => c.isDefault).length,
      custom: collections.filter(c => !c.isDefault).length,
      totalTags,
      averageTagsPerCollection: collections.length > 0 ? Math.round(totalTags / collections.length * 10) / 10 : 0
    }
  }, [collections])

  return {
    stats,
    isLoading
  }
}
