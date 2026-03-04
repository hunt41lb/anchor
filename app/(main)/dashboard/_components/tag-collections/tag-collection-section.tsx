// @/app/(main)/dashboard/_components/tag-collections/tag-collection-section.tsx

"use client"

import React, { useState, useMemo } from 'react'
import { TagCollectionSelector } from './tag-collection-selector'
import { TagCollectionContent } from './tag-collection-content'
import {
  useDashboardCollections
} from '@/hooks/core/dashboard-collections'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorBanner } from '@/components/ui/error-display'

export function TagCollectionSection() {
  const queryClient = useQueryClient()
  
  // Fetch user's dashboard collections
  const {
    collections,
    isLoading,
    isError,
    error,
    refetch
  } = useDashboardCollections({
    includeTags: true,
    includeHidden: false
  })

  // Stable deletion mutation that won't be recreated on every render
  const deleteCollectionMutation = useMutation({
    mutationFn: async (collectionId: string): Promise<void> => {
      const response = await fetch(`/api/core/user/dashboard-collections/${collectionId}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to delete collection'
        throw new Error(errorMessage)
      }

      const result = await response.json()
      return result
    },
    onSuccess: (data, collectionId) => {
      toast.success("Collection deleted!", {
        description: "Collection has been deleted.",
        duration: 4000,
      })

      // Update cache by removing the deleted collection and invalidating queries
      queryClient.removeQueries({ queryKey: ['dashboard-collection', collectionId] })
      
      // Update collections list cache
      const collectionsListKeys = queryClient.getQueriesData({ queryKey: ['dashboard-collections'] })
      collectionsListKeys.forEach(([queryKey, collectionsData]) => {
        if (Array.isArray(collectionsData)) {
          const updatedCollections = collectionsData.filter((collection: { id: string }) =>
            collection.id !== collectionId
          )
          queryClient.setQueryData(queryKey, updatedCollections)
        }
      })

      // Update active collection if we deleted the current one
      if (activeCollectionId === collectionId) {
        const remaining = collections?.filter(col => col.id !== collectionId)
        setActiveCollectionId(remaining?.[0]?.id || '')
      }
    },
    onError: (error) => {
      toast.error("Failed to delete collection", {
        description: error.message,
        duration: 4000,
      })
    }
  })

  const [activeCollectionId, setActiveCollectionId] = useState<string>('')

  // Set default active collection when data loads
  React.useEffect(() => {
    if (collections && collections.length > 0 && !activeCollectionId) {
      // Try to find "Recently Added" or use the first collection
      const recentCollection = collections.find(c => c.name === 'Recently Added')
      const defaultCollection = recentCollection || collections[0]
      setActiveCollectionId(defaultCollection.id)
    }
  }, [collections, activeCollectionId])

  // Transform our data to match the existing interface
  const transformedCollections = useMemo(() => {
    if (!collections || !Array.isArray(collections)) {
      return []
    }
    const transformed = collections.map(collection => ({
      id: collection.id,
      name: collection.name,
      workspaceSlug: collection.tags?.[0]?.workspace?.slug,
      tagIds: collection.tags?.map(tag => tag.tagId),
      color: collection.color,
      icon: collection.icon,
      isDeletable: !collection.isDefault || collection.name === 'Recently Added'
    }))
    return transformed
  }, [collections])

  const handleAddCollection = async () => {
    // After successful collection creation, wait a moment then refetch the data
    try {
      await new Promise(resolve => setTimeout(resolve, 500)) // Wait 500ms
      const result = await refetch()
      // Find the newest collection (just created) and make it active
      if (result.data && result.data.length > 0) {
        const newestCollection = result.data.reduce((newest, current) => {
          return new Date(current.createdAt) > new Date(newest.createdAt) ? current : newest
        })
        setActiveCollectionId(newestCollection.id)
      }
    } catch (error) {
      console.error('Failed to refresh collections after creation:', error)
    }
  }

  const handleRemoveCollection = (collectionId: string) => {
    // Use the hook for the specific collection to delete it
    if (!collections) return
    
    const collectionToDelete = collections.find(c => c.id === collectionId)
    if (collectionToDelete) {
      // Delete handled by mutation passed to child component

      // Update active collection if we're deleting the current one
      if (activeCollectionId === collectionId) {
        const remaining = collections.filter(col => col.id !== collectionId)
        setActiveCollectionId(remaining[0]?.id || '')
      }
    }
  }

  const handleConfigureCollection = () => {
    // Configuration handled in dialog component
  }

  // Get the active collection data
  const activeCollection = transformedCollections.find(col => col.id === activeCollectionId)

  // Loading state
  if (isLoading) {
    return (
      <div className="space-y-4 px-6">
        <div className="w-full">
          {/* Collection selector skeleton */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-32" />
              <Skeleton className="h-9 w-24" />
              <Skeleton className="h-9 w-28" />
            </div>
            <Skeleton className="h-9 w-20" />
          </div>

          {/* Content skeleton */}
          <div className="space-y-4 px-6">
            <div className="flex items-center justify-between">
              <div>
                <Skeleton className="h-8 w-48 mb-2" />
                <Skeleton className="h-4 w-64" />
              </div>
            </div>
            <Skeleton className="h-64 w-full rounded-lg" />
          </div>
        </div>
      </div>
    )
  }

  // Error state
  if (isError) {
    console.error('Dashboard collections error:', error)
    return (
      <div className="space-y-4 px-6">
        <div className="w-full">
          <ErrorBanner
            message={error?.message || 'Something went wrong while loading your dashboard collections.'}
          />
        </div>
      </div>
    )
  }

  // Additional safety check for undefined collections
  if (!isLoading && !isError && !collections) {
    console.error('Collections is undefined but not in loading or error state')
    return (
      <div className="space-y-4 px-6">
        <div className="w-full">
          <ErrorBanner
            message="Unable to load dashboard collections. Please try refreshing the page."
          />
        </div>
      </div>
    )
  }


  return (
    <div className="space-y-4 px-6">
      <div className="w-full">
        <TagCollectionSelector
          collections={transformedCollections}
          realCollections={collections}
          activeCollectionId={activeCollectionId}
          onCollectionSelect={setActiveCollectionId}
          onCollectionRemove={handleRemoveCollection}
          onCollectionConfigure={handleConfigureCollection}
          onAddCollection={handleAddCollection}
          onDeleteCollection={deleteCollectionMutation.mutateAsync}
        />

        {/* Content Area */}
        {activeCollection && (
          <div className="mt-4">
            <TagCollectionContent
              collection={activeCollection}
              realCollection={collections?.find(c => c.id === activeCollectionId)}
            />
          </div>
        )}

        {/* Empty state when no collections */}
        {collections && collections.length === 0 && (
          <div className="mt-4 border rounded-lg p-8 text-center text-muted-foreground">
            <p className="font-medium">No tag collections</p>
            <p className="text-sm mt-1">
              Add a tag collection to organize your bookmarks
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
