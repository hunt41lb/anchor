// @/hooks/core/bookmarks/use-bookmark-operations.ts

"use client"

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { logger } from '@/utils/logging/logger'
import { bookmarkQueryKeys } from './'

// =====================================
// Types
// =====================================

export interface BulkOperationParams {
  workspaceSlug: string
  operation: 'archive' | 'delete' | 'add_tags' | 'remove_tags' | 'replace_tags'
  bookmarkIds: string[]
  tagIds?: string[]
}

export interface TagOperationParams {
  workspaceSlug: string
  bookmarkId: string
  operation: 'add' | 'remove' | 'replace'
  tagIds: string[]
}

export interface BulkOperationResponse {
  result: {
    success: boolean
    processedCount: number
    failedCount?: number
    errors?: string[]
  }
  stats: {
    total: number
    archived: number
    domains: number
    tags: number
  }
  operation: string
  processedCount: number
}

interface TagOperationResponse {
  success: boolean
  bookmark: {
    id: string
    title: string
    tags: Array<{
      tag: {
        id: string
        name: string
        slug: string
        color: string
      }
    }>
  }
  operation: 'add' | 'remove' | 'replace'
  tagCount: number
}

// =====================================
// Main Hook
// =====================================

export function useBookmarkBulkOperations() {
  const queryClient = useQueryClient()

  const bulkOperationMutation = useMutation<BulkOperationResponse, Error, BulkOperationParams>({
    mutationFn: async (params: BulkOperationParams): Promise<BulkOperationResponse> => {
      const { workspaceSlug, operation, bookmarkIds, tagIds } = params

      // Validate required fields
      if (!bookmarkIds.length) {
        throw new Error('At least one bookmark must be selected')
      }

      if (['add_tags', 'remove_tags', 'replace_tags'].includes(operation) && (!tagIds || !tagIds.length)) {
        throw new Error('Tag IDs are required for tag operations')
      }

      logger.info('Performing bulk bookmark operation', {
        workspaceSlug,
        operation,
        bookmarkCount: bookmarkIds.length,
        tagCount: tagIds?.length || 0
      })

      const response = await fetch(`/api/core/workspaces/${workspaceSlug}/bookmarks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation,
          bookmarkIds,
          tagIds
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || `Failed to perform ${operation} operation`
        logger.error('Bulk bookmark operation failed', {
          workspaceSlug,
          operation,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()

      logger.success('Bulk bookmark operation completed', {
        workspaceSlug,
        operation,
        processedCount: result.processedCount,
        hadErrors: !!result.result?.failedCount
      })

      return result
    },

    onSuccess: (data, variables) => {
      const { operation } = variables
      const { processedCount } = data

      // Create success message based on operation
      let message = ''
      let description = ''

      switch (operation) {
        case 'archive':
          message = `${processedCount} bookmark(s) archived`
          description = 'Bookmarks have been moved to archive'
          break
        case 'delete':
          message = `${processedCount} bookmark(s) deleted`
          description = 'Bookmarks have been permanently deleted'
          break
        case 'add_tags':
          message = `Tags added to ${processedCount} bookmark(s)`
          description = 'Selected tags have been added to bookmarks'
          break
        case 'remove_tags':
          message = `Tags removed from ${processedCount} bookmark(s)`
          description = 'Selected tags have been removed from bookmarks'
          break
        case 'replace_tags':
          message = `Tags replaced on ${processedCount} bookmark(s)`
          description = 'Bookmark tags have been replaced with selected tags'
          break
      }

      toast.success(message, {
        description,
        duration: 4000,
      })

      // Invalidate all bookmark queries to refresh data
      queryClient.invalidateQueries({ queryKey: bookmarkQueryKeys.all })
    },

    onError: (error, variables) => {
      const { operation } = variables

      logger.error('Bulk bookmark operation failed', {
        error: error.message,
        operation
      })

      toast.error(`Failed to ${operation} bookmarks`, {
        description: error.message,
        duration: 4000,
      })
    }
  })

  return {
    // Actions
    performBulkOperation: bulkOperationMutation.mutate,
    performBulkOperationAsync: bulkOperationMutation.mutateAsync,

    // Loading state
    isPerforming: bulkOperationMutation.isPending,

    // Error handling
    error: bulkOperationMutation.error,
    isError: bulkOperationMutation.isError,
  }
}

// =====================================
// Tag Operations Hook
// =====================================

export function useBookmarkTagOperations() {
  const queryClient = useQueryClient()

  const tagOperationMutation = useMutation<TagOperationResponse, Error, TagOperationParams>({
    mutationFn: async (params: TagOperationParams): Promise<TagOperationResponse> => {
      const { workspaceSlug, bookmarkId, operation, tagIds } = params

      if (!tagIds.length) {
        throw new Error('At least one tag must be selected')
      }

      logger.info('Performing bookmark tag operation', {
        workspaceSlug,
        bookmarkId,
        operation,
        tagCount: tagIds.length
      })

      // Build request body based on operation
      const body: Record<string, string[]> = {}
      switch (operation) {
        case 'add':
          body.addTags = tagIds
          break
        case 'remove':
          body.removeTags = tagIds
          break
        case 'replace':
          body.replaceTags = tagIds
          break
      }

      const response = await fetch(`/api/core/workspaces/${workspaceSlug}/bookmarks/${bookmarkId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || `Failed to ${operation} tags`
        logger.error('Bookmark tag operation failed', {
          workspaceSlug,
          bookmarkId,
          operation,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()

      // Transform response to match our interface
      return {
        success: true,
        bookmark: result.bookmark,
        operation,
        tagCount: result.bookmark.tags.length
      }
    },

    onSuccess: (data, variables) => {
      const { operation, tagIds } = variables
      const { bookmark } = data

      let message = ''
      switch (operation) {
        case 'add':
          message = `${tagIds.length} tag(s) added to ${bookmark.title}`
          break
        case 'remove':
          message = `${tagIds.length} tag(s) removed from ${bookmark.title}`
          break
        case 'replace':
          message = `Tags replaced on ${bookmark.title}`
          break
      }

      toast.success(message, {
        duration: 3000,
      })

      // Update individual bookmark cache
      queryClient.setQueryData(
        bookmarkQueryKeys.detail(variables.workspaceSlug, variables.bookmarkId),
        data.bookmark
      )

      // Invalidate lists to update any affected views
      queryClient.invalidateQueries({ queryKey: bookmarkQueryKeys.lists() })
    },

    onError: (error, variables) => {
      logger.error('Bookmark tag operation failed', {
        error: error.message,
        operation: variables.operation,
        bookmarkId: variables.bookmarkId
      })

      toast.error(`Failed to ${variables.operation} tags`, {
        description: error.message,
        duration: 4000,
      })
    }
  })

  return {
    // Actions
    performTagOperation: tagOperationMutation.mutate,
    performTagOperationAsync: tagOperationMutation.mutateAsync,

    // Loading state
    isPerforming: tagOperationMutation.isPending,

    // Error handling
    error: tagOperationMutation.error,
    isError: tagOperationMutation.isError,
  }
}
