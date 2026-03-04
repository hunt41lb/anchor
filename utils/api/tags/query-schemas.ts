// @/utils/api/tags/query-schemas.ts

import { z } from 'zod'
import { TAG_VALIDATION_CONSTRAINTS, TAG_VALUES } from '@/schemas/tag'

// =====================================
// API Query Parameter Schemas
// =====================================

/**
 * Schema for listing tags with filters and pagination
 */
export const TagsQuerySchema = z.object({
  // Filtering options
  parentId: z.string().optional(),
  depth: z.coerce.number().min(0).max(TAG_VALIDATION_CONSTRAINTS.tag.maxDepth).optional(),
  includeUsage: z.coerce.boolean().default(false),

  // Ordering options
  orderBy: z.enum(['position', 'name', 'createdAt', 'usage']).default('position'),
  order: z.enum(['asc', 'desc']).default('asc'),

  // Pagination
  limit: z.coerce.number().min(1).max(100).default(50),
  offset: z.coerce.number().min(0).default(0),

  // Performance optimization: lightweight mode for faster loading
  lightweight: z.coerce.boolean().default(false),
})

/**
 * Schema for getting single tag details
 */
export const TagDetailQuerySchema = z.object({
  includeUsage: z.coerce.boolean().default(false),
  includeChildren: z.coerce.boolean().default(true),
  includeParent: z.coerce.boolean().default(true),
  usageEntityType: z.enum(TAG_VALUES.entityTypes).optional(),
})

/**
 * Schema for bulk tag operations
 */
export const BulkTagOperationSchema = z.object({
  tagIds: z.array(z.string().cuid()).min(1).max(100),
  operation: z.enum(['delete', 'move', 'update']),
  data: z.object({
    parentId: z.string().cuid().nullable().optional(),
    color: z.string().optional(),
    isDefault: z.boolean().optional(),
  }).optional(),
  options: z.object({
    handleChildren: z.enum(['move', 'delete', 'orphan']).default('move'),
    validatePermissions: z.boolean().default(true),
  }).optional(),
})

/**
 * Schema for tag search/filter
 */
export const TagSearchSchema = z.object({
  query: z.string().min(1).max(100).optional(),
  entityType: z.enum(TAG_VALUES.entityTypes).optional(),
  hasChildren: z.boolean().optional(),
  isDefault: z.boolean().optional(),
  minUsageCount: z.coerce.number().min(0).optional(),
  maxDepth: z.coerce.number().min(0).max(TAG_VALIDATION_CONSTRAINTS.tag.maxDepth).optional(),
})

// =====================================
// Type Exports
// =====================================

export type TagsQuery = z.infer<typeof TagsQuerySchema>
export type TagDetailQuery = z.infer<typeof TagDetailQuerySchema>
export type BulkTagOperation = z.infer<typeof BulkTagOperationSchema>
export type TagSearch = z.infer<typeof TagSearchSchema>