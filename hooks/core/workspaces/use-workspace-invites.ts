// @/hooks/core/workspaces/use-workspace-invites.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CreateInviteSchema } from '@/schemas/workspace'
import { logger } from '@/utils/logging/logger'
import type { WorkspaceRole } from '@prisma/client'

// Types for workspace invites
export interface WorkspaceInvite {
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
}

export interface ReceivedInvite extends WorkspaceInvite {
  workspace: {
    id: string
    slug: string
    name: string
    description: string | null
    icon: string | null
    visibility: 'PUBLIC' | 'PRIVATE'
  }
}

// Request/Response types
interface SendInviteRequest {
  workspaceSlug: string
  email: string
  role: WorkspaceRole
}

interface SendInviteResponse {
  message: string
  invite: WorkspaceInvite
}

interface AcceptInviteRequest {
  inviteId: string
}

interface AcceptInviteResponse {
  message: string
  workspace: {
    id: string
    slug: string
    name: string
  }
  role: WorkspaceRole
}

interface CancelInviteRequest {
  inviteId: string
}

interface ResendInviteRequest {
  inviteId: string
}

interface ResendInviteResponse {
  message: string
  invite: WorkspaceInvite
}

// Helper function to handle API responses (simplified)
function handleApiResponse<T>(response: T | { success: boolean; data: T }): T {
  if (response && typeof response === 'object' && 'success' in response && 'data' in response) {
    return (response as { success: boolean; data: T }).data
  }
  return response as T
}

// Hook for managing workspace invites for a specific workspace (admin view)
export function useWorkspaceInvites(workspaceSlug: string | null) {
  const queryClient = useQueryClient()

  // Query to fetch workspace invites
  const workspaceInvitesQuery = useQuery<WorkspaceInvite[]>({
    queryKey: ['workspace-invites', workspaceSlug],
    queryFn: async (): Promise<WorkspaceInvite[]> => {
      if (!workspaceSlug) {
        throw new Error('Workspace slug is required')
      }

      logger.info('Fetching workspace invites', { workspaceSlug })

      const response = await fetch(`/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/invites`)
      if (!response.ok) {
        const errorMessage = `Failed to fetch workspace invites: ${response.status} ${response.statusText}`
        logger.error(errorMessage, { workspaceSlug, status: response.status })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const invites = handleApiResponse(result)

      logger.success('Workspace invites fetched successfully', {
        workspaceSlug,
        inviteCount: Array.isArray(invites) ? invites.length : 0
      })

      return Array.isArray(invites) ? invites : []
    },
    enabled: !!workspaceSlug,
    staleTime: 1 * 60 * 1000, // 1 minute
    retry: 2,
  })

  // Mutation to send invite
  const sendInviteMutation = useMutation<SendInviteResponse, Error, SendInviteRequest>({
    mutationFn: async ({ workspaceSlug, email, role }: SendInviteRequest): Promise<SendInviteResponse> => {
      // Validate input
      const validation = CreateInviteSchema.safeParse({ email, role })
      if (!validation.success) {
        const errorMessage = `Invalid invite data: ${validation.error.issues.map(i => i.message).join(', ')}`
        logger.error('Send invite validation failed', { workspaceSlug, email, role, errors: validation.error.issues })
        throw new Error(errorMessage)
      }

      logger.info('Sending workspace invite', { workspaceSlug, email, role })

      const response = await fetch(`/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/invites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validation.data),
      })

      if (!response.ok) {
        const errorData = await response.json()

        // ✅ NEW: Handle specific status codes with better error messages
        if (response.status === 409) {
          // Conflict - user already invited
          const conflictMessage = errorData.error || "This user has already been invited to this workspace."
          logger.error('Send invite failed - user already invited', {
            workspaceSlug,
            email,
            role,
            status: response.status,
            error: errorData
          })
          throw new Error(`409: ${conflictMessage}`)
        }

        if (response.status === 400) {
          // Bad request - usually validation errors
          const validationMessage = errorData.error || "Invalid email address or request data."
          logger.error('Send invite failed - validation error', {
            workspaceSlug,
            email,
            role,
            status: response.status,
            error: errorData
          })
          throw new Error(`400: ${validationMessage}`)
        }

        if (response.status === 404) {
          // Not found - workspace or user doesn't exist
          const notFoundMessage = errorData.error || "Workspace not found or user account doesn't exist."
          logger.error('Send invite failed - not found', {
            workspaceSlug,
            email,
            role,
            status: response.status,
            error: errorData
          })
          throw new Error(`404: ${notFoundMessage}`)
        }

        // Generic error for other status codes
        const errorMessage = errorData.error || 'Failed to send invite'
        logger.error('Send invite failed', { workspaceSlug, email, role, status: response.status, error: errorData })
        throw new Error(`${response.status}: ${errorMessage}`)
      }

      const result = await response.json()
      const data = handleApiResponse(result)

      logger.success('Workspace invite sent successfully', { workspaceSlug, email, role, inviteId: data.invite?.id })

      return data
    },

    onSuccess: (data, variables) => {
      toast.success("Invite sent successfully!", {
        description: `Invitation sent to ${variables.email}`,
        duration: 4000,
      })

      // Invalidate and refetch invites
      queryClient.invalidateQueries({ queryKey: ['workspace-invites', variables.workspaceSlug] })
    },

    onError: (error, variables) => {
      // ✅ UPDATED: Don't show toast for handled errors (409, etc.)
      // The dialog will handle displaying these errors in the form
      if (!error.message.includes('409:') &&
          !error.message.includes('400:') &&
          !error.message.includes('404:')) {
        toast.error("Failed to send invite", {
          description: error.message,
          duration: 4000,
        })
      }

      logger.error('Send invite mutation failed', {
        workspaceSlug: variables.workspaceSlug,
        email: variables.email,
        error: error.message
      })
    }
  })

  // Mutation to cancel invite
  const cancelInviteMutation = useMutation<{ message: string }, Error, CancelInviteRequest>({
    mutationFn: async ({ inviteId }: CancelInviteRequest): Promise<{ message: string }> => {
      logger.info('Canceling workspace invite', { inviteId })

      const response = await fetch(`/api/core/workspaces/invites/${inviteId}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to cancel invite'
        logger.error('Cancel invite failed', { inviteId, status: response.status, error: errorData })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse(result)

      logger.success('Workspace invite canceled successfully', { inviteId })

      return data
    },

    onSuccess: (data, variables) => {
      toast.success("Invite canceled", {
        description: "The invitation has been canceled",
        duration: 4000,
      })

      // Remove from workspace invites cache
      queryClient.setQueryData<WorkspaceInvite[]>(['workspace-invites', workspaceSlug], (oldInvites) => {
        if (!oldInvites) return oldInvites
        return oldInvites.filter(invite => invite.id !== variables.inviteId)
      })

      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ['workspace-invites'] })
      queryClient.invalidateQueries({ queryKey: ['received-invites'] })
      // Also invalidate workspace dashboard queries (used by ViewWorkspaceMembersDialog)
      queryClient.invalidateQueries({ queryKey: ['workspace-dashboard', workspaceSlug] })
    },

    onError: (error, variables) => {
      logger.error('Cancel invite failed', { error: error.message, inviteId: variables.inviteId })
      toast.error("Failed to cancel invite", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  // Mutation to resend invite - UPDATED to use consolidated route
  const resendInviteMutation = useMutation<ResendInviteResponse, Error, ResendInviteRequest>({
    mutationFn: async ({ inviteId }: ResendInviteRequest): Promise<ResendInviteResponse> => {
      logger.info('Resending workspace invite', { inviteId })

      // Updated to use POST with action instead of dedicated resend endpoint
      const response = await fetch(`/api/core/workspaces/invites/${inviteId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'resend' }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to resend invite'
        logger.error('Resend invite failed', { inviteId, status: response.status, error: errorData })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      let data = handleApiResponse(result)

      // Transform new response format to match expected interface
      if (data.email && data.expiresAt && !data.invite) {
        data = {
          message: data.message || 'Invite resent successfully',
          invite: {
            id: inviteId,
            email: data.email,
            expiresAt: data.expiresAt,
            // Keep other fields from cache if needed
          }
        }
      }

      logger.success('Workspace invite resent successfully', { inviteId })

      return data
    },

    onSuccess: (data, variables) => {
      toast.success("Invite resent", {
        description: "The invitation has been resent",
        duration: 4000,
      })

      // Update workspace invites cache with updated invite
      queryClient.setQueryData<WorkspaceInvite[]>(['workspace-invites', workspaceSlug], (oldInvites) => {
        if (!oldInvites) return oldInvites
        return oldInvites.map(invite =>
          invite.id === variables.inviteId ? { ...invite, ...data.invite } : invite
        )
      })

      // Invalidate to ensure fresh data
      queryClient.invalidateQueries({ queryKey: ['workspace-invites', workspaceSlug] })
      // Also invalidate workspace dashboard queries (used by ViewWorkspaceMembersDialog)
      queryClient.invalidateQueries({ queryKey: ['workspace-dashboard', workspaceSlug] })
    },

    onError: (error, variables) => {
      logger.error('Resend invite failed', { error: error.message, inviteId: variables.inviteId })
      toast.error("Failed to resend invite", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  return {
    // Data
    workspaceInvites: workspaceInvitesQuery.data || [],
    isLoading: workspaceInvitesQuery.isLoading,
    error: workspaceInvitesQuery.error,

    // Actions
    sendInvite: sendInviteMutation.mutateAsync,
    cancelInvite: cancelInviteMutation.mutateAsync,
    resendInvite: resendInviteMutation.mutateAsync,

    // Loading states
    isSending: sendInviteMutation.isPending,
    isCanceling: cancelInviteMutation.isPending,
    isResending: resendInviteMutation.isPending,

    // Convenience method for mutation functions
    sendInviteMutation,
    cancelInviteMutation,
    resendInviteMutation,
  }
}

// Hook for managing received invites (user view)
export function useReceivedInvites() {
  const queryClient = useQueryClient()

  // Query to fetch received invites - UPDATED to use consolidated route
  const receivedInvitesQuery = useQuery<ReceivedInvite[]>({
    queryKey: ['received-invites'],
    queryFn: async (): Promise<ReceivedInvite[]> => {
      logger.info('Fetching received invites')

      // Updated to use consolidated invites route for user's received invites
      const response = await fetch('/api/core/workspaces/invites')

      if (!response.ok) {
        const errorMessage = `Failed to fetch received invites: ${response.status} ${response.statusText}`
        logger.error(errorMessage, { status: response.status })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const invites = handleApiResponse(result)

      logger.success('Received invites fetched successfully', { inviteCount: Array.isArray(invites) ? invites.length : 0 })

      return Array.isArray(invites) ? invites : []
    },
    staleTime: 30 * 1000, // 30 seconds (notifications should be fresh)
    retry: 2,
  })

  // Mutation to accept invite - UPDATED to use consolidated route
  const acceptInviteMutation = useMutation<AcceptInviteResponse, Error, AcceptInviteRequest>({
    mutationFn: async ({ inviteId }: AcceptInviteRequest): Promise<AcceptInviteResponse> => {
      logger.info('Accepting workspace invite', { inviteId })

      // Updated to use PATCH instead of POST to /accept endpoint
      const response = await fetch(`/api/core/workspaces/invites/${inviteId}`, {
        method: 'PATCH',
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to accept invite'
        logger.error('Accept invite failed', { inviteId, status: response.status, error: errorData })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse(result)

      logger.success('Workspace invite accepted successfully', { inviteId, workspaceSlug: data.workspace?.slug })

      return data
    },

    onSuccess: (data, variables) => {
      toast.success("Invite accepted!", {
        description: `You are now a member of ${data.workspace.name}`,
        duration: 4000,
      })

      // Remove from received invites cache
      queryClient.setQueryData<ReceivedInvite[]>(['received-invites'], (oldInvites) => {
        if (!oldInvites) return oldInvites
        return oldInvites.filter(invite => invite.id !== variables.inviteId)
      })

      // Invalidate workspace-related queries to reflect new membership
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
      queryClient.invalidateQueries({ queryKey: ['workspace', data.workspace.slug] })
      queryClient.invalidateQueries({ queryKey: ['received-invites'] })
      // Also invalidate workspace dashboard queries to update member count
      queryClient.invalidateQueries({ queryKey: ['workspace-dashboard', data.workspace.slug] })
    },

    onError: (error, variables) => {
      logger.error('Accept invite failed', { error: error.message, inviteId: variables.inviteId })
      toast.error("Failed to accept invite", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  // Mutation to decline invite
  const declineInviteMutation = useMutation<{ message: string }, Error, CancelInviteRequest>({
    mutationFn: async ({ inviteId }: CancelInviteRequest): Promise<{ message: string }> => {
      logger.info('Declining workspace invite', { inviteId })

      const response = await fetch(`/api/core/workspaces/invites/${inviteId}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to decline invite'
        logger.error('Decline invite failed', { inviteId, status: response.status, error: errorData })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse(result)

      logger.success('Workspace invite declined successfully', { inviteId })

      return data
    },

    onSuccess: (data, variables) => {
      toast.success("Invite declined", {
        description: "The invitation has been declined",
        duration: 4000,
      })

      // Remove from received invites cache
      queryClient.setQueryData<ReceivedInvite[]>(['received-invites'], (oldInvites) => {
        if (!oldInvites) return oldInvites
        return oldInvites.filter(invite => invite.id !== variables.inviteId)
      })

      // Invalidate to ensure fresh data
      queryClient.invalidateQueries({ queryKey: ['received-invites'] })
      // Also invalidate workspace dashboard queries in case user had access to view the workspace
      queryClient.invalidateQueries({ queryKey: ['workspace-dashboard'] })
    },

    onError: (error, variables) => {
      logger.error('Decline invite failed', { error: error.message, inviteId: variables.inviteId })
      toast.error("Failed to decline invite", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  return {
    // Data
    receivedInvites: receivedInvitesQuery.data || [],
    isLoading: receivedInvitesQuery.isLoading,
    error: receivedInvitesQuery.error,
    hasInvites: (receivedInvitesQuery.data?.length || 0) > 0,
    inviteCount: receivedInvitesQuery.data?.length || 0,

    // Actions
    acceptInvite: acceptInviteMutation.mutateAsync,
    declineInvite: declineInviteMutation.mutateAsync,

    // Loading states
    isAccepting: acceptInviteMutation.isPending,
    isDeclining: declineInviteMutation.isPending,

    // Convenience methods
    acceptInviteMutation,
    declineInviteMutation,

    // Refetch function for manual refresh
    refetch: receivedInvitesQuery.refetch,
  }
}
