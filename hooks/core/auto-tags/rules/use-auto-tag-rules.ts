// @/hooks/core/auto-tags/rules/use-auto-tag-rules.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { logger } from '@/utils/logging/logger'
import {
  type CreateAutoTagRule,
  type AutoTagRuleFilter
} from '@/schemas/auto-tag-rules'
import { useMemo } from 'react'

// =====================================
// Types
// =====================================

export interface AutoTagRule {
  id: string
  name: string
  description: string | null
  type: 'DOMAIN' | 'SUBDOMAIN' | 'FULL_DOMAIN' | 'URL_PATTERN' | 'KEYWORD'
  pattern: string
  matchType: 'EXACT' | 'CONTAINS' | 'STARTS_WITH' | 'ENDS_WITH' | 'REGEX'
  patterns: {
    patterns: string[]
    caseSensitive: boolean
    exactMatch: boolean
  }
  isActive: boolean
  priority: number
  autoCreateTag: boolean
  appliedCount: number
  lastAppliedAt: string | null
  workspaceId: string
  workspaceSlug: string
  createdAt: string
  updatedAt: string
  tag: {
    id: string
    slug: string
    name: string
    color: string
    isDefault: boolean
  } | null
  additionalTags: Array<{
    id: string
    slug: string
    name: string
    color: string
  }>
}

export interface AutoTagRulesListResponse {
  success: boolean
  data: AutoTagRule[]
  pagination: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export interface CreateAutoTagRuleRequest {
  workspaceSlug: string
  rule: CreateAutoTagRule
}

export interface AutoTagRulesQueryOptions {
  workspaceSlug: string
  filters?: AutoTagRuleFilter
  page?: number
  limit?: number
}

// =====================================
// Query Key Factory
// =====================================

export const autoTagRuleQueryKeys = {
  all: ['auto-tag-rules'] as const,
  workspace: (workspaceSlug: string) => ['auto-tag-rules', workspaceSlug] as const,
  list: (workspaceSlug: string, options?: Partial<AutoTagRulesQueryOptions>) =>
    ['auto-tag-rules', workspaceSlug, 'list', options] as const,
  detail: (workspaceSlug: string, ruleId: string) =>
    ['auto-tag-rules', workspaceSlug, 'detail', ruleId] as const,
  preview: (workspaceSlug: string, url: string) =>
    ['auto-tag-rules', workspaceSlug, 'preview', url] as const,
}

// =====================================
// Helper Functions
// =====================================

function buildAutoTagRulesQueryParams(options: Partial<AutoTagRulesQueryOptions>): URLSearchParams {
  const params = new URLSearchParams()

  if (options.filters?.type) params.set('type', options.filters.type)
  if (options.filters?.isActive !== undefined) params.set('isActive', options.filters.isActive.toString())
  if (options.filters?.tagId) params.set('tagId', options.filters.tagId)
  if (options.filters?.tagSlug) params.set('tagSlug', options.filters.tagSlug)
  if (options.page) params.set('page', options.page.toString())
  if (options.limit) params.set('limit', options.limit.toString())

  return params
}

// =====================================
// API Functions
// =====================================

async function fetchAutoTagRules(
  workspaceSlug: string,
  options?: Partial<AutoTagRulesQueryOptions>
): Promise<AutoTagRulesListResponse> {
  const params = options ? buildAutoTagRulesQueryParams(options) : new URLSearchParams()
  const url = `/api/core/workspaces/${workspaceSlug}/auto-tag/rules${params.toString() ? `?${params}` : ''}`

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to fetch auto-tag rules' }))
    throw new Error(error.error || 'Failed to fetch auto-tag rules')
  }

  return response.json()
}

async function createAutoTagRule(
  workspaceSlug: string,
  rule: CreateAutoTagRule
): Promise<{ success: boolean; message: string; data: AutoTagRule }> {
  const response = await fetch(`/api/core/workspaces/${workspaceSlug}/auto-tag/rules`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(rule),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to create auto-tag rule' }))
    throw new Error(error.error || 'Failed to create auto-tag rule')
  }

  return response.json()
}

// =====================================
// Query Hooks
// =====================================

/**
 * Hook to fetch auto-tag rules for a workspace
 */
export function useAutoTagRules(
  workspaceSlug: string,
  options?: Partial<AutoTagRulesQueryOptions>
) {
  return useQuery({
    queryKey: autoTagRuleQueryKeys.list(workspaceSlug, options),
    queryFn: () => fetchAutoTagRules(workspaceSlug, options),
    enabled: !!workspaceSlug,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
  })
}

/**
 * Hook to fetch active auto-tag rules
 */
export function useActiveAutoTagRules(workspaceSlug: string) {
  return useAutoTagRules(workspaceSlug, {
    filters: { isActive: true },
    limit: 100,
  })
}

/**
 * Hook to fetch auto-tag rules by type
 */
export function useAutoTagRulesByType(
  workspaceSlug: string,
  type: AutoTagRule['type']
) {
  return useAutoTagRules(workspaceSlug, {
    filters: { type },
    limit: 100,
  })
}

/**
 * Hook to fetch auto-tag rules for a specific tag
 */
export function useAutoTagRulesForTag(
  workspaceSlug: string,
  tagSlug: string
) {
  return useAutoTagRules(workspaceSlug, {
    filters: { tagSlug },
    limit: 50,
  })
}

// =====================================
// Mutation Hooks
// =====================================

/**
 * Hook to create a new auto-tag rule
 */
export function useCreateAutoTagRule() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ workspaceSlug, rule }: CreateAutoTagRuleRequest) =>
      createAutoTagRule(workspaceSlug, rule),
    onSuccess: (data, variables) => {
      // Invalidate and refetch auto-tag rules queries
      queryClient.invalidateQueries({
        queryKey: autoTagRuleQueryKeys.workspace(variables.workspaceSlug),
      })

      toast.success(data.message || 'Auto-tag rule created successfully!')

      logger.info('Auto-tag rule created', {
        ruleId: data.data.id,
        ruleName: data.data.name,
        workspaceSlug: variables.workspaceSlug,
      })
    },
    onError: (error, variables) => {
      toast.error(error.message || 'Failed to create auto-tag rule')

      logger.error('Failed to create auto-tag rule', {
        error: error.message,
        workspaceSlug: variables.workspaceSlug,
      })
    },
  })
}

// =====================================
// Computed Values Hooks
// =====================================

/**
 * Hook to get auto-tag rule statistics
 */
export function useAutoTagRuleStats(workspaceSlug: string) {
  const { data: allRules } = useAutoTagRules(workspaceSlug, { limit: 1000 })

  return useMemo(() => {
    if (!allRules?.data) {
      return {
        total: 0,
        active: 0,
        inactive: 0,
        byType: {
          domain: 0,
          subdomain: 0,
          fullDomain: 0,
          urlPattern: 0,
          keyword: 0,
        },
      }
    }

    const rules = allRules.data
    const active = rules.filter(r => r.isActive).length

    return {
      total: rules.length,
      active,
      inactive: rules.length - active,
      byType: {
        domain: rules.filter(r => r.type === 'DOMAIN').length,
        subdomain: rules.filter(r => r.type === 'SUBDOMAIN').length,
        fullDomain: rules.filter(r => r.type === 'FULL_DOMAIN').length,
        urlPattern: rules.filter(r => r.type === 'URL_PATTERN').length,
        keyword: rules.filter(r => r.type === 'KEYWORD').length,
      },
    }
  }, [allRules])
}
