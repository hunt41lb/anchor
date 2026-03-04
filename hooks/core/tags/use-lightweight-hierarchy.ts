// @/hooks/core/tags/use-lightweight-hierarchy.ts

"use client"

import { useMemo } from 'react'
import { useLightweightTags } from './'
import { logger } from '@/utils/logging/logger'
import { type LightweightTag } from '@/utils/api/tags/client-types'

// =====================================
// Types
// =====================================

export interface LightweightHierarchicalTag extends LightweightTag {
  children: LightweightHierarchicalTag[]
  additionalParents?: Array<{
    id: string
    name: string
  }>
}

export interface LightweightHierarchyState {
  // Hierarchical tags
  hierarchy: LightweightHierarchicalTag[]
  // Flat list for iteration
  flatTags: LightweightTag[]
  // Loading state
  isLoading: boolean
  error: Error | null
  // Stats
  totalTags: number
  topLevelTags: number
  hasMoreTags: boolean
  // Actions
  refetch: () => void
}

// =====================================
// Helper Functions
// =====================================

function buildLightweightHierarchy(tags: LightweightTag[]): LightweightHierarchicalTag[] {
  // Create a map for fast parent lookup
  const tagMap = new Map<string, LightweightHierarchicalTag>()

  // Initialize all tags with empty children arrays
  tags.forEach(tag => {
    tagMap.set(tag.id, { ...tag, children: [] })
  })

  const rootTags: LightweightHierarchicalTag[] = []
  const processedChildIds = new Set<string>()

  // Build the hierarchy
  tags.forEach(tag => {
    const hierarchicalTag = tagMap.get(tag.id)!

    // Handle primary parent
    if (tag.parent?.id) {
      // Has parent - add to parent's children
      const parent = tagMap.get(tag.parent.id)
      if (parent) {
        // Create a copy for this parent to avoid shared references
        const childForParent = { ...hierarchicalTag, children: [] }
        parent.children.push(childForParent)
        processedChildIds.add(tag.id)
        // Sort children by position
        parent.children.sort((a, b) => a.position - b.position)
      } else {
        // Parent not found in current dataset - treat as root
        rootTags.push(hierarchicalTag)
      }
    } 
    
    // Handle additional parents (multi-parent support)
    if (tag.additionalParents && tag.additionalParents.length > 0) {
      tag.additionalParents.forEach(additionalParent => {
        const parent = tagMap.get(additionalParent.id)
        if (parent) {
          // Create a copy of the tag for each additional parent
          // This allows the same tag to appear under multiple parents
          const childForParent = { ...hierarchicalTag, children: [] }
          parent.children.push(childForParent)
          processedChildIds.add(tag.id)
          // Sort children by position
          parent.children.sort((a, b) => a.position - b.position)
        }
      })
    }
    
    // If no parent at all, it's a root tag
    if (!tag.parent?.id && (!tag.additionalParents || tag.additionalParents.length === 0)) {
      rootTags.push(hierarchicalTag)
    }
  })

  // Sort root tags by position
  rootTags.sort((a, b) => a.position - b.position)

  return rootTags
}

function flattenHierarchy(hierarchy: LightweightHierarchicalTag[]): LightweightTag[] {
  const result: LightweightTag[] = []

  function traverse(tags: LightweightHierarchicalTag[]) {
    for (const tag of tags) {
      result.push(tag)
      if (tag.children.length > 0) {
        traverse(tag.children)
      }
    }
  }

  traverse(hierarchy)
  return result
}

// =====================================
// Main Hook
// =====================================

/**
 * Hook for lightweight tag hierarchy optimized for sidebar display
 * - Fast loading with minimal data
 * - Built-in hierarchy construction
 * - Perfect for navigation trees
 */
export function useLightweightHierarchy(
  workspaceSlug: string,
  includeAllDepths = true
): LightweightHierarchyState {

  const {
    tags,
    isLoading,
    error,
    hasMoreTags,
    totalCount,
    refetch
  } = useLightweightTags(workspaceSlug, {
    limit: includeAllDepths ? 50 : 15, // More for full hierarchy, less for top-level
    depth: includeAllDepths ? undefined : 0, // Only top-level if not including all depths
    orderBy: 'position',
    order: 'asc'
  })

  const hierarchy = useMemo(() => {
    if (!tags.length) return []

    logger.info('Building lightweight tag hierarchy', {
      workspaceSlug,
      tagCount: tags.length,
      includeAllDepths
    })

    const result = buildLightweightHierarchy(tags)

    logger.info('Lightweight hierarchy built', {
      workspaceSlug,
      rootTagsCount: result.length,
      totalTagsInHierarchy: tags.length
    })

    return result
  }, [tags, workspaceSlug, includeAllDepths])

  const flatTags = useMemo(() => {
    return flattenHierarchy(hierarchy)
  }, [hierarchy])

  const topLevelTags = useMemo(() => {
    return hierarchy.length
  }, [hierarchy])

  return {
    hierarchy,
    flatTags,
    isLoading,
    error,
    totalTags: totalCount,
    topLevelTags,
    hasMoreTags,
    refetch,
  }
}

// =====================================
// Specialized Hierarchy Hooks
// =====================================

/**
 * Hook for sidebar tag navigation with hierarchy support
 * - Includes all depths but limited count for performance
 * - Shows parent-child relationships properly
 */
export function useSidebarTagHierarchy(workspaceSlug: string) {
  const {
    tags,
    isLoading,
    error,
    hasMoreTags,
    totalCount,
    refetch
  } = useLightweightTags(workspaceSlug, {
    limit: 100, // Increased limit to show all tags in sidebar
    depth: undefined, // Include all depths for proper hierarchy
    orderBy: 'position',
    order: 'asc'
  })

  const hierarchy = useMemo(() => {
    if (!tags.length) return []

    logger.info('Building sidebar tag hierarchy', {
      workspaceSlug,
      tagCount: tags.length
    })

    const result = buildLightweightHierarchy(tags)

    logger.info('Sidebar hierarchy built', {
      workspaceSlug,
      rootTagsCount: result.length,
      totalTagsInHierarchy: tags.length
    })

    return result
  }, [tags, workspaceSlug])

  const flatTags = useMemo(() => {
    return flattenHierarchy(hierarchy)
  }, [hierarchy])

  const topLevelTags = useMemo(() => {
    return hierarchy.length
  }, [hierarchy])

  return {
    hierarchy,
    flatTags,
    isLoading,
    error,
    totalTags: totalCount,
    topLevelTags,
    hasMoreTags,
    refetch,
  }
}

/**
 * Hook for complete lightweight hierarchy
 * - Includes all tags up to reasonable limit
 * - Good for full tag management pages
 */
export function useFullLightweightHierarchy(workspaceSlug: string) {
  return useLightweightHierarchy(workspaceSlug, true)
}

/**
 * Hook for parent tag selection in forms
 * - Optimized for dropdowns and selectors
 * - Flattened for easy iteration
 */
export function useLightweightTagOptions(workspaceSlug: string, excludeTagId?: string) {
  const { flatTags, isLoading, error } = useLightweightHierarchy(workspaceSlug, true)

  const options = useMemo(() => {
    const filteredTags = excludeTagId
      ? flatTags.filter(tag => tag.id !== excludeTagId)
      : flatTags

    return [
      { id: 'NO_PARENT', name: 'Top Level', depth: -1, disabled: false },
      ...filteredTags.map(tag => ({
        id: tag.id,
        name: tag.name,
        depth: tag.depth,
        disabled: false
      }))
    ]
  }, [flatTags, excludeTagId])

  return {
    options,
    isLoading,
    error
  }
}
