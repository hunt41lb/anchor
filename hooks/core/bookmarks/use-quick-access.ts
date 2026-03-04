// @/hooks/core/bookmarks/use-quick-access.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { logger } from '@/utils/logging/logger'

// =====================================
// Types
// =====================================

export interface QuickAccessBookmark {
  id: string
  title: string
  url: string
  fullDomain: string
  favicon: string | null
  workspaceId: string
  workspace: {
    slug: string
    name: string
  }
}

export interface QuickAccessResponse {
  bookmarks: QuickAccessBookmark[]
  count: number
}

interface WorkspaceInfo {
  slug: string
  name: string
}

interface BookmarkFromAPI {
  id: string
  title: string
  url: string
  fullDomain: string
  favicon: string | null
  workspaceId: string
}

// =====================================
// Query Keys
// =====================================

export const quickAccessQueryKeys = {
  all: ['quickAccess'] as const,
  bookmarks: () => [...quickAccessQueryKeys.all, 'bookmarks'] as const,
}

// =====================================
// Hook for Quick Access Bookmarks
// =====================================

export function useQuickAccess() {
  const queryClient = useQueryClient()

  // Query to fetch all quick access bookmarks across workspaces
  const quickAccessQuery = useQuery<QuickAccessResponse>({
    queryKey: quickAccessQueryKeys.bookmarks(),
    queryFn: async (): Promise<QuickAccessResponse> => {
      logger.info('Fetching quick access bookmarks across all workspaces')
      
      try {
        // First, get user preferences to get the saved order
        const preferencesResponse = await fetch('/api/core/user/preferences')
        const preferences = preferencesResponse.ok ? await preferencesResponse.json() : null
        const savedOrder = preferences?.quickAccessOrder as string[] | null

        // Get all workspaces the user has access to
        const workspacesResponse = await fetch('/api/core/workspaces?status=active')
        if (!workspacesResponse.ok) {
          throw new Error('Failed to fetch workspaces')
        }
        const workspacesData = await workspacesResponse.json()
        const workspaces = workspacesData.data?.workspaces || workspacesData.workspaces || []

        // Fetch quick access bookmarks from each workspace
        const quickAccessPromises = workspaces.map(async (workspace: WorkspaceInfo) => {
          const response = await fetch(`/api/core/workspaces/${workspace.slug}/bookmarks?isQuickAccess=true&limit=100`)
          if (!response.ok) {
            console.warn(`Failed to fetch quick access bookmarks from workspace ${workspace.slug}`)
            return { bookmarks: [] as QuickAccessBookmark[] }
          }
          const data = await response.json()
          return {
            bookmarks: (data.bookmarks || []).map((bookmark: BookmarkFromAPI): QuickAccessBookmark => ({
              ...bookmark,
              workspace: {
                slug: workspace.slug,
                name: workspace.name
              }
            }))
          }
        })

        // Wait for all requests to complete
        const results = await Promise.all(quickAccessPromises)
        
        // Combine all bookmarks
        let allQuickAccessBookmarks = results.flatMap(result => result.bookmarks)

        // Apply saved order if it exists
        if (savedOrder && savedOrder.length > 0) {
          allQuickAccessBookmarks = allQuickAccessBookmarks.sort((a, b) => {
            const aIndex = savedOrder.indexOf(a.id)
            const bIndex = savedOrder.indexOf(b.id)
            
            // If both are in saved order, use that order
            if (aIndex !== -1 && bIndex !== -1) {
              return aIndex - bIndex
            }
            // If only one is in saved order, it comes first
            if (aIndex !== -1) return -1
            if (bIndex !== -1) return 1
            // Otherwise, maintain original order
            return 0
          })
        }

        logger.info('Quick access bookmarks fetched successfully', {
          workspaceCount: workspaces.length,
          bookmarkCount: allQuickAccessBookmarks.length
        })

        return {
          bookmarks: allQuickAccessBookmarks,
          count: allQuickAccessBookmarks.length
        }
      } catch (error) {
        logger.error('Failed to fetch quick access bookmarks', { error })
        throw error
      }
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  })

  // Mutation to add bookmarks to quick access
  const addToQuickAccessMutation = useMutation({
    mutationFn: async ({ bookmarkId, workspaceSlug }: { bookmarkId: string; workspaceSlug: string }) => {
      const response = await fetch(`/api/core/workspaces/${workspaceSlug}/bookmarks/${bookmarkId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          bookmark: {
            isQuickAccess: true
          }
        }),
      })

      if (!response.ok) {
        throw new Error(`Failed to add bookmark to quick access: ${response.statusText}`)
      }

      return response.json()
    },
    onSuccess: (data, variables) => {
      // Invalidate and refetch quick access bookmarks
      queryClient.invalidateQueries({ queryKey: quickAccessQueryKeys.bookmarks() })
      
      // Also invalidate the specific workspace's bookmark list to update the UI
      queryClient.invalidateQueries({ 
        queryKey: ['bookmarks', 'list', variables.workspaceSlug] 
      })
      
      toast.success('Added to quick access')
      logger.info('Bookmark added to quick access', { bookmarkId: variables.bookmarkId })
    },
    onError: (error, variables) => {
      toast.error('Failed to add to quick access')
      logger.error('Failed to add bookmark to quick access', { 
        bookmarkId: variables.bookmarkId, 
        error 
      })
    }
  })

  // Mutation to remove bookmarks from quick access
  const removeFromQuickAccessMutation = useMutation({
    mutationFn: async ({ bookmarkId, workspaceSlug }: { bookmarkId: string; workspaceSlug: string }) => {
      const response = await fetch(`/api/core/workspaces/${workspaceSlug}/bookmarks/${bookmarkId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          bookmark: {
            isQuickAccess: false
          }
        }),
      })

      if (!response.ok) {
        throw new Error(`Failed to remove bookmark from quick access: ${response.statusText}`)
      }

      return response.json()
    },
    onSuccess: (data, variables) => {
      // Invalidate and refetch quick access bookmarks
      queryClient.invalidateQueries({ queryKey: quickAccessQueryKeys.bookmarks() })
      
      // Also invalidate the specific workspace's bookmark list to update the UI
      queryClient.invalidateQueries({ 
        queryKey: ['bookmarks', 'list', variables.workspaceSlug] 
      })
      
      toast.success('Removed from quick access')
      logger.info('Bookmark removed from quick access', { bookmarkId: variables.bookmarkId })
    },
    onError: (error, variables) => {
      toast.error('Failed to remove from quick access')
      logger.error('Failed to remove bookmark from quick access', { 
        bookmarkId: variables.bookmarkId, 
        error 
      })
    }
  })

  // Mutation to bulk add bookmarks to quick access
  const bulkAddToQuickAccessMutation = useMutation({
    mutationFn: async (bookmarks: Array<{ bookmarkId: string; workspaceSlug: string }>) => {
      const promises = bookmarks.map(({ bookmarkId, workspaceSlug }) =>
        fetch(`/api/core/workspaces/${workspaceSlug}/bookmarks/${bookmarkId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            bookmark: {
              isQuickAccess: true
            }
          }),
        })
      )

      const responses = await Promise.all(promises)
      
      // Check if any requests failed
      const failedRequests = responses.filter(response => !response.ok)
      if (failedRequests.length > 0) {
        throw new Error(`Failed to add ${failedRequests.length} bookmarks to quick access`)
      }

      return responses.map(response => response.json())
    },
    onSuccess: (data, variables) => {
      // Invalidate and refetch quick access bookmarks
      queryClient.invalidateQueries({ queryKey: quickAccessQueryKeys.bookmarks() })
      
      // Invalidate workspace bookmark lists
      const workspaceSlugs = [...new Set(variables.map(b => b.workspaceSlug))]
      workspaceSlugs.forEach(workspaceSlug => {
        queryClient.invalidateQueries({ 
          queryKey: ['bookmarks', 'list', workspaceSlug] 
        })
      })
      
      toast.success(`Added ${variables.length} bookmarks to quick access`)
      logger.info('Bookmarks bulk added to quick access', { count: variables.length })
    },
    onError: (error, variables) => {
      toast.error('Failed to add bookmarks to quick access')
      logger.error('Failed to bulk add bookmarks to quick access', { 
        count: variables.length, 
        error 
      })
    }
  })

  // Mutation to update quick access order in user preferences
  const updateQuickAccessOrderMutation = useMutation({
    mutationFn: async (bookmarkIds: string[]) => {
      const response = await fetch('/api/core/user/preferences', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          quickAccessOrder: bookmarkIds
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to update quick access order')
      }

      return response.json()
    },
    onSuccess: (data, variables) => {
      // Invalidate and refetch quick access bookmarks to apply the new order
      queryClient.invalidateQueries({ queryKey: quickAccessQueryKeys.bookmarks() })
      
      logger.info('Quick access order updated', { count: variables.length })
    },
    onError: (error) => {
      toast.error('Failed to save bookmark order')
      logger.error('Failed to update quick access order', { error })
    }
  })

  return {
    // Data
    bookmarks: quickAccessQuery.data?.bookmarks || [],
    count: quickAccessQuery.data?.count || 0,
    
    // Loading states
    isLoading: quickAccessQuery.isLoading,
    isError: quickAccessQuery.isError,
    error: quickAccessQuery.error,
    
    // Actions
    addToQuickAccess: addToQuickAccessMutation.mutateAsync,
    removeFromQuickAccess: removeFromQuickAccessMutation.mutateAsync,
    bulkAddToQuickAccess: bulkAddToQuickAccessMutation.mutateAsync,
    updateQuickAccessOrder: updateQuickAccessOrderMutation.mutateAsync,
    
    // Mutation states
    isAdding: addToQuickAccessMutation.isPending,
    isRemoving: removeFromQuickAccessMutation.isPending,
    isBulkAdding: bulkAddToQuickAccessMutation.isPending,
    
    // Refetch
    refetch: quickAccessQuery.refetch,
  }
}

// =====================================
// Hook for Quick Access Management in Workspace Context
// =====================================

export function useQuickAccessInWorkspace(workspaceSlug: string) {
  const { addToQuickAccess, removeFromQuickAccess, ...quickAccessData } = useQuickAccess()

  // Helper functions that automatically pass the workspace slug
  const addBookmarkToQuickAccess = async (bookmarkId: string) => {
    return addToQuickAccess({ bookmarkId, workspaceSlug })
  }

  const removeBookmarkFromQuickAccess = async (bookmarkId: string) => {
    return removeFromQuickAccess({ bookmarkId, workspaceSlug })
  }

  // Toggle function for convenience
  const toggleQuickAccess = async (bookmarkId: string, isCurrentlyQuickAccess: boolean) => {
    if (isCurrentlyQuickAccess) {
      return removeBookmarkFromQuickAccess(bookmarkId)
    } else {
      return addBookmarkToQuickAccess(bookmarkId)
    }
  }

  return {
    ...quickAccessData,
    addBookmark: addBookmarkToQuickAccess,
    removeBookmark: removeBookmarkFromQuickAccess,
    toggleQuickAccess,
  }
}