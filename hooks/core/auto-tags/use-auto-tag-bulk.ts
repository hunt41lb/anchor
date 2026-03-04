// @/hooks/core/auto-tags/use-auto-tag-bulk.ts

"use client"

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { logger } from '@/utils/logging/logger'
import { autoTagQueryKeys } from './use-auto-tag-settings'

// =====================================
// Types
// =====================================

export type BulkAutoTagOperation = 'retag_all' | 'remove_all'

export interface BulkAutoTagRequest {
  operation: BulkAutoTagOperation
}

export interface RetagAllResult {
  processed: number
  tagged: number
  errors: number
  message: string
}

export interface RemoveAllResult {
  deletedTags: number
  message: string
}

export interface BulkAutoTagResponse {
  operation: BulkAutoTagOperation
  success: boolean
  result: RetagAllResult | RemoveAllResult
}

// =====================================
// API Functions
// =====================================

async function executeBulkAutoTagOperation(
  workspaceSlug: string,
  operation: BulkAutoTagOperation
): Promise<BulkAutoTagResponse> {
  const response = await fetch(`/api/core/workspaces/${workspaceSlug}/auto-tag-settings/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ operation }),
  })
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || `Failed to execute ${operation} operation`)
  }
  
  return response.json()
}

// =====================================
// Mutation Hooks
// =====================================

/**
 * Retag all bookmarks in the workspace using current auto-tag settings
 */
export function useRetagAllBookmarks(workspaceSlug: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: () => executeBulkAutoTagOperation(workspaceSlug, 'retag_all'),
    onSuccess: (response) => {
      const result = response.result as RetagAllResult
      
      // Invalidate all related queries
      queryClient.invalidateQueries({
        queryKey: ['bookmarks']
      })
      queryClient.invalidateQueries({
        queryKey: ['tags']
      })
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settingsWithStats(workspaceSlug)
      })
      
      // Show detailed success message
      const message = `Successfully processed ${result.processed} bookmarks and tagged ${result.tagged} of them`
      if (result.errors > 0) {
        toast.warning(`${message}, but ${result.errors} bookmarks had errors`)
      } else {
        toast.success(message)
      }
      
      logger.info('Bulk retag operation completed', {
        workspaceSlug,
        processed: result.processed,
        tagged: result.tagged,
        errors: result.errors
      })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to retag bookmarks')
      logger.error('Bulk retag operation failed', {
        error: error.message,
        workspaceSlug
      })
    },
  })
}

/**
 * Remove all auto-created tags from the workspace
 */
export function useRemoveAllAutoTags(workspaceSlug: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: () => executeBulkAutoTagOperation(workspaceSlug, 'remove_all'),
    onSuccess: (response) => {
      const result = response.result as RemoveAllResult
      
      // Invalidate all related queries
      queryClient.invalidateQueries({
        queryKey: ['bookmarks']
      })
      queryClient.invalidateQueries({
        queryKey: ['tags']
      })
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settingsWithStats(workspaceSlug)
      })
      
      const message = `Successfully removed ${result.deletedTags} auto-created tags`
      toast.success(message)
      
      logger.info('Bulk remove auto-tags operation completed', {
        workspaceSlug,
        deletedTags: result.deletedTags
      })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to remove auto-tags')
      logger.error('Bulk remove auto-tags operation failed', {
        error: error.message,
        workspaceSlug
      })
    },
  })
}

/**
 * Generic bulk operation hook (for advanced use cases)
 */
export function useBulkAutoTagOperation(workspaceSlug: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (operation: BulkAutoTagOperation) => 
      executeBulkAutoTagOperation(workspaceSlug, operation),
    onSuccess: (response) => {
      // Invalidate all related queries
      queryClient.invalidateQueries({
        queryKey: ['bookmarks']
      })
      queryClient.invalidateQueries({
        queryKey: ['tags']
      })
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settingsWithStats(workspaceSlug)
      })
      
      // Let the specific hooks handle their own success messages
      logger.info('Bulk auto-tag operation completed', {
        operation: response.operation,
        workspaceSlug
      })
    },
    onError: (error: Error, operation) => {
      logger.error('Bulk auto-tag operation failed', {
        operation,
        error: error.message,
        workspaceSlug
      })
    },
  })
}