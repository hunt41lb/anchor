// @/hooks/core/workspaces/use-workspace-members.ts

"use client"

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { logger } from '@/utils/logging/logger'
import type { WorkspaceRole } from '@prisma/client'

// Request types
interface UpdateMemberRoleRequest {
  workspaceSlug: string
  memberId: string
  role: WorkspaceRole
}

interface RemoveMemberRequest {
  workspaceSlug: string
  memberId: string
}

interface BulkRemoveMembersRequest {
  workspaceSlug: string
  memberIds: string[]
}

// Response types
interface MemberResponse {
  id: string
  userId: string
  name: string | null
  email: string | null
  role: WorkspaceRole
  updatedAt?: string
}

interface UpdateMemberRoleResponse {
  message: string
  member: MemberResponse
  workspaceName: string
}

interface RemoveMemberResponse {
  message: string
  removedMember: MemberResponse
  workspaceName: string
}

interface BulkRemoveMembersResponse {
  message: string
  removedCount: number
  removedMembers: MemberResponse[]
  workspaceName: string
}

// Hook for managing workspace members - REMOVED unused parameter
export function useWorkspaceMembers() {
  const queryClient = useQueryClient()

  // Mutation to update member role
  const updateMemberRoleMutation = useMutation<UpdateMemberRoleResponse, Error, UpdateMemberRoleRequest>({
    mutationFn: async (request: UpdateMemberRoleRequest): Promise<UpdateMemberRoleResponse> => {
      if (!request.workspaceSlug) {
        throw new Error('Workspace slug is required')
      }

      logger.info('Updating member role', {
        workspaceSlug: request.workspaceSlug,
        memberId: request.memberId,
        role: request.role
      })

      const response = await fetch(`/api/core/workspaces/${encodeURIComponent(request.workspaceSlug)}/members/${encodeURIComponent(request.memberId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: request.role }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to update member role'
        logger.error('Update member role failed', {
          workspaceSlug: request.workspaceSlug,
          memberId: request.memberId,
          role: request.role,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      logger.success('Member role updated successfully', {
        workspaceSlug: request.workspaceSlug,
        memberId: request.memberId,
        oldRole: request.role,
        newRole: result.member.role
      })

      return result
    },

    onSuccess: (data, variables) => {
      toast.success("Role updated successfully", {
        description: `${data.member.name || data.member.email} is now ${data.member.role.toLowerCase()}`,
        duration: 4000,
      })

      // Invalidate workspace data to refresh member list
      queryClient.invalidateQueries({ queryKey: ['workspace', variables.workspaceSlug] })
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },

    onError: (error, variables) => {
      logger.error('Update member role failed', {
        error: error.message,
        workspaceSlug: variables.workspaceSlug,
        memberId: variables.memberId,
        role: variables.role
      })
      toast.error("Failed to update role", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  // Mutation to remove individual member
  const removeMemberMutation = useMutation<RemoveMemberResponse, Error, RemoveMemberRequest>({
    mutationFn: async (request: RemoveMemberRequest): Promise<RemoveMemberResponse> => {
      if (!request.workspaceSlug) {
        throw new Error('Workspace slug is required')
      }

      logger.info('Removing member', {
        workspaceSlug: request.workspaceSlug,
        memberId: request.memberId
      })

      const response = await fetch(`/api/core/workspaces/${encodeURIComponent(request.workspaceSlug)}/members/${encodeURIComponent(request.memberId)}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to remove member'
        logger.error('Remove member failed', {
          workspaceSlug: request.workspaceSlug,
          memberId: request.memberId,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      logger.success('Member removed successfully', {
        workspaceSlug: request.workspaceSlug,
        memberId: request.memberId,
        memberEmail: result.removedMember.email
      })

      return result
    },

    onSuccess: (data, variables) => {
      toast.success("Member removed", {
        description: `${data.removedMember.name || data.removedMember.email} has been removed from ${data.workspaceName}`,
        duration: 4000,
      })

      // Invalidate workspace data to refresh member list
      queryClient.invalidateQueries({ queryKey: ['workspace', variables.workspaceSlug] })
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },

    onError: (error, variables) => {
      logger.error('Remove member failed', {
        error: error.message,
        workspaceSlug: variables.workspaceSlug,
        memberId: variables.memberId
      })
      toast.error("Failed to remove member", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  // Mutation to bulk remove members
  const bulkRemoveMembersMutation = useMutation<BulkRemoveMembersResponse, Error, BulkRemoveMembersRequest>({
    mutationFn: async (request: BulkRemoveMembersRequest): Promise<BulkRemoveMembersResponse> => {
      if (!request.workspaceSlug) {
        throw new Error('Workspace slug is required')
      }

      if (!request.memberIds.length) {
        throw new Error('At least one member ID is required')
      }

      logger.info('Bulk removing members', {
        workspaceSlug: request.workspaceSlug,
        memberCount: request.memberIds.length
      })

      const response = await fetch(`/api/core/workspaces/${encodeURIComponent(request.workspaceSlug)}/members`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberIds: request.memberIds }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || 'Failed to remove members'
        logger.error('Bulk remove members failed', {
          workspaceSlug: request.workspaceSlug,
          memberIds: request.memberIds,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      logger.success('Members removed successfully', {
        workspaceSlug: request.workspaceSlug,
        removedCount: result.removedCount
      })

      return result
    },

    onSuccess: (data, variables) => {
      const memberText = data.removedCount === 1 ? 'member' : 'members'
      toast.success(`${data.removedCount} ${memberText} removed`, {
        description: `Successfully removed from ${data.workspaceName}`,
        duration: 4000,
      })

      // Invalidate workspace data to refresh member list
      queryClient.invalidateQueries({ queryKey: ['workspace', variables.workspaceSlug] })
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },

    onError: (error, variables) => {
      logger.error('Bulk remove members failed', {
        error: error.message,
        workspaceSlug: variables.workspaceSlug,
        memberIds: variables.memberIds
      })
      toast.error("Failed to remove members", {
        description: error.message,
        duration: 4000,
      })
    },
  })

  return {
    // Actions
    updateMemberRole: updateMemberRoleMutation.mutateAsync,
    removeMember: removeMemberMutation.mutateAsync,
    bulkRemoveMembers: bulkRemoveMembersMutation.mutateAsync,

    // Loading states
    isUpdatingRole: updateMemberRoleMutation.isPending,
    isRemovingMember: removeMemberMutation.isPending,
    isBulkRemoving: bulkRemoveMembersMutation.isPending,

    // Error states
    updateRoleError: updateMemberRoleMutation.error,
    removeMemberError: removeMemberMutation.error,
    bulkRemoveError: bulkRemoveMembersMutation.error,

    // Mutation objects (for advanced use)
    updateMemberRoleMutation,
    removeMemberMutation,
    bulkRemoveMembersMutation,

    // Utility functions
    reset: () => {
      updateMemberRoleMutation.reset()
      removeMemberMutation.reset()
      bulkRemoveMembersMutation.reset()
    },

    // Combined loading state
    isLoading: updateMemberRoleMutation.isPending ||
               removeMemberMutation.isPending ||
               bulkRemoveMembersMutation.isPending,
  }
}

// Convenience hook for single workspace member operations
export function useWorkspaceMember(workspaceSlug: string, memberId: string) {
  const workspaceMembers = useWorkspaceMembers()

  const updateRole = async (role: WorkspaceRole) => {
    return workspaceMembers.updateMemberRole({
      workspaceSlug,
      memberId,
      role
    })
  }

  const removeMember = async () => {
    return workspaceMembers.removeMember({
      workspaceSlug,
      memberId
    })
  }

  return {
    updateRole,
    removeMember,

    isUpdatingRole: workspaceMembers.isUpdatingRole,
    isRemoving: workspaceMembers.isRemovingMember,

    updateRoleError: workspaceMembers.updateRoleError,
    removeError: workspaceMembers.removeMemberError,
  }
}
