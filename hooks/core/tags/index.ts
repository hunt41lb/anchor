// @/hooks/core/tags/index.ts

export {
  useTags,
  useTopLevelTags,
  useChildTags,
  useAllTags,
  tagQueryKeys,
  type Tag,
  type TagsQueryOptions
} from './use-tags'

export {
  useTag,
  useTagWithUsage,
  useTagMinimal,
  type TagDetail,
  type TagDetailResponse
} from './use-tag'

export {
  useTagAutoTagRules,
  type AutoTagRuleInfo,
  type TagAutoTagRulesResponse
} from './use-tag-auto-tag-rules'

export {
  useTagHierarchy,
  useTagPath,
  useTagParentOptions,
  useTagsByDepthLevel,
  useFlattenedTagHierarchy,
  type HierarchicalTag,
  type TagTreeResponse
} from './use-tag-hierarchy'

export {
  useEntityTags,
  useBulkTagOperations,
  useTagStats,
  tagUsageQueryKeys,
  type TagUsage,
  type EntityTagsResponse
} from './use-tag-usage'

export {
  useTagByPath,
  type TagByPathResponse
} from './use-tag-by-path'

// =====================================
// Performance-Optimized Hooks
// =====================================

export {
  useLightweightTags,
  useSidebarTags,
  useTopLevelLightweightTags,
  useChildLightweightTags,
  lightweightTagQueryKeys,
  type LightweightTagsResponse,
  type LightweightTagsQueryOptions
} from './use-lightweight-tags'

export {
  useProgressiveTags,
  useProgressiveSidebarTags,
  useProgressiveTagSelection,
  type ProgressiveTagsOptions,
  type ProgressiveTagsState
} from './use-progressive-tags'

export {
  useLightweightHierarchy,
  useSidebarTagHierarchy,
  useFullLightweightHierarchy,
  useLightweightTagOptions,
  type LightweightHierarchicalTag,
  type LightweightHierarchyState
} from './use-lightweight-hierarchy'

export {
  useVisibleTags,
  type UseVisibleTagsOptions,
  type UseVisibleTagsReturn,
} from './use-visible-tags'

// =====================================
// Tag Mutation Hooks
// =====================================

export {
  useMoveTag,
  type MoveTagParams,
  type MoveTagResponse,
  type MoveTagBody
} from './use-move-tag'

export {
  useReorderTags,
  type ReorderTagsParams,
  type ReorderTagsResponse
} from './use-reorder-tags'
