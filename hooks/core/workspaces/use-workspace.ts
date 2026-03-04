// @/hooks/core/workspaces/use-workspace.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  UpdateWorkspaceSchema,
  type UpdateWorkspace
} from '@/schemas/workspace'
import { logger } from '@/utils/logging/logger'

// =====================================
// Types
// =====================================

// Import the correct WorkspaceListItem type from our consolidated system
import type { WorkspaceListItem } from './use-workspaces'

interface WorkspaceDetails {
  id: string
  slug: string
  name: string
  description: string | null
  icon: string | null
  visibility: 'PUBLIC' | 'PRIVATE'
  createdBy: string
  createdAt: string
  updatedAt: string
  userRole: 'READ' | 'WRITE' | 'ADMIN'
  isCreator: boolean
  memberCount: number
  members: Array<{
    id: string
    userId: string
    role: 'READ' | 'WRITE' | 'ADMIN'
    joinedAt: string
    user: {
      id: string
      name: string | null
      email: string | null
      image: string | null
    }
  }>
}

// Action response types
interface ArchiveResponse {
  message: string
  workspace: { id: string; slug: string; name: string }
  archivedAt: string
  deletedAt: string
}

interface RestoreResponse {
  message: string
  workspace: { id: string; slug: string; name: string }
  restoredAt: string
}

interface PermanentDeleteResponse {
  message: string
  workspaceName: string
  deletedAt: string
}

// Mutation context types
interface UpdateWorkspaceMutationContext {
  previousWorkspace?: WorkspaceDetails
}

interface WorkspaceActionMutationContext {
  previousWorkspaces?: WorkspaceListItem[]
}

// =====================================
// Helper Functions
// =====================================

function isValidWorkspaceSlug(slug: string | null): slug is string {
  return typeof slug === 'string' && slug.length > 0 && slug.trim() !== ''
}

// =====================================
// Main Hook
// =====================================

export function useWorkspace(workspaceSlug: string | null) {
  const queryClient = useQueryClient()

  // Query to fetch workspace details
  const workspaceQuery = useQuery<WorkspaceDetails>({
    queryKey: ['workspace', workspaceSlug],
    queryFn: async (): Promise<WorkspaceDetails> => {
      if (!workspaceSlug) {
        throw new Error('Workspace slug is required')
      }

      logger.info('Fetching workspace details', { workspaceSlug })

      const response = await fetch(`/api/core/workspaces/${encodeURIComponent(workspaceSlug)}`)
      if (!response.ok) {
        const errorMessage = `Failed to fetch workspace: ${response.status} ${response.statusText}`
        logger.error(errorMessage, {
          workspaceSlug,
          status: response.status,
          statusText: response.statusText
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const workspace = result.data || result // Handle both response formats

      logger.success('Workspace details fetched successfully', {
        workspaceSlug,
        workspaceId: workspace.id
      })

      return workspace
    },
    enabled: isValidWorkspaceSlug(workspaceSlug),
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: (failureCount, error) => {
      logger.warn('Retrying workspace fetch', {
        attempt: failureCount + 1,
        workspaceSlug,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
      return failureCount < 2
    },
  })

  // Mutation to update workspace
  const updateWorkspaceMutation = useMutation<WorkspaceDetails, Error, UpdateWorkspace, UpdateWorkspaceMutationContext>({
    mutationFn: async (updateData: UpdateWorkspace): Promise<WorkspaceDetails> => {
      if (!workspaceSlug) {
        throw new Error('Workspace slug is required for update')
      }

      const validation = UpdateWorkspaceSchema.safeParse(updateData)
      if (!validation.success) {
        const errorMessage = `Invalid update data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Workspace update validation failed', {
          workspaceSlug,
          updateData,
          validationErrors: validation.error.issues
        })
        throw new Error(errorMessage)
      }

      logger.info('Updating workspace', {
        workspaceSlug,
        fields: Object.keys(validation.data)
      })

      const response = await fetch(`/api/core/workspaces/${encodeURIComponent(workspaceSlug)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validation.data)
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to update workspace'
        logger.error('Workspace update failed', {
          workspaceSlug,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const updatedWorkspace = result.data || result

      logger.success('Workspace updated successfully', {
        workspaceSlug,
        workspaceId: updatedWorkspace.id
      })

      return updatedWorkspace
    },

    onMutate: async (updateData) => {
      await queryClient.cancelQueries({ queryKey: ['workspace', workspaceSlug] })
      const previousWorkspace = queryClient.getQueryData<WorkspaceDetails>(['workspace', workspaceSlug])

      if (previousWorkspace) {
        queryClient.setQueryData<WorkspaceDetails>(['workspace', workspaceSlug], {
          ...previousWorkspace,
          ...updateData,
          updatedAt: new Date().toISOString()
        })
      }

      return { previousWorkspace }
    },

    onSuccess: (updatedWorkspace) => {
      toast.success("Workspace updated successfully!", {
        description: `${updatedWorkspace.name} has been updated.`,
        duration: 4000,
      })

      // Update workspace cache
      queryClient.setQueryData<WorkspaceDetails>(['workspace', workspaceSlug], updatedWorkspace)

      // ✅ FIXED: Update workspace in all relevant list caches
      const statusesToUpdate = ['active', 'all'] as const

      statusesToUpdate.forEach((status) => {
        queryClient.setQueryData<WorkspaceListItem[]>(['workspaces', status], (oldWorkspaces) => {
          if (!oldWorkspaces) return oldWorkspaces
          return oldWorkspaces.map(workspace =>
            workspace.slug === workspaceSlug
              ? { ...workspace, ...updatedWorkspace }
              : workspace
          )
        })
      })

      // Also update legacy cache key
      queryClient.setQueryData<WorkspaceListItem[]>(['workspaces'], (oldWorkspaces) => {
        if (!oldWorkspaces) return oldWorkspaces
        return oldWorkspaces.map(workspace =>
          workspace.slug === workspaceSlug
            ? { ...workspace, ...updatedWorkspace }
            : workspace
        )
      })
    },

    onError: (error, variables, context) => {
      if (context?.previousWorkspace) {
        queryClient.setQueryData<WorkspaceDetails>(['workspace', workspaceSlug], context.previousWorkspace)
      }

      toast.error("Failed to update workspace", {
        description: error.message,
        duration: 4000,
      })
    }
  })

  // ✅ EXISTING: Archive workspace mutation (soft delete)
  const archiveWorkspaceMutation = useMutation<ArchiveResponse, Error, void, WorkspaceActionMutationContext>({
    mutationFn: async (): Promise<ArchiveResponse> => {
      if (!workspaceSlug) {
        throw new Error('Workspace slug is required for archiving')
      }

      logger.info('Archiving workspace', { workspaceSlug })

      const response = await fetch(`/api/core/workspaces/${encodeURIComponent(workspaceSlug)}`, {
        method: 'DELETE' // Default DELETE = archive
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to archive workspace'
        logger.error('Workspace archive failed', {
          workspaceSlug,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      return result.data || result
    },

    onSuccess: (data) => {
      toast.success("Workspace archived successfully!", {
        description: `${data.workspace.name} has been archived. It will be permanently deleted in 7 days.`,
        duration: 5000,
      })

      // ✅ FIXED: Update all relevant workspace caches
      const statusesToUpdate = ['active', 'all'] as const

      statusesToUpdate.forEach((status) => {
        queryClient.setQueryData<WorkspaceListItem[]>(['workspaces', status], (oldWorkspaces) => {
          if (!oldWorkspaces) return oldWorkspaces
          return oldWorkspaces.filter((workspace) => workspace.slug !== workspaceSlug)
        })
      })

      // Also update the legacy cache key (in case any components still use it)
      queryClient.setQueryData<WorkspaceListItem[]>(['workspaces'], (oldWorkspaces) => {
        if (!oldWorkspaces) return oldWorkspaces
        return oldWorkspaces.filter((workspace) => workspace.slug !== workspaceSlug)
      })

      // Remove individual workspace cache
      queryClient.removeQueries({ queryKey: ['workspace', workspaceSlug] })

      // Add to archived workspaces cache (optimistic update)
      queryClient.setQueryData<WorkspaceListItem[]>(['workspaces', 'archived'], (oldArchived) => {
        if (!oldArchived) return oldArchived

        // Create archived workspace item from the response
        const archivedWorkspace: WorkspaceListItem = {
          id: data.workspace.id,
          slug: data.workspace.slug,
          name: data.workspace.name,
          description: workspaceQuery.data?.description || null,
          icon: workspaceQuery.data?.icon || null,
          visibility: workspaceQuery.data?.visibility || 'PRIVATE',
          createdBy: workspaceQuery.data?.createdBy || '',
          createdAt: workspaceQuery.data?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          memberCount: workspaceQuery.data?.memberCount || 1,
          userRole: workspaceQuery.data?.userRole || 'ADMIN',
          isCreator: workspaceQuery.data?.isCreator || true,
          archivedAt: data.archivedAt,
          deletedAt: data.deletedAt
        }

        return [archivedWorkspace, ...oldArchived]
      })

      // Force refetch to ensure consistency across all components
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },

    onError: (error) => {
      toast.error("Failed to archive workspace", {
        description: error.message,
        duration: 4000,
      })
    }
  })

  // ✅ NEW: Restore workspace mutation (using POST action)
  const restoreWorkspaceMutation = useMutation<RestoreResponse, Error, void, WorkspaceActionMutationContext>({
    mutationFn: async (): Promise<RestoreResponse> => {
      if (!workspaceSlug) {
        throw new Error('Workspace slug is required for restore')
      }

      logger.info('Restoring workspace', { workspaceSlug })

      const response = await fetch(`/api/core/workspaces/${encodeURIComponent(workspaceSlug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore' })
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to restore workspace'
        logger.error('Workspace restore failed', {
          workspaceSlug,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      return result.data || result
    },

    onSuccess: (data) => {
      toast.success("Workspace restored successfully!", {
        description: `${data.workspace.name} has been restored and is now active.`,
        duration: 4000,
      })

      // ✅ FIXED: Update all relevant caches consistently

      // Remove from archived workspaces cache
      queryClient.setQueryData<WorkspaceListItem[]>(['workspaces', 'archived'], (oldArchived) => {
        if (!oldArchived) return oldArchived
        return oldArchived.filter(w => w.slug !== workspaceSlug)
      })

      // Add back to active workspaces caches
      const statusesToUpdate = ['active', 'all'] as const

      statusesToUpdate.forEach((status) => {
        queryClient.setQueryData<WorkspaceListItem[]>(['workspaces', status], (oldWorkspaces) => {
          if (!oldWorkspaces) return oldWorkspaces

          // Create restored workspace item
          const restoredWorkspace: WorkspaceListItem = {
            id: data.workspace.id,
            slug: data.workspace.slug,
            name: data.workspace.name,
            description: workspaceQuery.data?.description || null,
            icon: workspaceQuery.data?.icon || null,
            visibility: workspaceQuery.data?.visibility || 'PRIVATE',
            createdBy: workspaceQuery.data?.createdBy || '',
            createdAt: workspaceQuery.data?.createdAt || new Date().toISOString(),
            updatedAt: data.restoredAt,
            memberCount: workspaceQuery.data?.memberCount || 1,
            userRole: workspaceQuery.data?.userRole || 'ADMIN',
            isCreator: workspaceQuery.data?.isCreator || true
            // No archivedAt/deletedAt since it's restored
          }

          return [restoredWorkspace, ...oldWorkspaces]
        })
      })

      // Force refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },

    onError: (error) => {
      toast.error("Failed to restore workspace", {
        description: error.message,
        duration: 4000,
      })
    }
  })

  // ✅ NEW: Permanent delete mutation (using DELETE with permanent=true)
  const permanentDeleteMutation = useMutation<PermanentDeleteResponse, Error, void, WorkspaceActionMutationContext>({
    mutationFn: async (): Promise<PermanentDeleteResponse> => {
      if (!workspaceSlug) {
        throw new Error('Workspace slug is required for permanent deletion')
      }

      logger.info('Permanently deleting workspace', { workspaceSlug })

      const response = await fetch(`/api/core/workspaces/${encodeURIComponent(workspaceSlug)}?permanent=true`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to permanently delete workspace'
        logger.error('Workspace permanent deletion failed', {
          workspaceSlug,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      return result.data || result
    },

    onSuccess: (data) => {
      toast.success("Workspace permanently deleted", {
        description: `${data.workspaceName} and all its data have been permanently removed.`,
        duration: 4000,
      })

      // ✅ FIXED: Remove from all relevant caches
      const allStatuses = ['active', 'archived', 'all'] as const

      allStatuses.forEach((status) => {
        queryClient.setQueryData<WorkspaceListItem[]>(['workspaces', status], (oldWorkspaces) => {
          if (!oldWorkspaces) return oldWorkspaces
          return oldWorkspaces.filter(w => w.slug !== workspaceSlug)
        })
      })

      // Remove individual workspace cache
      queryClient.removeQueries({ queryKey: ['workspace', workspaceSlug] })

      // Force refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },

    onError: (error) => {
      toast.error("Failed to permanently delete workspace", {
        description: error.message,
        duration: 4000,
      })
    }
  })

  return {
    // Data
    workspace: workspaceQuery.data,
    isLoading: workspaceQuery.isLoading,
    error: workspaceQuery.error,

    // Update actions
    updateWorkspace: updateWorkspaceMutation.mutate,
    updateWorkspaceAsync: updateWorkspaceMutation.mutateAsync,
    isUpdating: updateWorkspaceMutation.isPending,

    // ✅ EXISTING: Archive action (soft delete)
    archiveWorkspace: archiveWorkspaceMutation.mutate,
    archiveWorkspaceAsync: archiveWorkspaceMutation.mutateAsync,
    isArchiving: archiveWorkspaceMutation.isPending,

    // ✅ NEW: Restore action
    restoreWorkspace: restoreWorkspaceMutation.mutate,
    restoreWorkspaceAsync: restoreWorkspaceMutation.mutateAsync,
    isRestoring: restoreWorkspaceMutation.isPending,

    // ✅ NEW: Permanent delete action
    permanentDeleteWorkspace: permanentDeleteMutation.mutate,
    permanentDeleteWorkspaceAsync: permanentDeleteMutation.mutateAsync,
    isPermanentDeleting: permanentDeleteMutation.isPending,

    // Utilities
    refetch: workspaceQuery.refetch,
    canEdit: workspaceQuery.data?.userRole === 'ADMIN',
    canArchive: workspaceQuery.data?.userRole === 'ADMIN',
    canRestore: workspaceQuery.data?.userRole === 'ADMIN',
    canPermanentDelete: workspaceQuery.data?.userRole === 'ADMIN',
  }
}

// =====================================
// Convenience Hooks
// =====================================

/**
 * Hook for workspace settings management
 */
export function useWorkspaceSettings(workspaceSlug: string | null) {
  const { workspace, updateWorkspace, isUpdating, canEdit } = useWorkspace(workspaceSlug)

  const updateSettings = (settings: UpdateWorkspace) => {
    if (!canEdit) {
      toast.error("Insufficient permissions", {
        description: "Only workspace admins can update settings",
      })
      return
    }

    const validation = UpdateWorkspaceSchema.safeParse(settings)
    if (!validation.success) {
      const errorMessage = `Invalid settings: ${validation.error.issues.map(i => i.message).join(', ')}`
      toast.error("Invalid workspace settings", {
        description: errorMessage,
        duration: 4000,
      })
      return
    }

    logger.info('Updating workspace settings', {
      workspaceSlug,
      settings: Object.keys(validation.data)
    })

    updateWorkspace(validation.data)
  }

  return {
    workspace,
    updateSettings,
    isUpdating,
    canEdit,
  }
}
