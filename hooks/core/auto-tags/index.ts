// @/hooks/core/auto-tags/index.ts

// Auto-tag settings management
export {
  useAutoTagSettings,
  useAutoTagSettingsWithStats,
  useCreateAutoTagSettings,
  useUpdateAutoTagSettings,
  useDeleteAutoTagSettings,
  autoTagQueryKeys,
  type AutoTagStats,
  type AutoTagSettingsResponse,
  type CreateAutoTagSettingsResponse,
  type UpdateAutoTagSettingsResponse,
  type DeleteAutoTagSettingsResponse,
} from './use-auto-tag-settings'

// Auto-tag preview functionality
export {
  useAutoTagPreview,
  useDebouncedAutoTagPreview,
  useAutoTaggingEnabled,
  autoTagPreviewQueryKeys,
  type UseAutoTagPreviewOptions,
  type AutoTagPreviewResponse,
} from './use-auto-tag-preview'

// Bulk auto-tag operations
export {
  useRetagAllBookmarks,
  useRemoveAllAutoTags,
  useBulkAutoTagOperation,
  type BulkAutoTagOperation,
  type BulkAutoTagRequest,
  type RetagAllResult,
  type RemoveAllResult,
  type BulkAutoTagResponse,
} from './use-auto-tag-bulk'

// Ignored domains/subdomains management
export {
  useIgnoredItems,
  useAddIgnoredDomain,
  useAddIgnoredSubdomain,
  useRemoveIgnoredDomain,
  useRemoveIgnoredSubdomain,
  useAddIgnoredItem,
  useRemoveIgnoredItem,
  ignoredItemsQueryKeys,
  type IgnoredItemType,
  type IgnoredItemsResponse,
  type AddIgnoredItemRequest,
  type RemoveIgnoredItemRequest,
  type AddIgnoredItemResponse,
  type RemoveIgnoredItemResponse,
} from './use-ignored-items'