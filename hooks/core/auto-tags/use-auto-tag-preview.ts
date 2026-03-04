// @/hooks/core/auto-tags/use-auto-tag-preview.ts

"use client"

import { useQuery } from '@tanstack/react-query'
import type { AutoTagPreview } from '@/utils/api/auto-tags/types'

// =====================================
// Types
// =====================================

export interface UseAutoTagPreviewOptions {
  enabled?: boolean
  staleTime?: number
}

export interface AutoTagPreviewResponse {
  preview: AutoTagPreview
}

// =====================================
// Query Keys
// =====================================

export const autoTagPreviewQueryKeys = {
  all: ['auto-tag-preview'] as const,
  preview: (workspaceSlug: string, url: string) =>
    [...autoTagPreviewQueryKeys.all, workspaceSlug, url] as const,
}

// =====================================
// API Functions
// =====================================

async function fetchAutoTagPreview(
  workspaceSlug: string,
  url: string
): Promise<AutoTagPreviewResponse> {
  const response = await fetch(`/api/core/workspaces/${workspaceSlug}/auto-tag-settings/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to fetch auto-tag preview')
  }

  return response.json()
}

// =====================================
// Query Hooks
// =====================================

/**
 * Get a preview of what auto-tags would be generated for a URL
 */
export function useAutoTagPreview(
  workspaceSlug: string,
  url: string,
  options: UseAutoTagPreviewOptions = {}
) {
  const { enabled = true, staleTime = 30 * 1000 } = options // 30 seconds default

  const isValidUrl = Boolean(url && url.trim().length > 0)

  return useQuery({
    queryKey: autoTagPreviewQueryKeys.preview(workspaceSlug, url),
    queryFn: () => fetchAutoTagPreview(workspaceSlug, url),
    enabled: enabled && !!workspaceSlug && isValidUrl,
    staleTime,
    retry: (failureCount, error) => {
      // Don't retry on validation errors
      if (error.message.includes('Invalid URL') || error.message.includes('400')) {
        return false
      }
      return failureCount < 2
    },
  })
}

/**
 * Get a preview with debounced URL input (useful for form inputs)
 * Note: Actual debouncing should be implemented at the component level using useDebouncedValue
 */
export function useDebouncedAutoTagPreview(
  workspaceSlug: string,
  url: string,
  options: UseAutoTagPreviewOptions = {}
) {
  const { enabled = true, staleTime = 30 * 1000 } = options

  const isValidUrl = Boolean(url && url.trim().length > 0)

  return useQuery({
    queryKey: autoTagPreviewQueryKeys.preview(workspaceSlug, url),
    queryFn: () => fetchAutoTagPreview(workspaceSlug, url),
    enabled: enabled && !!workspaceSlug && isValidUrl,
    staleTime,
    // Add debouncing by only refetching after a delay
    refetchInterval: false,
    refetchOnWindowFocus: false,
    retry: (failureCount, error) => {
      if (error.message.includes('Invalid URL') || error.message.includes('400')) {
        return false
      }
      return failureCount < 2
    },
    // Use a longer stale time for debounced queries
    gcTime: 60 * 1000, // 1 minute
  })
}

/**
 * Helper hook to check if auto-tagging is enabled for the current workspace
 */
export function useAutoTaggingEnabled(workspaceSlug: string) {
  return useQuery({
    queryKey: ['auto-tagging-enabled', workspaceSlug],
    queryFn: async () => {
      const response = await fetch(`/api/core/workspaces/${workspaceSlug}/auto-tag-settings`)
      if (!response.ok) {
        // If settings don't exist, auto-tagging is considered enabled by default
        if (response.status === 404) {
          return { enabled: true, isDefault: true }
        }
        throw new Error('Failed to check auto-tagging status')
      }
      const data = await response.json()
      return {
        enabled: data.settings?.enabled ?? true,
        isDefault: data.isDefault
      }
    },
    enabled: !!workspaceSlug,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: false, // Don't retry on 404s
  })
}
