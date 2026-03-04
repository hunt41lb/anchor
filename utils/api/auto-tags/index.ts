// @/utils/api/auto-tags/index.ts

/**
 * Auto-tagging utilities for bookmark management
 * Provides automatic tag generation based on URLs
 */

// =====================================
// Engine Exports
// =====================================

// V2 Engine with multi-parent support
export {
  autoTagBookmarkV2,
  applyAutoTagsToBookmarkV2,
  previewAutoTags,
  getOrCreateAutoTagSettings as getOrCreateAutoTagSettingsV2,
  getTagParents,
  getTagChildren,
} from "./engine-v2";

// =====================================
// Operations Exports
// =====================================

export {
  // Settings operations
  getAutoTagSettings,
  createAutoTagSettings,
  updateAutoTagSettings,
  deleteAutoTagSettings,
  
  // Statistics
  getAutoTagStats,
  
  // Bulk operations
  retagAllBookmarks,
  removeAllAutoTags,
  
  // Domain/subdomain management
  addIgnoredDomain,
  removeIgnoredDomain,
  addIgnoredSubdomain,
  removeIgnoredSubdomain,
} from "./operations";

// =====================================
// Validators Exports
// =====================================

export {
  // Input validators
  validateCreateAutoTagSettings,
  validateUpdateAutoTagSettings,
  validateAddIgnoredDomain,
  validateAddIgnoredSubdomain,
  validateUrlForAutoTagging,
  validateBatchSize,
  
  // Permission validators
  canModifyAutoTagSettings,
  canBulkRetag,
  canRemoveAutoTags,
  
  // Business logic validators
  validateSettingsConfiguration,
  shouldAutoTagUrl,
} from "./validators";

// =====================================
// Type Exports
// =====================================

export type {
  // Core types
  AutoTagResult,
  AutoTagOptions,
  TagToCreate,
  AutoTagPreview,
  AutoTagStats,
  BulkRetagResult,
  RemoveAutoTagsResult,
  
  // Settings types
  AutoTagSettingsWithWorkspace,
  DomainAnalysis,
  
  // API response types
  AutoTagSettingsResponse,
  AutoTagPreviewResponse,
  BulkOperationResponse,
  
  // UI types
  AutoTagSettingsFormData,
  TagPreviewItem,
  IgnoredItem,
  
  // Hook types
  AutoTagSettingsState,
  AutoTagPreviewState,
  
  // Extended types
  BookmarkWithAutoTags,
  TagWithUsage,
} from "./types";
