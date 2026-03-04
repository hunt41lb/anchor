// @/hooks/core/workspaces/use-workspace-batch.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { UpdateWorkspaceSchema, type UpdateWorkspace } from '@/schemas/workspace'
import { CreateInviteSchema } from '@/schemas/workspace'
import { logger } from '@/utils/logging/logger'
import type { WorkspaceRole } from '@prisma/client'

// ✅ Import WorkspaceListItem for proper typing
interface WorkspaceListItem {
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
  archivedAt?: string | null
  deletedAt?: string | null
}

// ✅ SHARED: Common query key factory for consistent caching
export const workspaceQueryKeys = {
  // Base keys
  all: ['workspace'] as const,
  lists: () => [...workspaceQueryKeys.all, 'list'] as const,
  list: (filters: string) => [...workspaceQueryKeys.lists(), { filters }] as const,

  // Individual workspace keys
  details: () => [...workspaceQueryKeys.all, 'detail'] as const,
  detail: (slug: string) => [...workspaceQueryKeys.details(), slug] as const,

  // Batch keys - normalized regardless of how data is requested
  batch: (slug: string) => [...workspaceQueryKeys.detail(slug), 'batch'] as const,
  batchData: (slug: string, dataTypes: string[]) => [...workspaceQueryKeys.batch(slug), dataTypes.sort()] as const,
}

// ✅ ENHANCED: Types with proper mutation context
export interface WorkspaceBatchData {
  workspace: {
    id: string
    slug: string
    name: string
    description: string | null
    icon: string | null
    visibility: 'PUBLIC' | 'PRIVATE'
    createdBy: string
    createdAt: string
    updatedAt: string
    userRole: WorkspaceRole
    isCreator: boolean
    memberCount: number
  }
  members?: Array<{
    id: string
    userId: string
    role: WorkspaceRole
    joinedAt: string
    user: {
      id: string
      name: string | null
      email: string | null
      image: string | null
    }
  }>
  invites?: Array<{
    id: string
    email: string
    role: WorkspaceRole
    createdAt: string
    expiresAt: string
    inviter: {
      id: string
      name: string | null
      email: string | null
    }
  }>
  permissions?: {
    canEdit: boolean
    canInvite: boolean
    canDelete: boolean
    canViewMembers: boolean
    canManageRoles: boolean
  }
  stats?: {
    totalMembers: number
    pendingInvites: number
    adminCount: number
    writeCount: number
    readCount: number
    recentActivity: number
  }
  activity?: Array<{
    id: string
    type: string
    createdAt: string
    user: {
      name: string | null
      image: string | null
    }
  }>
  settings?: {
    autoAcceptInvites: boolean
    allowPublicJoin: boolean
    requireApproval: boolean
  }
  _meta?: {
    fetchTime: number
    cacheHit: boolean
    includedData: string[]
    optimizations: string[]
  }
}

// ✅ Proper mutation context type
interface UpdateWorkspaceMutationContext {
  previousBatchData?: WorkspaceBatchData
}

export type PresetType = 'minimal' | 'overview' | 'admin' | 'settings' | 'sidebar' | 'header' | 'navigation' | 'memberList' | 'invitePanel'

export interface UseWorkspaceBatchOptions {
  include?: string[]
  preset?: PresetType
  maxAge?: number
  compress?: boolean
  depth?: 'minimal' | 'standard' | 'full'
  enabled?: boolean
  // ✅ Provider integration options
  syncWithProvider?: boolean // Auto-sync with WorkspaceProvider context
  optimisticUpdates?: boolean // Enable optimistic updates
}

export interface UseWorkspaceBatchReturn {
  // Data
  workspace: WorkspaceBatchData['workspace'] | null
  members: WorkspaceBatchData['members'] | null
  invites: WorkspaceBatchData['invites'] | null
  permissions: WorkspaceBatchData['permissions'] | null
  stats: WorkspaceBatchData['stats'] | null
  activity: WorkspaceBatchData['activity'] | null
  settings: WorkspaceBatchData['settings'] | null
  meta: WorkspaceBatchData['_meta'] | null

  // Loading states
  isLoading: boolean
  isRefetching: boolean
  error: Error | null

  // Workspace actions
  updateWorkspace: (data: UpdateWorkspace) => void
  updateWorkspaceAsync: (data: UpdateWorkspace) => Promise<WorkspaceBatchData['workspace']>
  isUpdating: boolean

  archiveWorkspace: () => void
  archiveWorkspaceAsync: () => Promise<{ message: string; archivedAt: string; deletedAt: string }>
  isArchiving: boolean

  // Invite actions
  sendInvite: (data: { email: string; role: WorkspaceRole }) => Promise<void>
  cancelInvite: (inviteId: string) => Promise<void>
  resendInvite: (inviteId: string) => Promise<void>
  isSendingInvite: boolean
  isCancelingInvite: boolean
  isResendingInvite: boolean

  // Utilities
  refetch: () => void
  canEdit: boolean
  canInvite: boolean
  canArchive: boolean
  canManageRoles: boolean
}

// ✅ ENHANCED: Normalized data type extraction
function extractDataTypes(preset?: PresetType, include?: string[]): string[] {
  if (preset) {
    const presetMap: Record<PresetType, string[]> = {
      minimal: ['details'],
      overview: ['details', 'members', 'permissions', 'stats'],
      admin: ['details', 'members', 'invites', 'permissions', 'stats', 'activity'],
      settings: ['details', 'permissions'],
      sidebar: ['details', 'permissions'],
      header: ['details', 'permissions', 'stats'],
      navigation: ['details'],
      memberList: ['details', 'members', 'permissions'],
      invitePanel: ['details', 'invites', 'permissions']
    }
    return presetMap[preset] || ['details']
  }
  return include || ['details']
}

/**
 * Enhanced workspace batch hook with full QueryProvider and WorkspaceProvider integration
 */
export function useWorkspaceBatch(
  workspaceSlug: string | null,
  options: UseWorkspaceBatchOptions = {}
): UseWorkspaceBatchReturn {
  const queryClient = useQueryClient()

  const {
    preset,
    include,
    maxAge = 30,
    compress = true,
    depth = 'standard',
    enabled = true,
    syncWithProvider = true,
    optimisticUpdates = true
  } = options

  // ✅ ENHANCED: Normalized query key for better cache sharing
  const dataTypes = extractDataTypes(preset, include)
  const queryKey = workspaceQueryKeys.batchData(workspaceSlug || '', dataTypes)

  // Validate workspace slug
  const isValidSlug = typeof workspaceSlug === 'string' && workspaceSlug.length > 0

  // ✅ ENHANCED: Main batch query with normalized caching
  const batchQuery = useQuery<WorkspaceBatchData>({
    queryKey,
    queryFn: async (): Promise<WorkspaceBatchData> => {
      if (!workspaceSlug) {
        throw new Error('Workspace slug is required')
      }

      const startTime = performance.now()
      logger.info('Workspace batch request started', {
        workspaceSlug,
        preset,
        include: dataTypes,
        maxAge,
        depth
      })

      // Build query parameters
      const params = new URLSearchParams()

      if (preset) {
        params.set('preset', preset)
      } else if (include) {
        params.set('include', include.join(','))
      }

      if (maxAge !== 30) params.set('maxAge', maxAge.toString())
      if (!compress) params.set('compress', 'false')
      if (depth !== 'standard') params.set('depth', depth)

      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/batch?${params.toString()}`
      )

      if (!response.ok) {
        try {
          const errorData = await response.json()
          throw new Error(errorData.error || `Failed to fetch workspace batch: ${response.status}`)
        } catch {
          throw new Error(`Failed to fetch workspace batch: ${response.status} ${response.statusText}`)
        }
      }

      const result = await response.json()
      const data = result.success ? result.data : result

      const duration = performance.now() - startTime

      logger.success('Workspace batch request completed', {
        workspaceSlug,
        duration: `${duration.toFixed(1)}ms`,
        memberCount: data.members?.length || 0,
        inviteCount: data.invites?.length || 0,
        cacheHit: data._meta?.cacheHit || false,
        optimizations: data._meta?.optimizations || []
      })

      // ✅ Sync with WorkspaceProvider if enabled
      if (syncWithProvider && data.workspace) {
        // Update WorkspaceProvider context cache
        queryClient.setQueryData(
          workspaceQueryKeys.detail(workspaceSlug),
          data.workspace
        )

        // Also update the workspace list cache if this workspace is in it
        const allWorkspacesKeys = [
          ['workspaces', 'active'],
          ['workspaces', 'all']
        ]

        allWorkspacesKeys.forEach(key => {
          queryClient.setQueryData<WorkspaceListItem[]>(key, (oldWorkspaces) => {
            if (!Array.isArray(oldWorkspaces)) return oldWorkspaces

            return oldWorkspaces.map((w) =>
              w.slug === workspaceSlug
                ? { ...w, ...data.workspace, memberCount: data.workspace.memberCount }
                : w
            )
          })
        })
      }

      return data
    },
    enabled: enabled && isValidSlug,
    staleTime: maxAge * 1000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: (failureCount, error) => {
      logger.warn('Retrying workspace batch fetch', {
        attempt: failureCount + 1,
        workspaceSlug,
        preset,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
      return failureCount < 2
    },
  })

  // ✅ ENHANCED: Workspace update mutation with optimistic updates and provider sync
  const updateWorkspaceMutation = useMutation<
    WorkspaceBatchData['workspace'],
    Error,
    UpdateWorkspace,
    UpdateWorkspaceMutationContext  // ✅ FIXED: Proper context type
  >({
    mutationFn: async (updateData: UpdateWorkspace) => {
      if (!workspaceSlug) {
        throw new Error('Workspace slug is required for update')
      }

      const validation = UpdateWorkspaceSchema.safeParse(updateData)
      if (!validation.success) {
        throw new Error(`Invalid update data: ${validation.error.issues.map(i => i.message).join(', ')}`)
      }

      const response = await fetch(`/api/core/workspaces/${encodeURIComponent(workspaceSlug)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validation.data),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to update workspace')
      }

      const result = await response.json()
      return result.success ? result.data : result
    },

    // ✅ Optimistic updates with proper typing
    onMutate: async (variables): Promise<UpdateWorkspaceMutationContext> => {
      if (!optimisticUpdates || !workspaceSlug) return {}

      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: workspaceQueryKeys.batch(workspaceSlug) })

      // Snapshot previous values
      const previousBatchData = queryClient.getQueryData<WorkspaceBatchData>(queryKey)

      // Optimistically update batch cache
      if (previousBatchData?.workspace) {
        const optimisticWorkspace = { ...previousBatchData.workspace, ...variables }

        queryClient.setQueryData<WorkspaceBatchData>(queryKey, {
          ...previousBatchData,
          workspace: optimisticWorkspace
        })

        // ✅ SYNC: Also optimistically update WorkspaceProvider cache
        if (syncWithProvider) {
          queryClient.setQueryData(workspaceQueryKeys.detail(workspaceSlug), optimisticWorkspace)
        }
      }

      return { previousBatchData }
    },

    onSuccess: (updatedWorkspace) => {
      toast.success("Workspace updated successfully", {
        description: `${updatedWorkspace.name} has been updated.`,
        duration: 3000,
      })

      // ✅ ENHANCED: Update ALL related caches with proper typing
      if (workspaceSlug) {
        // Update all batch variations for this workspace
        queryClient.setQueriesData<WorkspaceBatchData>(
          { queryKey: workspaceQueryKeys.batch(workspaceSlug) },
          (oldData) => oldData ? { ...oldData, workspace: updatedWorkspace } : oldData
        )

        // ✅ SYNC: Update WorkspaceProvider caches
        if (syncWithProvider) {
          queryClient.setQueryData(workspaceQueryKeys.detail(workspaceSlug), updatedWorkspace)

          // Update workspace lists with proper typing
          const listKeys = [['workspaces', 'active'], ['workspaces', 'all']]
          listKeys.forEach(key => {
            queryClient.setQueryData<WorkspaceListItem[]>(key, (oldWorkspaces) => {
              if (!Array.isArray(oldWorkspaces)) return oldWorkspaces
              return oldWorkspaces.map((w) =>
                w.slug === workspaceSlug ? { ...w, ...updatedWorkspace } : w
              )
            })
          })
        }
      }

      // Invalidate related queries for fresh data
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },

    onError: (error, variables, context) => {
      logger.error('Workspace update failed', { error: error.message, workspaceSlug })

      // ✅ ROLLBACK: Revert optimistic updates with proper typing
      if (context?.previousBatchData && workspaceSlug) {
        queryClient.setQueryData(queryKey, context.previousBatchData)

        if (syncWithProvider) {
          queryClient.setQueryData(
            workspaceQueryKeys.detail(workspaceSlug),
            context.previousBatchData.workspace
          )
        }
      }

      toast.error("Failed to update workspace", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  // ✅ ENHANCED: Archive workspace mutation with full sync
  const archiveWorkspaceMutation = useMutation<
    { message: string; archivedAt: string; deletedAt: string },
    Error,
    void
  >({
    mutationFn: async () => {
      if (!workspaceSlug) {
        throw new Error('Workspace slug is required for archive')
      }

      const response = await fetch(`/api/core/workspaces/${encodeURIComponent(workspaceSlug)}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to archive workspace')
      }

      const result = await response.json()
      return result.success ? result.data : result
    },
    onSuccess: () => {
      toast.success("Workspace archived", {
        description: "Workspace has been archived. It will be permanently deleted in 7 days.",
        duration: 5000,
      })

      // ✅ ENHANCED: Remove from ALL caches
      if (workspaceSlug) {
        // Remove all batch data for this workspace
        queryClient.removeQueries({ queryKey: workspaceQueryKeys.batch(workspaceSlug) })

        // ✅ SYNC: Remove from WorkspaceProvider caches
        if (syncWithProvider) {
          queryClient.removeQueries({ queryKey: workspaceQueryKeys.detail(workspaceSlug) })

          // Remove from active workspace list, add to archived
          queryClient.invalidateQueries({ queryKey: ['workspaces'] })
        }
      }
    },
    onError: (error) => {
      logger.error('Workspace archive failed', { error: error.message, workspaceSlug })
      toast.error("Failed to archive workspace", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  // Send invite mutation (enhanced with provider sync)
  const sendInviteMutation = useMutation<void, Error, { email: string; role: WorkspaceRole }>({
    mutationFn: async ({ email, role }) => {
      if (!workspaceSlug) {
        throw new Error('Workspace slug is required')
      }

      const validation = CreateInviteSchema.safeParse({ email, role })
      if (!validation.success) {
        throw new Error(`Invalid invite data: ${validation.error.issues.map(i => i.message).join(', ')}`)
      }

      const response = await fetch(`/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/invites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validation.data),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to send invite')
      }
    },
    onSuccess: (_, variables) => {
      toast.success("Invite sent successfully", {
        description: `Invitation sent to ${variables.email}`,
        duration: 4000,
      })

      // ✅ ENHANCED: Refetch all batch data that includes invites
      queryClient.invalidateQueries({
        queryKey: workspaceQueryKeys.batch(workspaceSlug || ''),
        predicate: (query) => {
          const dataTypes = query.queryKey[3] as string[]
          return Array.isArray(dataTypes) && dataTypes.includes('invites')
        }
      })
    },
    onError: (error) => {
      logger.error('Send invite failed', { error: error.message, workspaceSlug })
      toast.error("Failed to send invite", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  // Cancel and resend invite mutations (similar enhancements)
  const cancelInviteMutation = useMutation<void, Error, string>({
    mutationFn: async (inviteId: string) => {
      const response = await fetch(`/api/core/workspaces/invites/${inviteId}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to cancel invite')
      }
    },
    onSuccess: () => {
      toast.success("Invite canceled", {
        description: "The invitation has been canceled",
        duration: 4000,
      })
      // Invalidate invite-related caches
      queryClient.invalidateQueries({
        queryKey: workspaceQueryKeys.batch(workspaceSlug || ''),
        predicate: (query) => {
          const dataTypes = query.queryKey[3] as string[]
          return Array.isArray(dataTypes) && dataTypes.includes('invites')
        }
      })
    },
    onError: (error) => {
      logger.error('Cancel invite failed', { error: error.message })
      toast.error("Failed to cancel invite", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  const resendInviteMutation = useMutation<void, Error, string>({
    mutationFn: async (inviteId: string) => {
      const response = await fetch(`/api/core/workspaces/invites/${inviteId}`, {
        method: 'POST',
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to resend invite')
      }
    },
    onSuccess: () => {
      toast.success("Invite resent", {
        description: "The invitation has been resent",
        duration: 4000,
      })
      // Invalidate invite-related caches
      queryClient.invalidateQueries({
        queryKey: workspaceQueryKeys.batch(workspaceSlug || ''),
        predicate: (query) => {
          const dataTypes = query.queryKey[3] as string[]
          return Array.isArray(dataTypes) && dataTypes.includes('invites')
        }
      })
    },
    onError: (error) => {
      logger.error('Resend invite failed', { error: error.message })
      toast.error("Failed to resend invite", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  // Convenience values
  const workspace = batchQuery.data?.workspace || null
  const permissions = batchQuery.data?.permissions || null

  return {
    // Data
    workspace,
    members: batchQuery.data?.members || null,
    invites: batchQuery.data?.invites || null,
    permissions,
    stats: batchQuery.data?.stats || null,
    activity: batchQuery.data?.activity || null,
    settings: batchQuery.data?.settings || null,
    meta: batchQuery.data?._meta || null,

    // Loading states
    isLoading: batchQuery.isLoading,
    isRefetching: batchQuery.isRefetching,
    error: batchQuery.error,

    // Workspace actions
    updateWorkspace: updateWorkspaceMutation.mutate,
    updateWorkspaceAsync: updateWorkspaceMutation.mutateAsync,
    isUpdating: updateWorkspaceMutation.isPending,

    archiveWorkspace: archiveWorkspaceMutation.mutate,
    archiveWorkspaceAsync: archiveWorkspaceMutation.mutateAsync,
    isArchiving: archiveWorkspaceMutation.isPending,

    // Invite actions
    sendInvite: sendInviteMutation.mutateAsync,
    cancelInvite: cancelInviteMutation.mutateAsync,
    resendInvite: resendInviteMutation.mutateAsync,
    isSendingInvite: sendInviteMutation.isPending,
    isCancelingInvite: cancelInviteMutation.isPending,
    isResendingInvite: resendInviteMutation.isPending,

    // Utilities
    refetch: batchQuery.refetch,
    canEdit: permissions?.canEdit || workspace?.userRole === 'ADMIN',
    canInvite: permissions?.canInvite || ['WRITE', 'ADMIN'].includes(workspace?.userRole || ''),
    canArchive: permissions?.canDelete || workspace?.isCreator || false,
    canManageRoles: permissions?.canManageRoles || workspace?.userRole === 'ADMIN'
  }
}

// ✅ ENHANCED: Preset-specific convenience hooks with full integration
export const useWorkspaceOverview = (workspaceSlug: string | null) =>
  useWorkspaceBatch(workspaceSlug, { preset: 'overview', syncWithProvider: true })

export const useWorkspaceAdmin = (workspaceSlug: string | null) =>
  useWorkspaceBatch(workspaceSlug, { preset: 'admin', syncWithProvider: true })

export const useWorkspaceSidebar = (workspaceSlug: string | null) =>
  useWorkspaceBatch(workspaceSlug, { preset: 'sidebar', maxAge: 60, syncWithProvider: true })

export const useWorkspaceHeader = (workspaceSlug: string | null) =>
  useWorkspaceBatch(workspaceSlug, { preset: 'header', maxAge: 60, syncWithProvider: true })

export const useWorkspaceMinimal = (workspaceSlug: string | null) =>
  useWorkspaceBatch(workspaceSlug, { preset: 'minimal', maxAge: 120, syncWithProvider: true })

// ✅ Hook for WorkspaceProvider integration
export const useWorkspaceProviderData = (workspaceSlug: string | null) =>
  useWorkspaceBatch(workspaceSlug, {
    preset: 'overview',
    syncWithProvider: true,
    optimisticUpdates: true,
    maxAge: 60
  })
