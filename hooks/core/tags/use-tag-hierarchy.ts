// @/hooks/core/tags/use-tag-hierarchy.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { logger } from '@/utils/logging/logger'
import { tagQueryKeys } from './'
import { UpdateTagSchema } from '@/schemas/tag'
import {
  type TransformedTag,
  type TagListResponse,
  type TagsQuery
} from '@/utils/api/tags/client-types'

// =====================================
// Types (using shared types from helpers)
// =====================================

// Use shared tag type as base and extend for hierarchy
export interface HierarchicalTag extends Omit<TransformedTag, 'children'> {
  parentId: string | null
  children: HierarchicalTag[]
}

export interface TagTreeResponse {
  tags: HierarchicalTag[]
  meta: {
    workspaceId: string
    totalTags: number
    maxDepth: number
  }
}

export interface MoveTagRequest {
  workspaceSlug: string
  tagSlug: string
  newParentId: string | null
}

export interface MoveTagResponse {
  tag: TransformedTag
  message: string
}

// =====================================
// Helper Functions
// =====================================

function buildTagTree(flatTags: TransformedTag[]): HierarchicalTag[] {
  const tagMap = new Map<string, HierarchicalTag>()
  const rootTags: HierarchicalTag[] = []

  // First pass: create all tag objects
  flatTags.forEach(tag => {
    const hierarchicalTag: HierarchicalTag = {
      ...tag,
      parentId: tag.parent?.id || null,
      children: []
    }
    tagMap.set(tag.id, hierarchicalTag)
  })

  // Second pass: build hierarchy
  flatTags.forEach(tag => {
    const tagObj = tagMap.get(tag.id)!
    const parentId = tag.parent?.id

    if (parentId) {
      const parent = tagMap.get(parentId)
      if (parent) {
        parent.children.push(tagObj)
      } else {
        // Parent not found, treat as root
        rootTags.push(tagObj)
      }
    } else {
      rootTags.push(tagObj)
    }
  })

  // Sort children by position recursively
  const sortByPosition = (tags: HierarchicalTag[]) => {
    tags.sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))
    tags.forEach(tag => sortByPosition(tag.children))
  }

  sortByPosition(rootTags)
  return rootTags
}

function handleApiResponse<T>(result: unknown): T {
  const typedResult = result as { success?: boolean; data?: T; error?: string }
  if (typedResult.success && typedResult.data) {
    return typedResult.data
  }
  throw new Error(typedResult.error || 'API request failed')
}

// =====================================
// Main Hook
// =====================================

/**
 * Hook for managing tag hierarchy
 * Uses the existing tags list endpoint and builds hierarchy on the client side
 */
export function useTagHierarchy(workspaceSlug: string, includeUsage = false) {
  const queryClient = useQueryClient()

  // Query to fetch hierarchical tags
  const hierarchyQuery = useQuery<TagTreeResponse>({
    queryKey: tagQueryKeys.hierarchy(workspaceSlug),
    queryFn: async (): Promise<TagTreeResponse> => {
      if (!workspaceSlug) {
        throw new Error('Workspace slug is required')
      }

      logger.info('Fetching tag hierarchy', { workspaceSlug, includeUsage })

      // Use shared query parameters format
      const queryParams: Partial<TagsQuery> = {
        includeUsage,
        orderBy: 'position',
        order: 'asc',
        limit: 100 // Get all tags for hierarchy
      }

      const params = new URLSearchParams()
      if (queryParams.includeUsage !== undefined) params.set('includeUsage', queryParams.includeUsage.toString())
      if (queryParams.orderBy) params.set('orderBy', queryParams.orderBy)
      if (queryParams.order) params.set('order', queryParams.order)
      if (queryParams.limit !== undefined) params.set('limit', queryParams.limit.toString())

      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tags?${params}`
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || `Failed to fetch tag hierarchy: ${response.status}`
        logger.error('Fetch tag hierarchy failed', {
          workspaceSlug,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse<TagListResponse>(result)

      // Build hierarchical structure from flat tags
      const hierarchicalTags = buildTagTree(data.tags)

      const hierarchyData: TagTreeResponse = {
        tags: hierarchicalTags,
        meta: {
          workspaceId: data.meta.workspaceId,
          totalTags: data.tags.length,
          maxDepth: Math.max(...data.tags.map(tag => tag.depth), 0)
        }
      }

      logger.success('Tag hierarchy fetched successfully', {
        workspaceSlug,
        totalTags: hierarchyData.meta.totalTags,
        rootTags: hierarchicalTags.length,
        maxDepth: hierarchyData.meta.maxDepth
      })

      return hierarchyData
    },
    enabled: !!workspaceSlug,
    staleTime: 3 * 60 * 1000, // 3 minutes (hierarchy changes less frequently)
    retry: 2,
  })

  // Mutation to move tag to new parent (uses existing update endpoint)
  const moveTagMutation = useMutation<MoveTagResponse, Error, MoveTagRequest>({
    mutationFn: async ({ workspaceSlug, tagSlug, newParentId }: MoveTagRequest): Promise<MoveTagResponse> => {
      // Validate input using shared schema
      const validation = UpdateTagSchema.safeParse({ parentId: newParentId })
      if (!validation.success) {
        const errorMessage = `Invalid move tag data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Move tag validation failed', {
          workspaceSlug,
          tagSlug,
          newParentId,
          errors: validation.error.issues
        })
        throw new Error(errorMessage)
      }

      logger.info('Moving tag', { workspaceSlug, tagSlug, newParentId })

      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tags/${encodeURIComponent(tagSlug)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ parentId: newParentId }),
        }
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to move tag'
        logger.error('Move tag failed', {
          workspaceSlug,
          tagSlug,
          newParentId,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse<MoveTagResponse>(result)

      logger.success('Tag moved successfully', {
        workspaceSlug,
        tagSlug,
        tagId: data.tag.id,
        newDepth: data.tag.depth,
        newParentId
      })

      return data
    },

    onSuccess: (data, variables) => {
      const parentName = data.tag.parent?.name || 'top level'
      toast.success("Tag moved!", {
        description: `"${data.tag.name}" moved to ${parentName}`,
        duration: 4000,
      })

      // Invalidate hierarchy and related queries
      queryClient.invalidateQueries({
        queryKey: tagQueryKeys.workspace(variables.workspaceSlug)
      })

      // Update specific tag cache if it exists
      queryClient.invalidateQueries({
        queryKey: tagQueryKeys.detail(variables.workspaceSlug, variables.tagSlug)
      })
    },

    onError: (error, variables) => {
      logger.error('Move tag failed', {
        error: error.message,
        workspaceSlug: variables.workspaceSlug,
        tagSlug: variables.tagSlug,
        newParentId: variables.newParentId
      })
      toast.error("Failed to move tag", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  return {
    // Data
    hierarchy: hierarchyQuery.data?.tags || [],
    meta: hierarchyQuery.data?.meta,

    // Loading states
    isLoading: hierarchyQuery.isLoading,
    isError: hierarchyQuery.isError,
    error: hierarchyQuery.error,

    // Actions
    moveTag: moveTagMutation.mutateAsync,

    // Mutation states
    isMoving: moveTagMutation.isPending,

    // Mutation objects for advanced usage
    moveTagMutation,

    // Refetch function
    refetch: hierarchyQuery.refetch,
  }
}

// =====================================
// Utility Hooks
// =====================================

/**
 * Hook to get tag path (breadcrumb trail) using shared types
 */
export function useTagPath(workspaceSlug: string, tagSlug: string) {
  const { hierarchy } = useTagHierarchy(workspaceSlug)

  const findTagPath = (
    tags: HierarchicalTag[],
    targetSlug: string,
    path: HierarchicalTag[] = []
  ): HierarchicalTag[] | null => {
    for (const tag of tags) {
      const currentPath = [...path, tag]

      if (tag.slug === targetSlug) {
        return currentPath
      }

      const childPath = findTagPath(tag.children, targetSlug, currentPath)
      if (childPath) {
        return childPath
      }
    }
    return null
  }

  const tagPath = findTagPath(hierarchy, tagSlug)

  return {
    path: tagPath || [],
    isLoading: !hierarchy.length,
  }
}

/**
 * Hook to get all possible parent options for a tag
 * Respects hierarchy depth limits from shared constants
 */
export function useTagParentOptions(workspaceSlug: string, excludeTagId?: string) {
  const { hierarchy } = useTagHierarchy(workspaceSlug)

  const flattenOptions = (
    tags: HierarchicalTag[],
    depth = 0
  ): Array<{ id: string; name: string; depth: number; disabled: boolean }> => {
    const options: Array<{ id: string; name: string; depth: number; disabled: boolean }> = []

    for (const tag of tags) {
      // Exclude the tag itself and its descendants
      const isExcluded = tag.id === excludeTagId
      // Can't be parent if already at max depth (would create invalid hierarchy)
      const isAtMaxDepth = depth >= 2 // Based on TAG_VALIDATION_CONSTRAINTS.tag.maxDepth

      options.push({
        id: tag.id,
        name: tag.name,
        depth,
        disabled: isExcluded || isAtMaxDepth
      })

      if (!isExcluded) {
        options.push(...flattenOptions(tag.children, depth + 1))
      }
    }

    return options
  }

  const parentOptions = flattenOptions(hierarchy)

  return {
    options: [
      { id: 'NO_PARENT', name: 'Top Level', depth: -1, disabled: false },
      ...parentOptions
    ],
    isLoading: !hierarchy.length,
  }
}

/**
 * Hook to get tags at a specific depth level
 */
export function useTagsByDepthLevel(workspaceSlug: string, depth: number) {
  const { hierarchy } = useTagHierarchy(workspaceSlug)

  const getTagsAtDepth = (
    tags: HierarchicalTag[],
    targetDepth: number,
    currentDepth = 0
  ): HierarchicalTag[] => {
    if (currentDepth === targetDepth) {
      return tags
    }

    const result: HierarchicalTag[] = []
    for (const tag of tags) {
      result.push(...getTagsAtDepth(tag.children, targetDepth, currentDepth + 1))
    }
    return result
  }

  const tagsAtDepth = getTagsAtDepth(hierarchy, depth)

  return {
    tags: tagsAtDepth,
    count: tagsAtDepth.length,
    isLoading: !hierarchy.length,
  }
}

/**
 * Hook to get flattened list of all tags in hierarchy order
 */
export function useFlattenedTagHierarchy(workspaceSlug: string, includeUsage = false) {
  const { hierarchy, meta, isLoading, isError, error } = useTagHierarchy(workspaceSlug, includeUsage)

  const flattenHierarchy = (tags: HierarchicalTag[]): HierarchicalTag[] => {
    const result: HierarchicalTag[] = []

    for (const tag of tags) {
      result.push(tag)
      result.push(...flattenHierarchy(tag.children))
    }

    return result
  }

  const flatTags = flattenHierarchy(hierarchy)

  return {
    tags: flatTags,
    meta,
    isLoading,
    isError,
    error,
  }
}

// =====================================
// Utility Functions
// =====================================

/**
 * Check if a tag can be moved to a specific parent without violating constraints
 */
export function canMoveTagToParent(
  tag: HierarchicalTag,
  newParentId: string | null,
  hierarchy: HierarchicalTag[]
): { canMove: boolean; reason?: string } {
  // Can't move to itself
  if (tag.id === newParentId) {
    return { canMove: false, reason: 'Cannot move tag to itself' }
  }

  // If moving to root, always allowed
  if (!newParentId) {
    return { canMove: true }
  }

  // Find the new parent
  const findTag = (tags: HierarchicalTag[], id: string): HierarchicalTag | null => {
    for (const t of tags) {
      if (t.id === id) return t
      const found = findTag(t.children, id)
      if (found) return found
    }
    return null
  }

  const newParent = findTag(hierarchy, newParentId)
  if (!newParent) {
    return { canMove: false, reason: 'Parent tag not found' }
  }

  // Check if moving would exceed depth limit
  if (newParent.depth >= 2) {
    return { canMove: false, reason: 'Would exceed maximum hierarchy depth' }
  }

  // Check if new parent is a descendant of this tag (circular reference)
  const isDescendant = (parent: HierarchicalTag, targetId: string): boolean => {
    for (const child of parent.children) {
      if (child.id === targetId) return true
      if (isDescendant(child, targetId)) return true
    }
    return false
  }

  if (isDescendant(tag, newParentId)) {
    return { canMove: false, reason: 'Cannot create circular reference' }
  }

  return { canMove: true }
}
