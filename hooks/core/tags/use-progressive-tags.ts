// @/hooks/core/tags/use-progressive-tags.ts

"use client"

import { useState, useEffect } from 'react'
import { logger } from '@/utils/logging/logger'
import { useTags, useLightweightTags } from './'
import {
  type LightweightTag,
  type TransformedTag,
  type TagsQuery
} from '@/utils/api/tags/client-types'

// =====================================
// Types
// =====================================

export interface ProgressiveTagsOptions extends Partial<TagsQuery> {
  // Auto-enhance after initial lightweight load
  autoEnhance?: boolean
  // Delay before enhancing (ms)
  enhanceDelay?: number
  // Skip lightweight and go straight to full
  skipLightweight?: boolean
}

export interface ProgressiveTagsState {
  // Current tags (either lightweight or full)
  tags: (LightweightTag | TransformedTag)[]
  // Loading states
  isLoadingLightweight: boolean
  isLoadingFull: boolean
  isEnhancing: boolean
  // Current mode
  mode: 'lightweight' | 'full' | 'loading'
  // Enhancement control
  enhance: () => void
  canEnhance: boolean
  // Raw data access
  lightweightData: LightweightTag[]
  fullData: TransformedTag[]
  // Errors
  error: Error | null
  // Pagination & meta
  hasMore: boolean
  hasMoreTags: boolean
  totalCount: number
}

// =====================================
// Progressive Tags Hook
// =====================================

/**
 * Hook that implements progressive enhancement for tags
 * 1. Loads lightweight data first (fast)
 * 2. Optionally enhances with full data (complete)
 */
export function useProgressiveTags(
  workspaceSlug: string,
  options: ProgressiveTagsOptions = {}
): ProgressiveTagsState {
  const {
    autoEnhance = true,
    enhanceDelay = 500,
    skipLightweight = false,
    ...queryOptions
  } = options

  const [hasEnhanced, setHasEnhanced] = useState(false)
  const [mode, setMode] = useState<'lightweight' | 'full' | 'loading'>('loading')

  // Lightweight query (fast initial load)
  // Extract includeUsage from queryOptions since lightweight doesn't support it
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { includeUsage, ...lightweightOptions } = queryOptions
  const lightweightQuery = useLightweightTags(workspaceSlug, lightweightOptions)

  // Full query (enhanced data) - only run when needed
  const fullQuery = useTags(workspaceSlug, {
    ...queryOptions,
    lightweight: false, // Explicitly request full data
  })

  const shouldUseFull = skipLightweight || hasEnhanced

  // Auto-enhancement logic
  useEffect(() => {
    if (!autoEnhance || hasEnhanced || skipLightweight) return
    if (!lightweightQuery.tags.length || lightweightQuery.isLoading) return

    const timer = setTimeout(() => {
      logger.info('Auto-enhancing tags with full data', {
        workspaceSlug,
        lightweightCount: lightweightQuery.tags.length,
        delay: enhanceDelay
      })
      setHasEnhanced(true)
    }, enhanceDelay)

    return () => clearTimeout(timer)
  }, [
    autoEnhance,
    hasEnhanced,
    skipLightweight,
    lightweightQuery.tags.length,
    lightweightQuery.isLoading,
    enhanceDelay,
    workspaceSlug
  ])

  // Update mode based on current state
  useEffect(() => {
    if (skipLightweight) {
      setMode(fullQuery.isLoading ? 'loading' : 'full')
    } else if (!hasEnhanced) {
      setMode(lightweightQuery.isLoading ? 'loading' : 'lightweight')
    } else {
      setMode(fullQuery.isLoading ? 'lightweight' : 'full')
    }
  }, [
    skipLightweight,
    hasEnhanced,
    lightweightQuery.isLoading,
    fullQuery.isLoading
  ])

  // Manual enhancement function
  const enhance = () => {
    if (hasEnhanced) return

    logger.info('Manually enhancing tags', {
      workspaceSlug,
      currentMode: mode
    })

    setHasEnhanced(true)
  }

  // Determine current data and states
  const currentTags = shouldUseFull && fullQuery.tags.length > 0
    ? fullQuery.tags
    : lightweightQuery.tags

  const isLoadingLightweight = lightweightQuery.isLoading
  const isLoadingFull = hasEnhanced && fullQuery.isLoading
  const isEnhancing = hasEnhanced && fullQuery.isLoading && lightweightQuery.tags.length > 0

  const canEnhance = !hasEnhanced && !skipLightweight && lightweightQuery.tags.length > 0

  const error = lightweightQuery.error || fullQuery.error

  // Pagination info - prefer full data if available
  const pagination = shouldUseFull && fullQuery.pagination
    ? fullQuery.pagination
    : lightweightQuery.pagination

  return {
    // Current tags
    tags: currentTags,

    // Loading states
    isLoadingLightweight,
    isLoadingFull,
    isEnhancing,

    // Current mode
    mode,

    // Enhancement control
    enhance,
    canEnhance,

    // Raw data access
    lightweightData: lightweightQuery.tags,
    fullData: fullQuery.tags as TransformedTag[], // useTags always returns TransformedTag[]

    // Error state
    error,

    // Pagination & meta
    hasMore: pagination?.hasMore || false,
    hasMoreTags: pagination && 'hasMoreTags' in pagination ? (pagination as unknown as { hasMoreTags: boolean }).hasMoreTags : false,
    totalCount: pagination?.total || 0,
  }
}

// =====================================
// Specialized Progressive Hooks
// =====================================

/**
 * Hook optimized for sidebar display with progressive enhancement
 * - Loads 15 lightweight tags immediately
 * - Auto-enhances after 300ms for usage counts
 */
export function useProgressiveSidebarTags(workspaceSlug: string) {
  return useProgressiveTags(workspaceSlug, {
    limit: 15,
    orderBy: 'position',
    order: 'asc',
    autoEnhance: true,
    enhanceDelay: 300, // Fast enhancement for sidebar
    includeUsage: true, // Will be included in enhancement phase
  })
}

/**
 * Hook for fast tag listing with optional enhancement
 * - Good for tag selection dropdowns
 */
export function useProgressiveTagSelection(workspaceSlug: string, autoEnhance = false) {
  return useProgressiveTags(workspaceSlug, {
    limit: 100,
    orderBy: 'name',
    order: 'asc',
    autoEnhance,
    enhanceDelay: 1000, // Slower enhancement since it's not critical
    includeUsage: false, // Usage counts not needed for selection
  })
}
