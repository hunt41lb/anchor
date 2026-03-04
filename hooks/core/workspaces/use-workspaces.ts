// @/hooks/core/workspaces/use-workspaces.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { toast } from 'sonner'
import {
  CreateWorkspaceSchema,
  generateSlugFromName,
  type CreateWorkspace
} from '@/schemas/workspace'
import { logger } from '@/utils/logging/logger'

// =====================================
// Types
// =====================================

export interface WorkspaceListItem {
  id: string
  slug: string
  name: string
  description: string | null
  icon: string | null
  visibility: 'PUBLIC' | 'PRIVATE'
  createdBy: string
  createdAt: string
  updatedAt: string
  memberCount: number
  userRole: 'READ' | 'WRITE' | 'ADMIN'
  isCreator: boolean
  // Optional fields for archived workspaces
  archivedAt?: string | null
  deletedAt?: string | null
}

export type WorkspaceStatus = 'active' | 'archived' | 'all'

interface UseWorkspacesOptions {
  status?: WorkspaceStatus
}

interface CreateWorkspaceMutationContext {
  previousWorkspaces?: WorkspaceListItem[]
}

interface CreateWorkspaceResponse {
  message: string
  workspace: WorkspaceListItem
}

interface ApiResponse<T> {
  data?: {
    workspaces: T[]
    count: number
    status: WorkspaceStatus
  }
  // Fallback for old API format
  workspaces?: T[]
  count?: number
  status?: WorkspaceStatus
}

// =====================================
// Main Hook
// =====================================

export function useWorkspaces(options: UseWorkspacesOptions = {}) {
  const { status = 'active' } = options
  const queryClient = useQueryClient()

  // Query to fetch workspaces with status support
  const workspacesQuery = useQuery<WorkspaceListItem[]>({
    queryKey: ['workspaces', status],
    queryFn: async (): Promise<WorkspaceListItem[]> => {
      const startTime = Date.now()
      logger.info('Fetching workspaces', { status })

      const url = `/api/core/workspaces?status=${status}`
      const response = await fetch(url)

      if (!response.ok) {
        const errorMessage = `Failed to fetch workspaces: ${response.status} ${response.statusText}`
        logger.error(errorMessage, { status, responseStatus: response.status })
        throw new Error(errorMessage)
      }

      const result: ApiResponse<WorkspaceListItem> = await response.json()
      const duration = Date.now() - startTime

      // Handle both new format (with data wrapper) and old format (direct array)
      const workspaces = result.data?.workspaces || result.workspaces || result || []

      logger.success('Workspaces fetched successfully', {
        status,
        workspaceCount: Array.isArray(workspaces) ? workspaces.length : 0,
        fetchDuration: `${duration}ms`,
        cacheHit: duration < 50
      })

      return Array.isArray(workspaces) ? workspaces : []
    },

    // Optimized caching strategy
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes

    // Better refetch behavior for real-time updates
    refetchOnWindowFocus: true,
    refetchOnMount: 'always',

    // Improved retry strategy
    retry: (failureCount, error) => {
      if (failureCount >= 3) return false

      logger.warn('Retrying workspaces fetch', {
        attempt: failureCount + 1,
        status,
        error: error.message,
        nextRetryIn: `${Math.min(1000 * Math.pow(2, failureCount), 4000)}ms`
      })
      return true
    },
    retryDelay: (attemptIndex) => Math.min(1000 * Math.pow(2, attemptIndex), 4000),

    // Better error handling
    throwOnError: false,
  })

  // Mutation to create new workspace
  const createWorkspaceMutation = useMutation<CreateWorkspaceResponse, Error, CreateWorkspace, CreateWorkspaceMutationContext>({
    mutationFn: async (workspaceData: CreateWorkspace): Promise<CreateWorkspaceResponse> => {
      // IMPORTANT: Validate on client-side first for better UX
      const validation = CreateWorkspaceSchema.safeParse(workspaceData)

      if (!validation.success) {
        const errorMessage = `Invalid workspace data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Client-side workspace validation failed', {
          workspaceData,
          validationErrors: validation.error.issues
        })
        throw new Error(errorMessage)
      }

      const validatedData = validation.data

      logger.info('Creating workspace', {
        name: validatedData.name,
        slug: validatedData.slug || 'auto-generated'
      })

      const response = await fetch('/api/core/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validatedData)
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to create workspace'
        logger.error('Workspace creation failed', {
          workspaceData: validatedData,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = result.data || result // Handle both response formats

      logger.success('Workspace created successfully', {
        workspaceId: data.workspace?.id,
        workspaceSlug: data.workspace?.slug,
        workspaceName: data.workspace?.name
      })

      return data
    },

    // Optimistic updates for instant UI feedback
    onMutate: async (newWorkspace) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['workspaces'] })

      // Snapshot the previous workspaces for all statuses
      const previousActive = queryClient.getQueryData<WorkspaceListItem[]>(['workspaces', 'active'])
      const previousAll = queryClient.getQueryData<WorkspaceListItem[]>(['workspaces', 'all'])

      // Optimistically add the new workspace to active and all caches
      const optimisticWorkspace: WorkspaceListItem = {
        id: `temp-${Date.now()}`, // Temporary ID
        slug: newWorkspace.slug || generateSlugFromName(newWorkspace.name),
        name: newWorkspace.name,
        description: newWorkspace.description || null,
        icon: newWorkspace.icon || null,
        visibility: newWorkspace.visibility,
        createdBy: 'current-user', // Will be corrected by server response
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        memberCount: 1,
        userRole: 'ADMIN',
        isCreator: true
      }

      // Update active workspaces cache
      if (previousActive) {
        queryClient.setQueryData<WorkspaceListItem[]>(['workspaces', 'active'], [
          optimisticWorkspace,
          ...previousActive
        ])
      }

      // Update all workspaces cache
      if (previousAll) {
        queryClient.setQueryData<WorkspaceListItem[]>(['workspaces', 'all'], [
          optimisticWorkspace,
          ...previousAll
        ])
      }

      return { previousWorkspaces: previousActive }
    },

    onSuccess: (data, variables, context) => {
      // Enhanced logging with variables for debugging
      logger.success('Workspace creation completed', {
        created: {
          id: data.workspace.id,
          slug: data.workspace.slug,
          name: data.workspace.name
        },
        requested: {
          name: variables.name,
          slug: variables.slug,
          visibility: variables.visibility
        },
        hadOptimisticUpdate: !!context?.previousWorkspaces
      })

      toast.success("Workspace created!", {
        description: `${data.workspace.name} has been created successfully.`,
        duration: 4000,
      })

      // Replace optimistic update with real data across ALL relevant caches
      const realWorkspace = data.workspace

      // Update all workspace status caches that might include this workspace
      const statusesToUpdate: WorkspaceStatus[] = ['active', 'all']

      statusesToUpdate.forEach((statusKey) => {
        const currentWorkspaces = queryClient.getQueryData<WorkspaceListItem[]>(['workspaces', statusKey])
        if (currentWorkspaces) {
          // Remove any temporary workspace and add the real one
          const filteredWorkspaces = currentWorkspaces.filter(w => !w.id.startsWith('temp-'))
          queryClient.setQueryData<WorkspaceListItem[]>(['workspaces', statusKey], [
            realWorkspace,
            ...filteredWorkspaces
          ])
        }
      })

      // Invalidate to ensure fresh data and trigger refetch for components
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })

      // Also invalidate any workspace-specific caches
      queryClient.invalidateQueries({ queryKey: ['workspace', realWorkspace.slug] })
    },

    onError: (error, variables, context) => {
      logger.error('Workspace creation failed', {
        error: error.message,
        variables
      })

      // Revert optimistic updates
      if (context?.previousWorkspaces) {
        queryClient.setQueryData<WorkspaceListItem[]>(['workspaces', 'active'], context.previousWorkspaces)
      }

      toast.error("Failed to create workspace", {
        description: error.message,
        duration: 4000,
      })
    },

    onSettled: () => {
      // Always refetch after mutation completes to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },
  })

  // Enhanced loading states
  const isInitialLoading = workspacesQuery.isLoading && !workspacesQuery.data
  const isBackgroundRefreshing = workspacesQuery.isFetching && !!workspacesQuery.data
  const hasStaleData = workspacesQuery.isStale

  return {
    // Data
    workspaces: workspacesQuery.data || [],

    // Loading states
    isLoading: workspacesQuery.isLoading,
    isInitialLoading,
    isBackgroundRefreshing,
    hasStaleData,

    // Error handling
    error: workspacesQuery.error,
    isError: workspacesQuery.isError,

    // Actions
    createWorkspace: createWorkspaceMutation.mutate,
    createWorkspaceAsync: createWorkspaceMutation.mutateAsync,
    isCreating: createWorkspaceMutation.isPending,

    // Utilities
    refetch: workspacesQuery.refetch,

    // Status info
    status,

    // Performance debugging info
    lastUpdated: workspacesQuery.dataUpdatedAt,
    fetchStatus: workspacesQuery.fetchStatus,
  }
}

// =====================================
// Convenience Hooks
// =====================================

/**
 * Hook for creating workspaces with auto-slug generation
 */
export function useCreateWorkspace() {
  const { createWorkspace, createWorkspaceAsync, isCreating } = useWorkspaces()

  const createWorkspaceWithSlug = (data: Omit<CreateWorkspace, 'slug'> & { slug?: string }) => {
    const workspaceData: CreateWorkspace = {
      ...data,
      slug: data.slug || generateSlugFromName(data.name)
    }

    logger.info('Creating workspace with generated slug', {
      name: data.name,
      generatedSlug: workspaceData.slug
    })

    return createWorkspace(workspaceData)
  }

  const createWorkspaceWithSlugAsync = async (data: Omit<CreateWorkspace, 'slug'> & { slug?: string }) => {
    const workspaceData: CreateWorkspace = {
      ...data,
      slug: data.slug || generateSlugFromName(data.name)
    }

    return createWorkspaceAsync(workspaceData)
  }

  return {
    createWorkspace: createWorkspaceWithSlug,
    createWorkspaceAsync: createWorkspaceWithSlugAsync,
    isCreating
  }
}

/**
 * Hook for workspace statistics
 */
export function useWorkspaceStats() {
  const { workspaces, isLoading } = useWorkspaces()

  const stats = useMemo(() => {
    if (!workspaces.length) {
      return {
        total: 0,
        owned: 0,
        member: 0,
        public: 0,
        private: 0,
      }
    }

    return {
      total: workspaces.length,
      owned: workspaces.filter(w => w.isCreator).length,
      member: workspaces.filter(w => !w.isCreator).length,
      public: workspaces.filter(w => w.visibility === 'PUBLIC').length,
      private: workspaces.filter(w => w.visibility === 'PRIVATE').length,
    }
  }, [workspaces])

  return {
    stats,
    isLoading
  }
}

/**
 * Hook for archived workspaces (using new API)
 */
export function useArchivedWorkspaces() {
  return useWorkspaces({ status: 'archived' })
}

/**
 * Hook for all workspaces (active + archived)
 */
export function useAllWorkspaces() {
  return useWorkspaces({ status: 'all' })
}

/**
 * Hook for performance monitoring
 */
export function useWorkspacePerformance() {
  const {
    isInitialLoading,
    isBackgroundRefreshing,
    hasStaleData,
    lastUpdated,
    fetchStatus,
    workspaces
  } = useWorkspaces()

  return {
    // Performance indicators
    isInitialLoading,
    isBackgroundRefreshing,
    hasStaleData,

    // Debugging info
    lastUpdated: lastUpdated ? new Date(lastUpdated).toLocaleTimeString() : null,
    fetchStatus,
    cacheAge: lastUpdated ? Date.now() - lastUpdated : null,
    workspaceCount: workspaces.length,

    // Cache status
    cacheIsEmpty: workspaces.length === 0,
    cacheIsFresh: !hasStaleData,
  }
}
