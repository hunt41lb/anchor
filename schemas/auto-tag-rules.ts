// @/schemas/auto-tag-rules.ts

import * as z from "zod";
import { AutoTagRuleType, MatchType } from "@prisma/client";

// =====================================
// Validation Constants
// =====================================

export const AUTO_TAG_RULE_VALIDATION_CONSTRAINTS = {
  rule: {
    name: {
      min: 1,
      max: 100,
    },
    description: {
      max: 500,
    },
    pattern: {
      min: 1,
      max: 255,
    },
    priority: {
      min: 0,
      max: 999,
    },
  },
} as const;

export const AUTO_TAG_RULE_VALIDATION_MESSAGES = {
  rule: {
    name: {
      required: "Rule name is required",
      min: `Rule name must be at least ${AUTO_TAG_RULE_VALIDATION_CONSTRAINTS.rule.name.min} character`,
      max: `Rule name must not exceed ${AUTO_TAG_RULE_VALIDATION_CONSTRAINTS.rule.name.max} characters`,
    },
    description: {
      max: `Description must not exceed ${AUTO_TAG_RULE_VALIDATION_CONSTRAINTS.rule.description.max} characters`,
    },
    pattern: {
      required: "Pattern is required",
      min: `Pattern must be at least ${AUTO_TAG_RULE_VALIDATION_CONSTRAINTS.rule.pattern.min} character`,
      max: `Pattern must not exceed ${AUTO_TAG_RULE_VALIDATION_CONSTRAINTS.rule.pattern.max} characters`,
      invalid: "Invalid pattern format",
    },
    priority: {
      min: `Priority must be at least ${AUTO_TAG_RULE_VALIDATION_CONSTRAINTS.rule.priority.min}`,
      max: `Priority must not exceed ${AUTO_TAG_RULE_VALIDATION_CONSTRAINTS.rule.priority.max}`,
      invalid: "Priority must be a non-negative integer",
    },
    type: {
      required: "Rule type is required",
      invalid: "Invalid rule type",
    },
    matchType: {
      invalid: "Invalid match type",
    },
    workspace: {
      required: "Workspace is required",
      notFound: "Workspace not found",
    },
    tag: {
      required: "At least one tag is required",
      notFound: "Tag not found",
      invalidWorkspace: "Tag must belong to the same workspace",
    },
  },
} as const;

// =====================================
// Regex Patterns
// =====================================

// Slug regex: lowercase letters, numbers, hyphens (reused from workspace/tag schemas)
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Domain regex: valid domain name
export const DOMAIN_REGEX = /^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}$/i;

// =====================================
// Auto-Tag Rule Values
// =====================================

export const AUTO_TAG_RULE_VALUES = {
  types: [
    AutoTagRuleType.DOMAIN,
    AutoTagRuleType.SUBDOMAIN,
    AutoTagRuleType.FULL_DOMAIN,
    AutoTagRuleType.URL_PATTERN,
    AutoTagRuleType.KEYWORD,
  ] as const,
  matchTypes: [
    MatchType.EXACT,
    MatchType.CONTAINS,
    MatchType.STARTS_WITH,
    MatchType.ENDS_WITH,
    MatchType.REGEX,
  ] as const,
} as const;

// =====================================
// Helper Schemas
// =====================================

// Slug schema - reusable for workspace and tag slugs
export const slugSchema = z.string()
  .min(1, "Slug is required")
  .max(100, "Slug must not exceed 100 characters")
  .regex(SLUG_REGEX, "Slug can only contain lowercase letters, numbers, and hyphens");

// Pattern configuration schema (for backward compatibility and extended functionality)
export const AutoTagRulePatternSchema = z.object({
  patterns: z.array(z.string().min(1)).min(1, "At least one pattern is required"),
  caseSensitive: z.boolean().default(false),
  exactMatch: z.boolean().default(false),
});

// Auto-tag type schema
export const AutoTagTypeSchema = z.enum(AUTO_TAG_RULE_VALUES.types, {
  message: AUTO_TAG_RULE_VALIDATION_MESSAGES.rule.type.invalid,
});

// Match type schema
export const MatchTypeSchema = z.enum(AUTO_TAG_RULE_VALUES.matchTypes, {
  message: AUTO_TAG_RULE_VALIDATION_MESSAGES.rule.matchType.invalid,
});

// =====================================
// Core Schemas
// =====================================

// Additional tag schema for many-to-many relationship
export const AdditionalTagSchema = z.object({
  tagId: z.string().cuid("Invalid tag ID"),
  position: z.number().int().min(0).default(0),
});

// Create Auto-Tag Rule Schema
export const CreateAutoTagRuleSchema = z.object({
  name: z.string()
    .min(AUTO_TAG_RULE_VALIDATION_CONSTRAINTS.rule.name.min, {
      message: AUTO_TAG_RULE_VALIDATION_MESSAGES.rule.name.min,
    })
    .max(AUTO_TAG_RULE_VALIDATION_CONSTRAINTS.rule.name.max, {
      message: AUTO_TAG_RULE_VALIDATION_MESSAGES.rule.name.max,
    }),
  description: z.string()
    .max(AUTO_TAG_RULE_VALIDATION_CONSTRAINTS.rule.description.max, {
      message: AUTO_TAG_RULE_VALIDATION_MESSAGES.rule.description.max,
    })
    .optional(),

  // Pattern matching configuration
  type: AutoTagTypeSchema,
  pattern: z.string()
    .min(AUTO_TAG_RULE_VALIDATION_CONSTRAINTS.rule.pattern.min, {
      message: AUTO_TAG_RULE_VALIDATION_MESSAGES.rule.pattern.min,
    })
    .max(AUTO_TAG_RULE_VALIDATION_CONSTRAINTS.rule.pattern.max, {
      message: AUTO_TAG_RULE_VALIDATION_MESSAGES.rule.pattern.max,
    }),
  matchType: MatchTypeSchema.default(MatchType.EXACT),

  // Legacy patterns support (for backward compatibility)
  patterns: AutoTagRulePatternSchema.optional(),

  // Tag configuration
  primaryTagId: z.string().cuid().optional(), // Optional primary tag
  additionalTagIds: z.array(z.string().cuid()).optional(), // Additional tags to apply
  autoCreateTag: z.boolean().default(true),

  // Rule configuration
  isActive: z.boolean().default(true),
  priority: z.number()
    .int()
    .min(AUTO_TAG_RULE_VALIDATION_CONSTRAINTS.rule.priority.min, {
      message: AUTO_TAG_RULE_VALIDATION_MESSAGES.rule.priority.min,
    })
    .max(AUTO_TAG_RULE_VALIDATION_CONSTRAINTS.rule.priority.max, {
      message: AUTO_TAG_RULE_VALIDATION_MESSAGES.rule.priority.max,
    })
    .default(0),

  // Workspace context - optional since it's derived from URL path
  workspaceId: z.string().optional(),

  // Legacy fields for backward compatibility
  tagWorkspaceSlug: slugSchema.optional(),
  tagSlug: slugSchema.optional(),
  workspaceSlug: slugSchema.optional(),
});

// Update Auto-Tag Rule Schema
export const UpdateAutoTagRuleSchema = CreateAutoTagRuleSchema
  .partial()
  .omit({
    workspaceId: true,
    tagWorkspaceSlug: true,
    tagSlug: true,
  });

// Auto-Tag Rule Filter Schema
export const AutoTagRuleFilterSchema = z.object({
  workspaceId: z.string().cuid().optional(),
  workspaceSlug: slugSchema.optional(), // Legacy support
  type: AutoTagTypeSchema.optional(),
  isActive: z.boolean().optional(),
  tagId: z.string().cuid().optional(),
  tagSlug: slugSchema.optional(), // Legacy support
  priority: z.number().int().min(0).optional(),
});

// =====================================
// Response Schemas
// =====================================

// Auto-Tag Rule Response Schema (for API responses)
export const AutoTagRuleResponseSchema = z.object({
  id: z.string().cuid(),
  workspaceId: z.string().cuid(),
  name: z.string(),
  description: z.string().nullable(),
  type: AutoTagTypeSchema,
  pattern: z.string(),
  matchType: MatchTypeSchema,
  primaryTagId: z.string().cuid().nullable(),
  isActive: z.boolean(),
  priority: z.number().int(),
  autoCreateTag: z.boolean(),
  appliedCount: z.number().int(),
  lastAppliedAt: z.date().nullable(),
  createdById: z.string().cuid(),
  createdAt: z.date(),
  updatedAt: z.date(),

  // Relations (optional, depending on what you include)
  primaryTag: z.any().optional(),
  additionalTags: z.array(z.any()).optional(),
  workspace: z.any().optional(),
  createdBy: z.any().optional(),
});

// =====================================
// Type Exports
// =====================================

export type CreateAutoTagRule = z.infer<typeof CreateAutoTagRuleSchema>;
export type UpdateAutoTagRule = z.infer<typeof UpdateAutoTagRuleSchema>;
export type AutoTagRuleFilter = z.infer<typeof AutoTagRuleFilterSchema>;
export type AutoTagRuleResponse = z.infer<typeof AutoTagRuleResponseSchema>;
export type AutoTagRulePattern = z.infer<typeof AutoTagRulePatternSchema>;
export type AdditionalTag = z.infer<typeof AdditionalTagSchema>;
