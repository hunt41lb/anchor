// @/schemas/dashboard-collections.ts

import * as z from "zod";

// =====================================
// Validation Constants
// =====================================

export const DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS = {
  collection: {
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
    icon: {
      max: 50,
    },
    maxTagsPerCollection: 50, // Reasonable limit for performance
  },
  collectionTag: {
    maxPosition: 999,
  },
} as const;

export const DASHBOARD_COLLECTION_VALIDATION_MESSAGES = {
  collection: {
    name: {
      required: "Collection name is required",
      min: `Collection name must be at least ${DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.name.min} character`,
      max: `Collection name must not exceed ${DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.name.max} characters`,
    },
    slug: {
      required: "Collection slug is required",
      min: `Slug must be at least ${DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.slug.min} character`,
      max: `Slug must not exceed ${DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.slug.max} characters`,
      invalid: "Slug can only contain lowercase letters, numbers, and hyphens",
      duplicate: "A collection with this slug already exists for this user",
    },
    color: {
      invalid: "Color must be a valid hex color code (e.g., #FF5733)",
    },
    icon: {
      max: `Icon identifier must not exceed ${DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.icon.max} characters`,
    },
    tags: {
      maxExceeded: `Collection cannot have more than ${DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.maxTagsPerCollection} tags`,
      required: "At least one tag must be selected for the collection",
    },
    user: {
      required: "User is required",
      notFound: "User not found",
    },
  },
  collectionTag: {
    tag: {
      required: "Tag is required",
      notFound: "Tag not found",
    },
    workspace: {
      required: "Workspace is required",
      notFound: "Workspace not found",
    },
    position: {
      invalid: "Position must be a non-negative number",
      max: `Position cannot exceed ${DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collectionTag.maxPosition}`,
    },
    duplicate: "This tag is already in this collection",
  },
} as const;

// =====================================
// Regex Patterns
// =====================================

// Collection slug regex: lowercase letters, numbers, hyphens
export const COLLECTION_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Hex color regex: #FFFFFF format
export const HEX_COLOR_REGEX = /^#([A-Fa-f0-9]{6})$/;

// =====================================
// Collection Values
// =====================================

export const DASHBOARD_COLLECTION_VALUES = {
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
    '#6B7280', // Gray
  ] as const,
  defaultIcons: [
    'home',
    'bookmark',
    'tag',
    'folder',
    'star',
    'heart',
    'clock',
    'document',
    'code',
    'tool',
    'camera',
    'music',
    'video',
    'image',
    'file',
  ] as const,
  systemCollections: {
    recentlyAdded: {
      name: 'Recently Added',
      icon: 'clock',
    },
  },
} as const;

// =====================================
// Core Schemas
// =====================================

// Base DashboardTagCollection Schema
export const DashboardTagCollectionSchema = z.object({
  id: z.cuid(),
  userId: z.cuid(),
  name: z.string()
    .min(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.name.min, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.name.required,
    })
    .max(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.name.max, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.name.max,
    }),
  slug: z.string()
    .min(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.slug.min, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.slug.min,
    })
    .max(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.slug.max, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.slug.max,
    })
    .regex(COLLECTION_SLUG_REGEX, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.slug.invalid,
    }),
  color: z.string()
    .length(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.color.length, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.color.invalid,
    })
    .regex(HEX_COLOR_REGEX, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.color.invalid,
    })
    .nullable(),
  icon: z.string()
    .max(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.icon.max, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.icon.max,
    })
    .nullable(),
  position: z.number().int().min(0),
  isDefault: z.boolean(),
  isVisible: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// DashboardCollectionTag Schema
export const DashboardCollectionTagSchema = z.object({
  id: z.cuid(),
  collectionId: z.cuid(),
  tagId: z.cuid(),
  workspaceId: z.cuid(),
  position: z.number()
    .int()
    .min(0, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collectionTag.position.invalid,
    })
    .max(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collectionTag.maxPosition, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collectionTag.position.max,
    }),
  createdAt: z.date(),
});

// =====================================
// Operation Schemas
// =====================================

// Create Dashboard Collection Schema (Simplified - from single tag selection)
export const CreateDashboardCollectionSchema = z.object({
  tagId: z.cuid({
    message: "Tag selection is required",
  }),
  workspaceId: z.cuid({
    message: "Workspace is required",
  }),
  // All other properties will be auto-generated from the selected tag
  position: z.number().int().min(0).default(0),
  isDefault: z.boolean().default(false),
  isVisible: z.boolean().default(true),
});

// Legacy Create Dashboard Collection Schema (for custom collections - if needed)
export const CreateCustomDashboardCollectionSchema = z.object({
  name: z.string()
    .min(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.name.min, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.name.required,
    })
    .max(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.name.max, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.name.max,
    }),
  color: z.string()
    .length(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.color.length, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.color.invalid,
    })
    .regex(HEX_COLOR_REGEX, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.color.invalid,
    })
    .optional(),
  icon: z.string()
    .max(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.icon.max, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.icon.max,
    })
    .optional(),
  position: z.number().int().min(0).default(0),
  isDefault: z.boolean().default(false),
  isVisible: z.boolean().default(true),
  tags: z.array(z.object({
    tagId: z.cuid(),
    workspaceId: z.cuid(),
    position: z.number().int().min(0).default(0),
  })).max(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.maxTagsPerCollection, {
    message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.tags.maxExceeded,
  }).min(1, {
    message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.tags.required,
  }).optional(),
});

// Update Dashboard Collection Schema
export const UpdateDashboardCollectionSchema = z.object({
  name: z.string()
    .min(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.name.min, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.name.required,
    })
    .max(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.name.max, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.name.max,
    })
    .optional(),
  color: z.string()
    .length(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.color.length, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.color.invalid,
    })
    .regex(HEX_COLOR_REGEX, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.color.invalid,
    })
    .nullable()
    .optional(),
  icon: z.string()
    .max(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.icon.max, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.icon.max,
    })
    .nullable()
    .optional(),
  position: z.number().int().min(0).optional(),
  isVisible: z.boolean().optional(),
});

// Add Tags to Collection Schema
export const AddTagsToCollectionSchema = z.object({
  tags: z.array(z.object({
    tagId: z.cuid(),
    workspaceId: z.cuid(),
    position: z.number().int().min(0).default(0),
  })).min(1, "At least one tag must be specified")
    .max(DASHBOARD_COLLECTION_VALIDATION_CONSTRAINTS.collection.maxTagsPerCollection, {
      message: DASHBOARD_COLLECTION_VALIDATION_MESSAGES.collection.tags.maxExceeded,
    }),
});

// Remove Tags from Collection Schema
export const RemoveTagsFromCollectionSchema = z.object({
  tagIds: z.array(z.cuid()).min(1, "At least one tag must be specified"),
});

// Reorder Collections Schema
export const ReorderCollectionsSchema = z.object({
  collectionOrders: z.array(z.object({
    id: z.cuid(),
    position: z.number().int().min(0),
  })),
});

// Reorder Tags in Collection Schema
export const ReorderTagsInCollectionSchema = z.object({
  tagOrders: z.array(z.object({
    tagId: z.cuid(),
    position: z.number().int().min(0),
  })),
});

// Toggle Collection Visibility Schema
export const ToggleCollectionVisibilitySchema = z.object({
  isVisible: z.boolean(),
});

// =====================================
// Helper Functions
// =====================================


// Get random default color
export function getRandomDefaultColor(): string {
  const colors = DASHBOARD_COLLECTION_VALUES.defaultColors;
  return colors[Math.floor(Math.random() * colors.length)];
}

// Check if collection is system collection
export function isSystemCollection(name: string): boolean {
  return Object.values(DASHBOARD_COLLECTION_VALUES.systemCollections)
    .some(collection => collection.name === name);
}

// Get default system collection
export function getRecentlyAddedCollectionDefaults() {
  return DASHBOARD_COLLECTION_VALUES.systemCollections.recentlyAdded;
}

// Validate unique name for user
export function validateUniqueNameForUser(name: string, userId: string, existingCollections: Array<{ name: string; userId: string; id: string }>, excludeId?: string): boolean {
  return !existingCollections.some(collection => 
    collection.name === name && 
    collection.userId === userId && 
    collection.id !== excludeId
  );
}

// =====================================
// Type Exports
// =====================================

export type DashboardTagCollection = z.infer<typeof DashboardTagCollectionSchema>;
export type DashboardCollectionTag = z.infer<typeof DashboardCollectionTagSchema>;
export type CreateDashboardCollection = z.infer<typeof CreateDashboardCollectionSchema>;
export type CreateCustomDashboardCollection = z.infer<typeof CreateCustomDashboardCollectionSchema>;
export type UpdateDashboardCollection = z.infer<typeof UpdateDashboardCollectionSchema>;
export type AddTagsToCollection = z.infer<typeof AddTagsToCollectionSchema>;
export type RemoveTagsFromCollection = z.infer<typeof RemoveTagsFromCollectionSchema>;
export type ReorderCollections = z.infer<typeof ReorderCollectionsSchema>;
export type ReorderTagsInCollection = z.infer<typeof ReorderTagsInCollectionSchema>;
export type ToggleCollectionVisibility = z.infer<typeof ToggleCollectionVisibilitySchema>;

// Available options for use in components
export const AVAILABLE_COLLECTION_COLORS = DASHBOARD_COLLECTION_VALUES.defaultColors;
export const AVAILABLE_COLLECTION_ICONS = DASHBOARD_COLLECTION_VALUES.defaultIcons;
export const SYSTEM_COLLECTIONS = DASHBOARD_COLLECTION_VALUES.systemCollections;