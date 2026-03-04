// @/hooks/core/auto-tags/rules/index.ts

// Export all hooks from use-auto-tag-rules.ts
export {
  useAutoTagRules,
  useActiveAutoTagRules,
  useAutoTagRulesByType,
  useAutoTagRulesForTag,
  useCreateAutoTagRule,
  useAutoTagRuleStats,
  autoTagRuleQueryKeys,
  type AutoTagRule,
  type AutoTagRulesListResponse,
  type CreateAutoTagRuleRequest,
  type AutoTagRulesQueryOptions,
} from './use-auto-tag-rules'

// Export all hooks from use-auto-tag-rule.ts
export {
  useAutoTagRule,
  useUpdateAutoTagRule,
  useDeleteAutoTagRule,
  useToggleAutoTagRuleActive,
  type AutoTagRuleResponse,
  type UpdateAutoTagRuleRequest,
  type DeleteAutoTagRuleRequest,
} from './use-auto-tag-rule'

// Re-export types from schemas for convenience
export type {
  CreateAutoTagRule,
  UpdateAutoTagRule,
  AutoTagRuleFilter,
  AutoTagRulePattern,
} from '@/schemas/auto-tag-rules'