// @/hooks/core/bookmarks/use-bookmark.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { UpdateBookmarkSchema, type UpdateBookmark } from '@/schemas/bookmark'
import { logger } from '@/utils/logging/logger'
import { bookmarkQueryKeys, type Bookmark } from './'

// =====================================
// Types
// =====================================

export interface BookmarkDetail extends Bookmark {
  relatedBookmarks?: Bookmark[]
}

export interface BookmarkDetailResponse {
  bookmark: BookmarkDetail
  stats?: {
    total: number
    archived: number
    domains: number
    tags: number
  }
  relatedBookmarks?: Bookmark[]
}

interface UpdateBookmarkParams {
  bookmarkData?: UpdateBookmark
  addTags?: string[]
  removeTags?: string[]
  replaceTags?: string[]
}

interface UpdateBookmarkResponse {
  bookmark: Bookmark
  stats: {
    total: number
    archived: number
    domains: number
    tags: number
  }
  operations: {
    bookmarkUpdated: boolean
    tagsAdded: number
    tagsRemoved: number
    tagsReplaced: boolean
  }
}

interface DeleteBookmarkResponse {
  success: boolean
  deletedBookmark: {
    id: string
    title: string
    url: string
    domain: string
  }
  stats: {
    total: number
    archived: number
    domains: number
    tags: number
  }
  totalCount: number
}

interface BookmarkStats {
  total: number
  archived: number
  domains: number
  tags: number
}

interface ApiResponse<T> {
  data?: T
  bookmark?: Bookmark
  stats?: BookmarkStats
  relatedBookmarks?: Bookmark[]
}

// =====================================
// Main Hook
// =====================================

export function useBookmark(workspaceSlug: string, bookmarkId: string, include: string[] = [], enabled: boolean = true) {
  const queryClient = useQueryClient()

  // Query to fetch individual bookmark
  const bookmarkQuery = useQuery<BookmarkDetail>({
    queryKey: bookmarkQueryKeys.detail(workspaceSlug, bookmarkId),
    queryFn: async (): Promise<BookmarkDetail> => {
      const startTime = Date.now()
      logger.info('Fetching bookmark', { workspaceSlug, bookmarkId })

      // Build query parameters
      const params = new URLSearchParams()
      if (include.length > 0) {
        params.append('include', include.join(','))
      }

      const url = `/api/core/workspaces/${workspaceSlug}/bookmarks/${bookmarkId}${params.toString() ? `?${params.toString()}` : ''}`
      const response = await fetch(url)

      if (!response.ok) {
        const errorMessage = `Failed to fetch bookmark: ${response.status} ${response.statusText}`
        logger.error(errorMessage, { workspaceSlug, bookmarkId, responseStatus: response.status })
        throw new Error(errorMessage)
      }

      const result: ApiResponse<BookmarkDetailResponse> = await response.json()
      const duration = Date.now() - startTime

      // Handle both formats
      const bookmark = result.data?.bookmark || result.bookmark
      if (!bookmark) {
        throw new Error('Bookmark not found')
      }

      logger.success('Bookmark fetched successfully', {
        workspaceSlug,
        bookmarkId,
        bookmarkTitle: bookmark.title,
        fetchDuration: `${duration}ms`,
        cacheHit: duration < 50
      })

      return {
        ...bookmark,
        relatedBookmarks: result.data?.relatedBookmarks || result.relatedBookmarks
      }
    },

    // Caching strategy
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes
    refetchOnWindowFocus: false, // Less aggressive for individual items
    enabled, // Only run query when enabled

    // Error handling
    throwOnError: false,
    retry: (failureCount, error) => {
      if (failureCount >= 2) return false

      logger.warn('Retrying bookmark fetch', {
        attempt: failureCount + 1,
        workspaceSlug,
        bookmarkId,
        error: error.message
      })
      return true
    },
  })

  // Mutation to update bookmark
  const updateBookmarkMutation = useMutation<UpdateBookmarkResponse, Error, UpdateBookmarkParams>({
    mutationFn: async (params: UpdateBookmarkParams): Promise<UpdateBookmarkResponse> => {
      const { bookmarkData, addTags, removeTags, replaceTags } = params

      // Client-side validation for bookmark data
      if (bookmarkData) {
        const validation = UpdateBookmarkSchema.safeParse(bookmarkData)
        if (!validation.success) {
          const errorMessage = `Invalid bookmark data: ${validation.error.issues.map(i => i.message).join(', ')}`
          logger.error('Client-side bookmark update validation failed', {
            bookmarkData,
            validationErrors: validation.error.issues
          })
          throw new Error(errorMessage)
        }
      }

      logger.info('Updating bookmark', {
        workspaceSlug,
        bookmarkId,
        hasBookmarkData: !!bookmarkData,
        addTagsCount: addTags?.length || 0,
        removeTagsCount: removeTags?.length || 0,
        replaceTagsCount: replaceTags?.length || 0
      })

      const response = await fetch(`/api/core/workspaces/${workspaceSlug}/bookmarks/${bookmarkId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookmark: bookmarkData,
          addTags,
          removeTags,
          replaceTags
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to update bookmark'
        logger.error('Bookmark update failed', {
          workspaceSlug,
          bookmarkId,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()

      logger.success('Bookmark updated successfully', {
        bookmarkId: result.bookmark?.id,
        bookmarkTitle: result.bookmark?.title,
        operations: result.operations
      })

      return result
    },

    onSuccess: (data) => {
      const operations = data.operations
      const messages = []

      if (operations.bookmarkUpdated) messages.push('bookmark updated')
      if (operations.tagsAdded > 0) messages.push(`${operations.tagsAdded} tag(s) added`)
      if (operations.tagsRemoved > 0) messages.push(`${operations.tagsRemoved} tag(s) removed`)
      if (operations.tagsReplaced) messages.push('tags replaced')

      toast.success("Bookmark updated!", {
        description: `${data.bookmark.title}: ${messages.join(', ')}`,
        duration: 4000,
      })

      // Update cache with new data
      queryClient.setQueryData(bookmarkQueryKeys.detail(workspaceSlug, bookmarkId), data.bookmark)

      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: bookmarkQueryKeys.lists() })
      queryClient.invalidateQueries({ queryKey: bookmarkQueryKeys.detail(workspaceSlug, bookmarkId) })
    },

    onError: (error) => {
      logger.error('Bookmark update failed', {
        error: error.message,
        workspaceSlug,
        bookmarkId
      })

      toast.error("Failed to update bookmark", {
        description: error.message,
        duration: 4000,
      })
    }
  })

  // Mutation to delete bookmark
  const deleteBookmarkMutation = useMutation<DeleteBookmarkResponse, Error, void>({
    mutationFn: async (): Promise<DeleteBookmarkResponse> => {
      logger.info('Deleting bookmark', { workspaceSlug, bookmarkId })

      const response = await fetch(`/api/core/workspaces/${workspaceSlug}/bookmarks/${bookmarkId}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to delete bookmark'
        logger.error('Bookmark deletion failed', {
          workspaceSlug,
          bookmarkId,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()

      logger.success('Bookmark deleted successfully', {
        deletedBookmark: result.deletedBookmark
      })

      return result
    },

    onSuccess: (data) => {
      toast.success("Bookmark deleted!", {
        description: `${data.deletedBookmark.title} has been deleted.`,
        duration: 4000,
      })

      // Remove from cache
      queryClient.removeQueries({ queryKey: bookmarkQueryKeys.detail(workspaceSlug, bookmarkId) })

      // Invalidate lists to update counts
      queryClient.invalidateQueries({ queryKey: bookmarkQueryKeys.lists() })
    },

    onError: (error) => {
      logger.error('Bookmark deletion failed', {
        error: error.message,
        workspaceSlug,
        bookmarkId
      })

      toast.error("Failed to delete bookmark", {
        description: error.message,
        duration: 4000,
      })
    }
  })

  return {
    // Data
    bookmark: bookmarkQuery.data,

    // Loading states
    isLoading: bookmarkQuery.isLoading,
    isError: bookmarkQuery.isError,
    error: bookmarkQuery.error,

    // Actions
    updateBookmark: updateBookmarkMutation.mutate,
    updateBookmarkAsync: updateBookmarkMutation.mutateAsync,
    isUpdating: updateBookmarkMutation.isPending,

    deleteBookmark: deleteBookmarkMutation.mutate,
    deleteBookmarkAsync: deleteBookmarkMutation.mutateAsync,
    isDeleting: deleteBookmarkMutation.isPending,

    // Utilities
    refetch: bookmarkQuery.refetch,

    // Performance info
    lastUpdated: bookmarkQuery.dataUpdatedAt,
    fetchStatus: bookmarkQuery.fetchStatus,
  }
}

// =====================================
// Convenience Hooks
// =====================================

/**
 * Hook for bookmark with related bookmarks
 */
export function useBookmarkWithRelated(workspaceSlug: string, bookmarkId: string) {
  return useBookmark(workspaceSlug, bookmarkId, ['related', 'stats'])
}
