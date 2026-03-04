// @/schemas/tag.ts

import * as z from "zod";

// =====================================
// Validation Constants
// =====================================

export const TAG_VALIDATION_CONSTRAINTS = {
  tag: {
    name: {
      min: 1,
      max: 100,
    },
    slug: {
      min: 1,
      max: 100,
    },
    color: {
      length: 7, // #FFFFFF format
    },
    maxDepth: 2, // 0, 1, 2 = 3 levels
  },
  tagUsage: {
    entityType: {
      max: 50,
    },
  },
} as const;

export const TAG_VALIDATION_MESSAGES = {
  tag: {
    name: {
      required: "Tag name is required",
      min: `Tag name must be at least ${TAG_VALIDATION_CONSTRAINTS.tag.name.min} character`,
      max: `Tag name must not exceed ${TAG_VALIDATION_CONSTRAINTS.tag.name.max} characters`,
    },
    slug: {
      required: "Tag slug is required",
      min: `Slug must be at least ${TAG_VALIDATION_CONSTRAINTS.tag.slug.min} character`,
      max: `Slug must not exceed ${TAG_VALIDATION_CONSTRAINTS.tag.slug.max} characters`,
      invalid: "Slug can only contain lowercase letters, numbers, and hyphens",
      duplicate: "A tag with this slug already exists in this workspace",
    },
    color: {
      required: "Tag color is required",
      invalid: "Color must be a valid hex color code (e.g., #FF5733)",
    },
    depth: {
      maxExceeded: `Tag hierarchy cannot exceed ${TAG_VALIDATION_CONSTRAINTS.tag.maxDepth + 1} levels`,
      invalid: "Tag depth must be a non-negative number",
    },
    parent: {
      notFound: "Parent tag not found",
      invalidWorkspace: "Parent tag must belong to the same workspace",
      selfReference: "A tag cannot be its own parent",
      circularReference: "Circular reference detected in tag hierarchy",
    },
    workspace: {
      required: "Workspace is required",
      notFound: "Workspace not found",
    },
  },
  tagUsage: {
    entityType: {
      required: "Entity type is required",
      max: `Entity type must not exceed ${TAG_VALIDATION_CONSTRAINTS.tagUsage.entityType.max} characters`,
      invalid: "Invalid entity type",
    },
    entityId: {
      required: "Entity ID is required",
      invalid: "Entity ID must be a valid CUID",
    },
    duplicate: "This tag is already assigned to this entity",
  },
} as const;

// =====================================
// Regex Patterns
// =====================================

// Tag slug regex: lowercase letters, numbers, hyphens (similar to workspace slugs)
export const TAG_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Hex color regex: #FFFFFF format
export const HEX_COLOR_REGEX = /^#([A-Fa-f0-9]{6})$/;

// =====================================
// Tag Values
// =====================================

export const TAG_VALUES = {
  entityTypes: ['bookmark', 'document', 'note', 'file'] as const, // Add your entity types
  defaultColors: [
    '#EF4444', // Red
    '#F97316', // Orange
    '#F59E0B', // Amber
    '#EAB308', // Yellow
    '#84CC16', // Lime
    '#22C55E', // Green
    '#10B981', // Emerald
    '#06B6D4', // Cyan
    '#3B82F6', // Blue
    '#6366F1', // Indigo
    '#8B5CF6', // Violet
    '#A855F7', // Purple
    '#EC4899', // Pink
    '#F43F5E', // Rose
  ] as const,
} as const;

// =====================================
// Core Schemas
// =====================================

// Base Tag Schema (for validation)
export const TagSchema = z.object({
  id: z.cuid(),
  slug: z.string()
    .min(TAG_VALIDATION_CONSTRAINTS.tag.slug.min, {
      message: TAG_VALIDATION_MESSAGES.tag.slug.min,
    })
    .max(TAG_VALIDATION_CONSTRAINTS.tag.slug.max, {
      message: TAG_VALIDATION_MESSAGES.tag.slug.max,
    })
    .regex(TAG_SLUG_REGEX, {
      message: TAG_VALIDATION_MESSAGES.tag.slug.invalid,
    }),
  name: z.string()
    .min(TAG_VALIDATION_CONSTRAINTS.tag.name.min, {
      message: TAG_VALIDATION_MESSAGES.tag.name.required,
    })
    .max(TAG_VALIDATION_CONSTRAINTS.tag.name.max, {
      message: TAG_VALIDATION_MESSAGES.tag.name.max,
    }),
  color: z.string()
    .length(TAG_VALIDATION_CONSTRAINTS.tag.color.length, {
      message: TAG_VALIDATION_MESSAGES.tag.color.invalid,
    })
    .regex(HEX_COLOR_REGEX, {
      message: TAG_VALIDATION_MESSAGES.tag.color.invalid,
    }),
  position: z.number().int().min(0),
  depth: z.number()
    .int()
    .min(0, {
      message: TAG_VALIDATION_MESSAGES.tag.depth.invalid,
    })
    .max(TAG_VALIDATION_CONSTRAINTS.tag.maxDepth, {
      message: TAG_VALIDATION_MESSAGES.tag.depth.maxExceeded,
    }),
  isDefault: z.boolean(),
  isAutoCreated: z.boolean(),
  workspaceId: z.cuid(),
  parentId: z.cuid().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// TagUsage Schema
export const TagUsageSchema = z.object({
  id: z.cuid(),
  tagId: z.cuid(),
  entityType: z.enum(TAG_VALUES.entityTypes, {
    message: TAG_VALIDATION_MESSAGES.tagUsage.entityType.invalid,
  }),
  entityId: z.cuid({
    message: TAG_VALIDATION_MESSAGES.tagUsage.entityId.invalid,
  }),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// =====================================
// Operation Schemas
// =====================================

// Create Tag Schema
export const CreateTagSchema = z.object({
  name: z.string()
    .min(TAG_VALIDATION_CONSTRAINTS.tag.name.min, {
      message: TAG_VALIDATION_MESSAGES.tag.name.required,
    })
    .max(TAG_VALIDATION_CONSTRAINTS.tag.name.max, {
      message: TAG_VALIDATION_MESSAGES.tag.name.max,
    }),
  slug: z.string()
    .min(TAG_VALIDATION_CONSTRAINTS.tag.slug.min, {
      message: TAG_VALIDATION_MESSAGES.tag.slug.min,
    })
    .max(TAG_VALIDATION_CONSTRAINTS.tag.slug.max, {
      message: TAG_VALIDATION_MESSAGES.tag.slug.max,
    })
    .regex(TAG_SLUG_REGEX, {
      message: TAG_VALIDATION_MESSAGES.tag.slug.invalid,
    }),
  color: z.string()
    .length(TAG_VALIDATION_CONSTRAINTS.tag.color.length, {
      message: TAG_VALIDATION_MESSAGES.tag.color.invalid,
    })
    .regex(HEX_COLOR_REGEX, {
      message: TAG_VALIDATION_MESSAGES.tag.color.invalid,
    }),
  parentId: z.cuid().optional(),
  position: z.number().int().min(0).default(0),
  isDefault: z.boolean().default(false),
  isAutoCreated: z.boolean().default(false),
});

// Update Tag Schema
export const UpdateTagSchema = z.object({
  name: z.string()
    .min(TAG_VALIDATION_CONSTRAINTS.tag.name.min, {
      message: TAG_VALIDATION_MESSAGES.tag.name.required,
    })
    .max(TAG_VALIDATION_CONSTRAINTS.tag.name.max, {
      message: TAG_VALIDATION_MESSAGES.tag.name.max,
    })
    .optional(),
  slug: z.string()
    .min(TAG_VALIDATION_CONSTRAINTS.tag.slug.min, {
      message: TAG_VALIDATION_MESSAGES.tag.slug.min,
    })
    .max(TAG_VALIDATION_CONSTRAINTS.tag.slug.max, {
      message: TAG_VALIDATION_MESSAGES.tag.slug.max,
    })
    .regex(TAG_SLUG_REGEX, {
      message: TAG_VALIDATION_MESSAGES.tag.slug.invalid,
    })
    .optional(),
  color: z.string()
    .length(TAG_VALIDATION_CONSTRAINTS.tag.color.length, {
      message: TAG_VALIDATION_MESSAGES.tag.color.invalid,
    })
    .regex(HEX_COLOR_REGEX, {
      message: TAG_VALIDATION_MESSAGES.tag.color.invalid,
    })
    .optional(),
  parentId: z.cuid().nullable().optional(), // Legacy single parent
  parentIds: z.array(z.cuid()).optional(), // Multiple parents
  position: z.number().int().min(0).optional(),
  isDefault: z.boolean().optional(),
  isAutoCreated: z.boolean().optional(),
});

// Reorder Tags Schema
export const ReorderTagsSchema = z.object({
  tagOrders: z.array(z.object({
    id: z.cuid(),
    position: z.number().int().min(0),
  })),
});

// =====================================
// Tag Usage Operation Schemas
// =====================================

// Create Tag Usage Schema
export const CreateTagUsageSchema = z.object({
  tagId: z.cuid(),
  entityType: z.enum(TAG_VALUES.entityTypes, {
    message: TAG_VALIDATION_MESSAGES.tagUsage.entityType.invalid,
  }),
  entityId: z.cuid({
    message: TAG_VALIDATION_MESSAGES.tagUsage.entityId.invalid,
  }),
});

// Bulk Tag Assignment Schema
export const BulkTagAssignmentSchema = z.object({
  tagIds: z.array(z.cuid()).min(1, "At least one tag must be specified"),
  entityType: z.enum(TAG_VALUES.entityTypes, {
    message: TAG_VALIDATION_MESSAGES.tagUsage.entityType.invalid,
  }),
  entityIds: z.array(z.cuid()).min(1, "At least one entity must be specified"),
});

// =====================================
// Hierarchy Validation Schemas
// =====================================

// Move Tag Schema (for changing parent)
export const MoveTagSchema = z.object({
  newParentId: z.cuid().nullable(),
});

// =====================================
// Helper Functions
// =====================================

// Generate slug from name
export function generateTagSlugFromName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '') // Remove invalid characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single
    .replace(/^-|-$/g, ''); // Remove leading/trailing hyphens
}

// Validate tag hierarchy depth
export function validateTagHierarchyDepth(parentDepth: number, maxDepth: number = TAG_VALIDATION_CONSTRAINTS.tag.maxDepth): boolean {
  return parentDepth < maxDepth;
}

// Get random default color
export function getRandomDefaultColor(): string {
  const colors = TAG_VALUES.defaultColors;
  return colors[Math.floor(Math.random() * colors.length)];
}

// =====================================
// Type Exports
// =====================================

export type Tag = z.infer<typeof TagSchema>;
export type CreateTag = z.infer<typeof CreateTagSchema>;
export type UpdateTag = z.infer<typeof UpdateTagSchema>;
export type TagUsage = z.infer<typeof TagUsageSchema>;
export type CreateTagUsage = z.infer<typeof CreateTagUsageSchema>;
export type BulkTagAssignment = z.infer<typeof BulkTagAssignmentSchema>;
export type ReorderTags = z.infer<typeof ReorderTagsSchema>;
export type MoveTag = z.infer<typeof MoveTagSchema>;

// Available options for use in components
export const AVAILABLE_TAG_COLORS = TAG_VALUES.defaultColors;
export const AVAILABLE_ENTITY_TYPES = TAG_VALUES.entityTypes;
