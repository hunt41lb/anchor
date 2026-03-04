// @/hooks/core/bookmarks/use-bookmarks.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { toast } from 'sonner'
import {
  CreateBookmarkSchema,
  type CreateBookmark,
  type BookmarkFilter
} from '@/schemas/bookmark'
import { logger } from '@/utils/logging/logger'
import { lightweightTagQueryKeys } from '../tags/use-lightweight-tags'

// =====================================
// Types
// =====================================

export interface Bookmark {
  id: string
  url: string
  title: string
  description: string | null
  domain: string
  subdomain: string | null
  fullDomain: string
  favicon: string | null
  customIcon: string | null
  customFaviconUrl: string | null
  isCustomIcon: boolean
  metadata: Record<string, unknown>
  isLocal: boolean
  ipAddress: string | null
  privateUrl: string | null
  publicUrl: string | null
  reachable: boolean | null
  workspaceId: string
  createdById: string
  createdAt: string
  updatedAt: string
  archivedAt: string | null
  tags: Array<{
    tag: {
      id: string
      name: string
      slug: string
      color: string
    }
  }>
}

export interface BookmarkListResponse {
  bookmarks: Bookmark[]
  totalCount: number
  totalPages: number
  currentPage: number
  pageSize: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export interface BookmarksQueryOptions {
  workspaceSlug: string
  filters?: BookmarkFilter
  sortBy?: 'createdAt' | 'updatedAt' | 'title' | 'domain'
  sortOrder?: 'asc' | 'desc'
  page?: number
  limit?: number
  include?: string[]
}

interface CreateBookmarkMutationContext {
  previousBookmarks?: Bookmark[]
}

interface CreateBookmarkResponse {
  bookmark: Bookmark
  stats: {
    total: number
    archived: number
    domains: number
    tags: number
  }
  domains: string[]
  totalCount: number
  autoTagging?: {
    applied: boolean
    skipped?: boolean
    createdTags?: Array<{
      id: string
      name: string
      color: string
    }>
    existingTags?: Array<{
      id: string
      name: string
      color: string
    }>
    errors?: string[]
  }
}

interface BookmarkStats {
  total: number
  archived: number
  domains: number
  tags: number
}

interface ApiResponse<T> {
  data?: T
  bookmarks?: Bookmark[]
  totalCount?: number
  totalPages?: number
  currentPage?: number
  pageSize?: number
  hasNextPage?: boolean
  hasPreviousPage?: boolean
  stats?: BookmarkStats
  domains?: string[]
}

// =====================================
// Query Keys
// =====================================

export const bookmarkQueryKeys = {
  all: ['bookmarks'] as const,
  lists: () => [...bookmarkQueryKeys.all, 'list'] as const,
  list: (workspaceSlug: string, filters?: BookmarkFilter, sort?: string, page?: number) =>
    [...bookmarkQueryKeys.lists(), workspaceSlug, filters, sort, page] as const,
  details: () => [...bookmarkQueryKeys.all, 'detail'] as const,
  detail: (workspaceSlug: string, bookmarkId: string) =>
    [...bookmarkQueryKeys.details(), workspaceSlug, bookmarkId] as const,
}

// =====================================
// Main Hook
// =====================================

export function useBookmarks(options: BookmarksQueryOptions) {
  const {
    workspaceSlug,
    filters,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    page = 1,
    limit = 50,
    include = []
  } = options
  const queryClient = useQueryClient()

  // Query to fetch bookmarks
  const bookmarksQuery = useQuery<BookmarkListResponse>({
    queryKey: bookmarkQueryKeys.list(workspaceSlug, filters, `${sortBy}-${sortOrder}`, page),
    queryFn: async (): Promise<BookmarkListResponse> => {
      const startTime = Date.now()
      logger.info('Fetching bookmarks', { workspaceSlug, filters, sortBy, sortOrder, page })

      // Build query parameters
      const params = new URLSearchParams({
        sortBy,
        sortOrder,
        page: page.toString(),
        limit: limit.toString(),
      })

      if (filters?.search) params.append('search', filters.search)
      if (filters?.tagIds?.length) params.append('tagIds', filters.tagIds.join(','))
      if (filters?.domains?.length) params.append('domains', filters.domains.join(','))
      if (filters?.isLocal !== undefined) params.append('isLocal', filters.isLocal.toString())
      if (filters?.reachable !== undefined) params.append('reachable', filters.reachable.toString())
      if (filters?.isArchived !== undefined) params.append('isArchived', filters.isArchived.toString())
      if (filters?.createdAfter) params.append('createdAfter', filters.createdAfter.toISOString())
      if (filters?.createdBefore) params.append('createdBefore', filters.createdBefore.toISOString())
      if (include.length > 0) params.append('include', include.join(','))

      const url = `/api/core/workspaces/${workspaceSlug}/bookmarks?${params.toString()}`
      const response = await fetch(url)

      if (!response.ok) {
        const errorMessage = `Failed to fetch bookmarks: ${response.status} ${response.statusText}`
        logger.error(errorMessage, { workspaceSlug, filters, responseStatus: response.status })
        throw new Error(errorMessage)
      }

      const result: ApiResponse<BookmarkListResponse> = await response.json()
      const duration = Date.now() - startTime

      // Handle both new format (with data wrapper) and old format (direct properties)
      const bookmarksData: BookmarkListResponse = result.data || {
        bookmarks: result.bookmarks || [],
        totalCount: result.totalCount || 0,
        totalPages: result.totalPages || 1,
        currentPage: result.currentPage || 1,
        pageSize: result.pageSize || limit,
        hasNextPage: result.hasNextPage || false,
        hasPreviousPage: result.hasPreviousPage || false,
      }

      logger.success('Bookmarks fetched successfully', {
        workspaceSlug,
        bookmarkCount: bookmarksData.bookmarks.length,
        totalCount: bookmarksData.totalCount,
        fetchDuration: `${duration}ms`,
        cacheHit: duration < 50
      })

      return bookmarksData
    },

    // Optimized caching strategy
    staleTime: 1 * 60 * 1000, // 1 minute
    gcTime: 5 * 60 * 1000, // Keep in cache for 5 minutes

    // Better refetch behavior
    refetchOnWindowFocus: true,
    refetchOnMount: 'always',

    // Improved retry strategy
    retry: (failureCount, error) => {
      if (failureCount >= 3) return false

      logger.warn('Retrying bookmarks fetch', {
        attempt: failureCount + 1,
        workspaceSlug,
        error: error.message,
        nextRetryIn: `${Math.min(1000 * Math.pow(2, failureCount), 4000)}ms`
      })
      return true
    },
    retryDelay: (attemptIndex) => Math.min(1000 * Math.pow(2, attemptIndex), 4000),

    // Better error handling
    throwOnError: false,
  })

  // Mutation to create new bookmark
  const createBookmarkMutation = useMutation<CreateBookmarkResponse, Error, CreateBookmark, CreateBookmarkMutationContext>({
    mutationFn: async (bookmarkData: CreateBookmark): Promise<CreateBookmarkResponse> => {
      // Client-side validation
      const validation = CreateBookmarkSchema.safeParse(bookmarkData)

      if (!validation.success) {
        const errorMessage = `Invalid bookmark data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Client-side bookmark validation failed', {
          bookmarkData,
          validationErrors: validation.error.issues
        })
        throw new Error(errorMessage)
      }

      const validatedData = validation.data

      logger.info('Creating bookmark', {
        url: validatedData.url,
        title: validatedData.title,
        workspaceSlug
      })

      const response = await fetch(`/api/core/workspaces/${workspaceSlug}/bookmarks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validatedData)
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to create bookmark'
        logger.error('Bookmark creation failed', {
          bookmarkData: validatedData,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()

      logger.success('Bookmark created successfully', {
        bookmarkId: result.bookmark?.id,
        bookmarkTitle: result.bookmark?.title,
        bookmarkUrl: result.bookmark?.url
      })

      return result
    },

    // Optimistic updates
    onMutate: async (newBookmark) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: bookmarkQueryKeys.lists() })

      // Snapshot the previous bookmarks
      const previousBookmarks = queryClient.getQueryData<BookmarkListResponse>(
        bookmarkQueryKeys.list(workspaceSlug, filters, `${sortBy}-${sortOrder}`, page)
      )

      // Optimistically add the new bookmark
      if (previousBookmarks) {
        const optimisticBookmark: Bookmark = {
          id: `temp-${Date.now()}`,
          url: newBookmark.url,
          title: newBookmark.title,
          description: newBookmark.description || null,
          domain: new URL(newBookmark.url).hostname,
          subdomain: null,
          fullDomain: new URL(newBookmark.url).hostname,
          favicon: null,
          customIcon: newBookmark.customIcon || null,
          customFaviconUrl: newBookmark.customFaviconUrl || null,
          isCustomIcon: !!(newBookmark.customIcon || newBookmark.customFaviconUrl),
          metadata: newBookmark.metadata || {},
          isLocal: false,
          ipAddress: null,
          privateUrl: null,
          publicUrl: null,
          reachable: null,
          workspaceId: 'temp',
          createdById: 'current-user',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          archivedAt: null,
          tags: []
        }

        queryClient.setQueryData<BookmarkListResponse>(
          bookmarkQueryKeys.list(workspaceSlug, filters, `${sortBy}-${sortOrder}`, page),
          {
            ...previousBookmarks,
            bookmarks: [optimisticBookmark, ...previousBookmarks.bookmarks],
            totalCount: previousBookmarks.totalCount + 1
          }
        )
      }

      return { previousBookmarks: previousBookmarks?.bookmarks }
    },

    onSuccess: (data, variables, context) => {
      logger.success('Bookmark creation completed', {
        created: {
          id: data.bookmark.id,
          title: data.bookmark.title,
          url: data.bookmark.url
        },
        requested: {
          title: variables.title,
          url: variables.url
        },
        hadOptimisticUpdate: !!context?.previousBookmarks
      })

      // Create success message with auto-tagging info
      let description = `${data.bookmark.title} has been saved successfully.`
      
      if (data.autoTagging?.applied) {
        const totalAutoTags = (data.autoTagging.createdTags?.length || 0) + (data.autoTagging.existingTags?.length || 0)
        if (totalAutoTags > 0) {
          description += ` Auto-tagged with ${totalAutoTags} tag${totalAutoTags === 1 ? '' : 's'}.`
        }
      } else if (data.autoTagging?.skipped) {
        description += ` Auto-tagging was skipped.`
      }

      toast.success("Bookmark created!", {
        description,
        duration: 4000,
      })

      // Replace optimistic update with real data
      const currentData = queryClient.getQueryData<BookmarkListResponse>(
        bookmarkQueryKeys.list(workspaceSlug, filters, `${sortBy}-${sortOrder}`, page)
      )

      if (currentData) {
        // Remove temporary bookmark and add real one
        const filteredBookmarks = currentData.bookmarks.filter(b => !b.id.startsWith('temp-'))
        queryClient.setQueryData<BookmarkListResponse>(
          bookmarkQueryKeys.list(workspaceSlug, filters, `${sortBy}-${sortOrder}`, page),
          {
            ...currentData,
            bookmarks: [data.bookmark, ...filteredBookmarks],
            totalCount: data.totalCount
          }
        )
      }

      // Invalidate to ensure fresh data
      queryClient.invalidateQueries({ queryKey: bookmarkQueryKeys.lists() })

      // If auto-tags were created, invalidate tag queries so sidebar updates
      if (data.autoTagging?.applied && data.autoTagging.createdTags && data.autoTagging.createdTags.length > 0) {
        logger.info('Invalidating tag queries after auto-tag creation', {
          createdTagsCount: data.autoTagging.createdTags.length,
          createdTags: data.autoTagging.createdTags.map(tag => tag.name)
        })
        
        // Invalidate lightweight tags (used by sidebar)
        queryClient.invalidateQueries({ 
          queryKey: lightweightTagQueryKeys.workspace(workspaceSlug) 
        })
        
        // Also invalidate the general tags cache to be safe
        queryClient.invalidateQueries({ 
          queryKey: ['tags', workspaceSlug] 
        })
      }
    },

    onError: (error, variables, context) => {
      logger.error('Bookmark creation failed', {
        error: error.message,
        variables
      })

      // Revert optimistic updates
      if (context?.previousBookmarks) {
        queryClient.setQueryData<BookmarkListResponse>(
          bookmarkQueryKeys.list(workspaceSlug, filters, `${sortBy}-${sortOrder}`, page),
          bookmarksQuery.data || {
            bookmarks: context.previousBookmarks,
            totalCount: context.previousBookmarks.length,
            totalPages: 1,
            currentPage: 1,
            pageSize: limit,
            hasNextPage: false,
            hasPreviousPage: false
          }
        )
      }

      toast.error("Failed to create bookmark", {
        description: error.message,
        duration: 4000,
      })
    },

    onSettled: () => {
      // Always refetch after mutation completes
      queryClient.invalidateQueries({ queryKey: bookmarkQueryKeys.lists() })
    },
  })

  // Enhanced loading states
  const isInitialLoading = bookmarksQuery.isLoading && !bookmarksQuery.data
  const isBackgroundRefreshing = bookmarksQuery.isFetching && !!bookmarksQuery.data
  const hasStaleData = bookmarksQuery.isStale

  return {
    // Data
    bookmarks: bookmarksQuery.data?.bookmarks || [],
    totalCount: bookmarksQuery.data?.totalCount || 0,
    pagination: {
      totalPages: bookmarksQuery.data?.totalPages || 1,
      currentPage: bookmarksQuery.data?.currentPage || 1,
      pageSize: bookmarksQuery.data?.pageSize || limit,
      hasNextPage: bookmarksQuery.data?.hasNextPage || false,
      hasPreviousPage: bookmarksQuery.data?.hasPreviousPage || false,
    },

    // Loading states
    isLoading: bookmarksQuery.isLoading,
    isInitialLoading,
    isBackgroundRefreshing,
    hasStaleData,

    // Error handling
    error: bookmarksQuery.error,
    isError: bookmarksQuery.isError,

    // Actions
    createBookmark: createBookmarkMutation.mutate,
    createBookmarkAsync: createBookmarkMutation.mutateAsync,
    isCreating: createBookmarkMutation.isPending,

    // Utilities
    refetch: bookmarksQuery.refetch,

    // Performance debugging info
    lastUpdated: bookmarksQuery.dataUpdatedAt,
    fetchStatus: bookmarksQuery.fetchStatus,
  }
}

// =====================================
// Convenience Hooks
// =====================================

/**
 * Hook for creating bookmarks with auto-domain extraction
 */
export function useCreateBookmark(workspaceSlug: string) {
  const { createBookmark, createBookmarkAsync, isCreating } = useBookmarks({ workspaceSlug })

  return {
    createBookmark,
    createBookmarkAsync,
    isCreating
  }
}

/**
 * Hook for bookmark statistics
 */
export function useBookmarkStats(workspaceSlug: string) {
  const { bookmarks, isLoading } = useBookmarks({ workspaceSlug })

  const stats = useMemo(() => {
    if (!bookmarks.length) {
      return {
        total: 0,
        archived: 0,
        local: 0,
        reachable: 0,
        unreachable: 0,
        unknown: 0,
        domains: 0,
        tagged: 0,
        untagged: 0,
      }
    }

    const archived = bookmarks.filter(b => b.archivedAt).length
    const local = bookmarks.filter(b => b.isLocal).length
    const reachable = bookmarks.filter(b => b.reachable === true).length
    const unreachable = bookmarks.filter(b => b.reachable === false).length
    const unknown = bookmarks.filter(b => b.reachable === null).length
    const domains = new Set(bookmarks.map(b => b.domain)).size
    const tagged = bookmarks.filter(b => b.tags.length > 0).length

    return {
      total: bookmarks.length,
      archived,
      local,
      reachable,
      unreachable,
      unknown,
      domains,
      tagged,
      untagged: bookmarks.length - tagged,
    }
  }, [bookmarks])

  return {
    stats,
    isLoading
  }
}

/**
 * Hook for archived bookmarks
 */
export function useArchivedBookmarks(workspaceSlug: string) {
  return useBookmarks({
    workspaceSlug,
    filters: { isArchived: true }
  })
}

/**
 * Hook for all bookmarks (active + archived)
 */
export function useAllBookmarks(workspaceSlug: string) {
  return useBookmarks({ workspaceSlug })
}
