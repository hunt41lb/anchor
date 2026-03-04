// @/hooks/core/tags/use-tag-usage.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { logger } from '@/utils/logging/logger'
import {
  CreateTagUsageSchema,
  BulkTagAssignmentSchema,
  type CreateTagUsage,
  type BulkTagAssignment,
  TAG_VALUES
} from '@/schemas/tag'
import { tagQueryKeys } from './'

// =====================================
// Types (using shared types from helpers)
// =====================================

// Entity type validation using shared schema
export type EntityType = typeof TAG_VALUES.entityTypes[number]

export interface TagUsage {
  id: string
  tagId: string
  entityType: EntityType
  entityId: string
  createdAt: string
  updatedAt: string
  tag?: {
    id: string
    slug: string
    name: string
    color: string
  }
}

export interface TagUsageStats {
  tagId: string
  tagName: string
  tagColor: string
  totalUsages: number
  usagesByType: Record<EntityType, number>
  recentUsages: TagUsage[]
}

export interface EntityTagsResponse {
  entityId: string
  entityType: EntityType
  tags: Array<{
    id: string
    slug: string
    name: string
    color: string
    createdAt: string
  }>
}

export interface CreateTagUsageResponse {
  usage: TagUsage
  message: string
}

export interface BulkTagAssignmentResponse {
  message: string
  assignedCount: number
  assignments: Array<{
    tagId: string
    entityId: string
    entityType: EntityType
  }>
}

// Request types with proper entity type validation
export interface CreateTagUsageRequest {
  workspaceSlug: string
  usage: CreateTagUsage
}

export interface RemoveTagUsageRequest {
  workspaceSlug: string
  tagId: string
  entityId: string
  entityType: EntityType
}

export interface BulkTagAssignmentRequest {
  workspaceSlug: string
  assignment: BulkTagAssignment
}

// =====================================
// Query Key Extensions
// =====================================

export const tagUsageQueryKeys = {
  ...tagQueryKeys,
  entityTags: (workspaceSlug: string, entityType: EntityType, entityId: string) =>
    ['tags', workspaceSlug, 'entity', entityType, entityId] as const,
  tagStats: (workspaceSlug: string, tagSlug: string) =>
    ['tags', workspaceSlug, tagSlug, 'stats'] as const,
  usageAnalytics: (workspaceSlug: string) =>
    ['tags', workspaceSlug, 'analytics'] as const,
}

// =====================================
// Helper Functions
// =====================================

function handleApiResponse<T>(result: unknown): T {
  const typedResult = result as { success?: boolean; data?: T; error?: string }
  if (typedResult.success && typedResult.data) {
    return typedResult.data
  }
  throw new Error(typedResult.error || 'API request failed')
}

// =====================================
// Tag Usage Hooks
// =====================================

/**
 * Hook to get tags assigned to a specific entity
 *
 * NOTE: This hook requires the following API endpoint to be implemented:
 * GET /api/core/workspaces/[workspaceSlug]/tag-usage/entity/[entityType]/[entityId]
 */
export function useEntityTags(
  workspaceSlug: string,
  entityType: EntityType,
  entityId: string
) {
  const queryClient = useQueryClient()

  const entityTagsQuery = useQuery<EntityTagsResponse>({
    queryKey: tagUsageQueryKeys.entityTags(workspaceSlug, entityType, entityId),
    queryFn: async (): Promise<EntityTagsResponse> => {
      if (!workspaceSlug || !entityType || !entityId) {
        throw new Error('Workspace slug, entity type, and entity ID are required')
      }

      logger.info('Fetching entity tags', { workspaceSlug, entityType, entityId })

      // TODO: This API endpoint needs to be implemented
      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tag-usage/entity/${encodeURIComponent(entityType)}/${encodeURIComponent(entityId)}`
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || `Failed to fetch entity tags: ${response.status}`
        logger.error('Fetch entity tags failed', {
          workspaceSlug,
          entityType,
          entityId,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse<EntityTagsResponse>(result)

      logger.success('Entity tags fetched successfully', {
        workspaceSlug,
        entityType,
        entityId,
        tagCount: data.tags.length
      })

      return data
    },
    enabled: !!(workspaceSlug && entityType && entityId),
    staleTime: 1 * 60 * 1000, // 1 minute
    retry: 2,
  })

  // Mutation to assign tag to entity
  const assignTagMutation = useMutation<CreateTagUsageResponse, Error, CreateTagUsageRequest>({
    mutationFn: async ({ workspaceSlug, usage }: CreateTagUsageRequest): Promise<CreateTagUsageResponse> => {
      // Validate input using shared schema
      const validation = CreateTagUsageSchema.safeParse(usage)
      if (!validation.success) {
        const errorMessage = `Invalid tag usage data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Assign tag validation failed', {
          workspaceSlug,
          usage,
          errors: validation.error.issues
        })
        throw new Error(errorMessage)
      }

      logger.info('Assigning tag to entity', { workspaceSlug, usage: validation.data })

      // TODO: This API endpoint needs to be implemented
      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tag-usage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(validation.data),
        }
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to assign tag'
        logger.error('Assign tag failed', {
          workspaceSlug,
          usage: validation.data,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse<CreateTagUsageResponse>(result)

      logger.success('Tag assigned successfully', {
        workspaceSlug,
        tagId: validation.data.tagId,
        entityType: validation.data.entityType,
        entityId: validation.data.entityId
      })

      return data
    },

    onSuccess: (data, variables) => {
      toast.success("Tag assigned!", {
        description: `Tag has been added to the ${variables.usage.entityType}`,
        duration: 3000,
      })

      // Update entity tags cache
      queryClient.setQueryData<EntityTagsResponse>(
        tagUsageQueryKeys.entityTags(variables.workspaceSlug, variables.usage.entityType, variables.usage.entityId),
        (oldData) => {
          if (!oldData) return oldData

          return {
            ...oldData,
            tags: [...oldData.tags, {
              id: data.usage.tag?.id || '',
              slug: data.usage.tag?.slug || '',
              name: data.usage.tag?.name || '',
              color: data.usage.tag?.color || '',
              createdAt: data.usage.createdAt
            }]
          }
        }
      )

      // Invalidate tag usage analytics
      queryClient.invalidateQueries({
        queryKey: tagUsageQueryKeys.usageAnalytics(variables.workspaceSlug)
      })
    },

    onError: (error, variables) => {
      logger.error('Assign tag failed', {
        error: error.message,
        workspaceSlug: variables.workspaceSlug,
        usage: variables.usage
      })
      toast.error("Failed to assign tag", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  // Mutation to remove tag from entity
  const removeTagMutation = useMutation<{ message: string }, Error, RemoveTagUsageRequest>({
    mutationFn: async ({ workspaceSlug, tagId, entityId, entityType }: RemoveTagUsageRequest) => {
      logger.info('Removing tag from entity', { workspaceSlug, tagId, entityType, entityId })

      // TODO: This API endpoint needs to be implemented
      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tag-usage`,
        {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tagId, entityId, entityType }),
        }
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to remove tag'
        logger.error('Remove tag failed', {
          workspaceSlug,
          tagId,
          entityType,
          entityId,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      return handleApiResponse<{ message: string }>(result)
    },

    onSuccess: (data, variables) => {
      toast.success("Tag removed!", {
        description: `Tag has been removed from the ${variables.entityType}`,
        duration: 3000,
      })

      // Update entity tags cache
      queryClient.setQueryData<EntityTagsResponse>(
        tagUsageQueryKeys.entityTags(variables.workspaceSlug, variables.entityType, variables.entityId),
        (oldData) => {
          if (!oldData) return oldData

          return {
            ...oldData,
            tags: oldData.tags.filter(tag => tag.id !== variables.tagId)
          }
        }
      )

      // Invalidate tag usage analytics
      queryClient.invalidateQueries({
        queryKey: tagUsageQueryKeys.usageAnalytics(variables.workspaceSlug)
      })
    },

    onError: (error, variables) => {
      logger.error('Remove tag failed', {
        error: error.message,
        workspaceSlug: variables.workspaceSlug,
        tagId: variables.tagId,
        entityType: variables.entityType,
        entityId: variables.entityId
      })
      toast.error("Failed to remove tag", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  return {
    // Data
    tags: entityTagsQuery.data?.tags || [],
    entityId: entityTagsQuery.data?.entityId,
    entityType: entityTagsQuery.data?.entityType,

    // Loading states
    isLoading: entityTagsQuery.isLoading,
    isError: entityTagsQuery.isError,
    error: entityTagsQuery.error,

    // Actions
    assignTag: assignTagMutation.mutateAsync,
    removeTag: removeTagMutation.mutateAsync,

    // Mutation states
    isAssigning: assignTagMutation.isPending,
    isRemoving: removeTagMutation.isPending,

    // Mutation objects for advanced usage
    assignTagMutation,
    removeTagMutation,

    // Refetch function
    refetch: entityTagsQuery.refetch,
  }
}

/**
 * Hook for bulk tag operations
 *
 * NOTE: This hook requires the following API endpoint to be implemented:
 * POST /api/core/workspaces/[workspaceSlug]/tag-usage/bulk
 */
export function useBulkTagOperations(workspaceSlug: string) {
  const queryClient = useQueryClient()

  // Mutation for bulk tag assignment
  const bulkAssignMutation = useMutation<BulkTagAssignmentResponse, Error, BulkTagAssignmentRequest>({
    mutationFn: async ({ workspaceSlug: requestWorkspaceSlug, assignment }: BulkTagAssignmentRequest): Promise<BulkTagAssignmentResponse> => {
      // Validate input using shared schema
      const validation = BulkTagAssignmentSchema.safeParse(assignment)
      if (!validation.success) {
        const errorMessage = `Invalid bulk assignment data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Bulk assign validation failed', {
          workspaceSlug: requestWorkspaceSlug,
          assignment,
          errors: validation.error.issues
        })
        throw new Error(errorMessage)
      }

      logger.info('Bulk assigning tags', {
        workspaceSlug: requestWorkspaceSlug,
        tagCount: validation.data.tagIds.length,
        entityCount: validation.data.entityIds.length
      })

      // TODO: This API endpoint needs to be implemented
      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(requestWorkspaceSlug)}/tag-usage/bulk`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(validation.data),
        }
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to bulk assign tags'
        logger.error('Bulk assign failed', {
          workspaceSlug: requestWorkspaceSlug,
          assignment: validation.data,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse<BulkTagAssignmentResponse>(result)

      logger.success('Bulk tag assignment completed', {
        workspaceSlug: requestWorkspaceSlug,
        assignedCount: data.assignedCount
      })

      return data
    },

    onSuccess: (data, variables) => {
      toast.success("Tags assigned!", {
        description: `${data.assignedCount} tags assigned to ${variables.assignment.entityIds.length} items`,
        duration: 4000,
      })

      // Invalidate all entity tag queries for affected entities
      variables.assignment.entityIds.forEach(entityId => {
        queryClient.invalidateQueries({
          queryKey: tagUsageQueryKeys.entityTags(variables.workspaceSlug, variables.assignment.entityType, entityId)
        })
      })

      // Invalidate usage analytics
      queryClient.invalidateQueries({
        queryKey: tagUsageQueryKeys.usageAnalytics(variables.workspaceSlug)
      })
    },

    onError: (error, variables) => {
      logger.error('Bulk assign failed', {
        error: error.message,
        workspaceSlug: variables.workspaceSlug,
        assignment: variables.assignment
      })
      toast.error("Failed to assign tags", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  return {
    // Actions
    bulkAssign: bulkAssignMutation.mutateAsync,

    // Mutation states
    isBulkAssigning: bulkAssignMutation.isPending,

    // Mutation objects for advanced usage
    bulkAssignMutation,

    // Workspace context
    workspaceSlug,
  }
}

/**
 * Hook to get tag usage statistics
 *
 * NOTE: This hook requires the following API endpoint to be implemented:
 * GET /api/core/workspaces/[workspaceSlug]/tags/[tagSlug]/usage
 */
export function useTagStats(workspaceSlug: string, tagSlug: string) {
  return useQuery<TagUsageStats>({
    queryKey: tagUsageQueryKeys.tagStats(workspaceSlug, tagSlug),
    queryFn: async (): Promise<TagUsageStats> => {
      if (!workspaceSlug || !tagSlug) {
        throw new Error('Workspace slug and tag slug are required')
      }

      logger.info('Fetching tag usage stats', { workspaceSlug, tagSlug })

      // TODO: This API endpoint needs to be implemented
      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tags/${encodeURIComponent(tagSlug)}/usage`
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || `Failed to fetch tag stats: ${response.status}`
        logger.error('Fetch tag stats failed', {
          workspaceSlug,
          tagSlug,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      return handleApiResponse<TagUsageStats>(result)
    },
    enabled: !!(workspaceSlug && tagSlug),
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 2,
  })
}

// =====================================
// Utility Functions for Future Use
// =====================================

/**
 * Helper function to validate entity type at runtime
 */
export function isValidEntityType(entityType: string): entityType is EntityType {
  return TAG_VALUES.entityTypes.includes(entityType as EntityType)
}

/**
 * Helper function to get all valid entity types
 */
export function getValidEntityTypes(): readonly EntityType[] {
  return TAG_VALUES.entityTypes
}

// =====================================
// Missing API Endpoints Documentation
// =====================================

/*
  TODO: The following API endpoints need to be implemented for full functionality:

  1. GET /api/core/workspaces/[workspaceSlug]/tag-usage/entity/[entityType]/[entityId]
     - Get all tags assigned to a specific entity
     - Returns: EntityTagsResponse

  2. POST /api/core/workspaces/[workspaceSlug]/tag-usage
     - Assign a tag to an entity
     - Body: CreateTagUsage
     - Returns: CreateTagUsageResponse

  3. DELETE /api/core/workspaces/[workspaceSlug]/tag-usage
     - Remove a tag from an entity
     - Body: { tagId, entityId, entityType }
     - Returns: { message: string }

  4. POST /api/core/workspaces/[workspaceSlug]/tag-usage/bulk
     - Bulk assign tags to multiple entities
     - Body: BulkTagAssignment
     - Returns: BulkTagAssignmentResponse

  5. GET /api/core/workspaces/[workspaceSlug]/tags/[tagSlug]/usage
     - Get usage statistics for a specific tag
     - Returns: TagUsageStats

  These endpoints would need corresponding helper functions in @/utils/api/tags/
*/
