// @/utils/api/tags/index.ts

/**
 * Tag API Utilities
 * 
 * This module provides helper functions for tag-related operations
 * in the API layer. It includes query helpers, validators, and
 * complex operations like hierarchy management and bulk updates.
 */

// Export all types
export * from './types'

// Export query functions
export {
  getTagBySlug,
  getTagById,
  listTags,
  getNextTagPosition,
  tagSlugExists,
  getTagDescendants,
  getTagAncestors,
} from './queries'

// Export validation functions
export {
  checkCircularReference,
  validateTagHierarchyDepth,
  calculateSubtreeDepth,
  validateTagMove,
  validateTagPermissions,
  canDeleteTags,
  validateBulkTagOperation,
} from './validators'

// Export operation functions
export {
  updateDescendantDepths,
  moveTagToParent,
  deleteTagWithChildren,
  bulkUpdateTags,
  mergeTags,
  getTagAutoTagRules,
} from './operations'

// Export multi-parent relationship functions
export {
  getTagWithRelationships,
  getWorkspaceTagsWithRelationships,
  buildTagHierarchy,
  createTagRelationship,
  removeTagRelationship,
  getTagAncestors as getTagAncestorsV2,
  getTagDescendants as getTagDescendantsV2,
  type TagWithRelationships,
} from './multi-parent-helpers'

// Export query schemas
export {
  TagsQuerySchema,
  TagDetailQuerySchema,
  BulkTagOperationSchema,
  TagSearchSchema,
  type TagsQuery,
  type TagDetailQuery,
  type BulkTagOperation,
  type TagSearch,
} from './query-schemas'