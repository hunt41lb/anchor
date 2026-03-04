// @/hooks/core/auto-tags/rules/use-auto-tag-rule.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { logger } from '@/utils/logging/logger'
import {
  type UpdateAutoTagRule
} from '@/schemas/auto-tag-rules'
import { 
  autoTagRuleQueryKeys, 
  type AutoTagRule,
  type AutoTagRulesListResponse 
} from './use-auto-tag-rules'

// =====================================
// Types
// =====================================

export interface AutoTagRuleResponse {
  success: boolean
  data: AutoTagRule
}

export interface UpdateAutoTagRuleRequest {
  workspaceSlug: string
  ruleId: string
  updates: UpdateAutoTagRule
}

export interface DeleteAutoTagRuleRequest {
  workspaceSlug: string
  ruleId: string
}

// =====================================
// API Functions
// =====================================

async function fetchAutoTagRule(
  workspaceSlug: string,
  ruleId: string
): Promise<AutoTagRuleResponse> {
  const response = await fetch(`/api/core/workspaces/${workspaceSlug}/auto-tag/rules/${ruleId}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to fetch auto-tag rule' }))
    throw new Error(error.error || 'Failed to fetch auto-tag rule')
  }

  return response.json()
}

async function updateAutoTagRule(
  workspaceSlug: string,
  ruleId: string,
  updates: UpdateAutoTagRule
): Promise<{ success: boolean; message: string; data: AutoTagRule }> {
  const response = await fetch(`/api/core/workspaces/${workspaceSlug}/auto-tag/rules/${ruleId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(updates),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to update auto-tag rule' }))
    throw new Error(error.error || 'Failed to update auto-tag rule')
  }

  return response.json()
}

async function deleteAutoTagRule(
  workspaceSlug: string,
  ruleId: string
): Promise<{ success: boolean; message: string }> {
  const response = await fetch(`/api/core/workspaces/${workspaceSlug}/auto-tag/rules/${ruleId}`, {
    method: 'DELETE',
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to delete auto-tag rule' }))
    throw new Error(error.error || 'Failed to delete auto-tag rule')
  }

  return response.json()
}

// =====================================
// Query Hooks
// =====================================

/**
 * Hook to fetch a single auto-tag rule
 */
export function useAutoTagRule(
  workspaceSlug: string,
  ruleId: string,
  options?: {
    enabled?: boolean
  }
) {
  return useQuery({
    queryKey: autoTagRuleQueryKeys.detail(workspaceSlug, ruleId),
    queryFn: () => fetchAutoTagRule(workspaceSlug, ruleId),
    enabled: !!workspaceSlug && !!ruleId && (options?.enabled !== false),
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
  })
}

// =====================================
// Mutation Hooks
// =====================================

/**
 * Hook to update an auto-tag rule
 */
export function useUpdateAutoTagRule() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ workspaceSlug, ruleId, updates }: UpdateAutoTagRuleRequest) =>
      updateAutoTagRule(workspaceSlug, ruleId, updates),
    onSuccess: (data, variables) => {
      // Invalidate list queries
      queryClient.invalidateQueries({
        queryKey: autoTagRuleQueryKeys.workspace(variables.workspaceSlug),
      })

      // Update the specific rule in cache
      queryClient.setQueryData(
        autoTagRuleQueryKeys.detail(variables.workspaceSlug, variables.ruleId),
        { success: true, data: data.data }
      )

      toast.success(data.message || 'Auto-tag rule updated successfully!')

      logger.info('Auto-tag rule updated', {
        ruleId: variables.ruleId,
        workspaceSlug: variables.workspaceSlug,
      })
    },
    onError: (error, variables) => {
      toast.error(error.message || 'Failed to update auto-tag rule')

      logger.error('Failed to update auto-tag rule', {
        error: error.message,
        ruleId: variables.ruleId,
        workspaceSlug: variables.workspaceSlug,
      })
    },
  })
}

/**
 * Hook to delete an auto-tag rule
 */
export function useDeleteAutoTagRule() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ workspaceSlug, ruleId }: DeleteAutoTagRuleRequest) =>
      deleteAutoTagRule(workspaceSlug, ruleId),
    onMutate: async ({ workspaceSlug, ruleId }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({
        queryKey: autoTagRuleQueryKeys.workspace(workspaceSlug),
      })

      // Snapshot the previous value
      const previousRules = queryClient.getQueryData(
        autoTagRuleQueryKeys.list(workspaceSlug)
      )

      // Optimistically remove the rule from lists
      queryClient.setQueriesData(
        { queryKey: autoTagRuleQueryKeys.workspace(workspaceSlug) },
        (old: AutoTagRulesListResponse | undefined) => {
          if (!old?.data) return old
          return {
            ...old,
            data: old.data.filter((rule: AutoTagRule) => rule.id !== ruleId),
            pagination: old.pagination ? {
              ...old.pagination,
              total: Math.max(0, old.pagination.total - 1)
            } : undefined
          }
        }
      )

      return { previousRules }
    },
    onSuccess: (data, variables) => {
      // Remove the specific rule from cache
      queryClient.removeQueries({
        queryKey: autoTagRuleQueryKeys.detail(variables.workspaceSlug, variables.ruleId),
      })

      // Invalidate workspace queries
      queryClient.invalidateQueries({
        queryKey: autoTagRuleQueryKeys.workspace(variables.workspaceSlug),
      })

      toast.success(data.message || 'Auto-tag rule deleted successfully!')

      logger.info('Auto-tag rule deleted', {
        ruleId: variables.ruleId,
        workspaceSlug: variables.workspaceSlug,
      })
    },
    onError: (error, variables, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      if (context?.previousRules) {
        queryClient.setQueryData(
          autoTagRuleQueryKeys.list(variables.workspaceSlug),
          context.previousRules
        )
      }

      toast.error(error.message || 'Failed to delete auto-tag rule')

      logger.error('Failed to delete auto-tag rule', {
        error: error.message,
        ruleId: variables.ruleId,
        workspaceSlug: variables.workspaceSlug,
      })
    },
  })
}

/**
 * Hook to toggle auto-tag rule active status
 */
export function useToggleAutoTagRuleActive() {
  const updateMutation = useUpdateAutoTagRule()

  return useMutation({
    mutationFn: ({
      workspaceSlug,
      ruleId,
      currentActive
    }: {
      workspaceSlug: string
      ruleId: string
      currentActive: boolean
    }) => {
      return updateMutation.mutateAsync({
        workspaceSlug,
        ruleId,
        updates: { isActive: !currentActive }
      })
    },
    onSuccess: (data, variables) => {
      const newStatus = !variables.currentActive
      toast.success(
        newStatus
          ? 'Auto-tag rule activated'
          : 'Auto-tag rule deactivated'
      )
    },
  })
}
