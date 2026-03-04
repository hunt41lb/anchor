// @/hooks/core/tags/use-tag-auto-tag-rules.ts

"use client"

import { useQuery } from '@tanstack/react-query'
import { logger } from '@/utils/logging/logger'
import { tagQueryKeys } from './'

// =====================================
// Types
// =====================================

export interface AutoTagRuleInfo {
  id: string
  name: string
  type: string
  isActive: boolean
}

export interface TagAutoTagRulesResponse {
  tag: {
    id: string
    slug: string
    name: string
  }
  autoTagRules: AutoTagRuleInfo[]
  hasAutoTagRules: boolean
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
// Main Hook
// =====================================

export function useTagAutoTagRules(
  workspaceSlug: string,
  tagSlug: string,
  enabled: boolean = true
) {
  // Query to fetch AutoTagRules associated with this tag
  return useQuery<TagAutoTagRulesResponse>({
    queryKey: [...tagQueryKeys.detail(workspaceSlug, tagSlug), 'auto-tag-rules'],
    queryFn: async (): Promise<TagAutoTagRulesResponse> => {
      if (!workspaceSlug || !tagSlug) {
        throw new Error('Workspace slug and tag slug are required')
      }

      logger.info('Fetching tag AutoTagRules', {
        workspaceSlug,
        tagSlug
      })

      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tags/${encodeURIComponent(tagSlug)}/auto-tag-rules`
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || `Failed to fetch tag AutoTagRules: ${response.status}`
        logger.error('Fetch tag AutoTagRules failed', {
          workspaceSlug,
          tagSlug,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()
      const data = handleApiResponse<TagAutoTagRulesResponse>(result)

      logger.success('Tag AutoTagRules fetched successfully', {
        workspaceSlug,
        tagSlug,
        tagId: data.tag.id,
        rulesCount: data.autoTagRules.length,
        hasRules: data.hasAutoTagRules
      })

      return data
    },
    enabled: enabled && Boolean(workspaceSlug) && Boolean(tagSlug)
  })
}