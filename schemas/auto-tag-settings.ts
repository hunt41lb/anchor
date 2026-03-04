// @/schemas/auto-tag-settings.ts

import * as z from "zod";

// =====================================
// Validation Constants
// =====================================

export const AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS = {
  ignoredDomains: {
    max: 100, // Maximum number of ignored domains
    itemMax: 255, // Maximum length of each domain
  },
  ignoredSubdomains: {
    max: 100, // Maximum number of ignored subdomains
    itemMax: 100, // Maximum length of each subdomain
  },
} as const;

export const AUTO_TAG_SETTINGS_VALIDATION_MESSAGES = {
  workspace: {
    required: "Workspace ID is required",
    invalid: "Invalid workspace ID",
  },
  ignoredDomains: {
    max: `Cannot have more than ${AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS.ignoredDomains.max} ignored domains`,
    itemMax: `Each domain must not exceed ${AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS.ignoredDomains.itemMax} characters`,
    invalid: "Invalid domain format. Use exact domains (example.com) or wildcards (*.example.com)",
    empty: "Domain cannot be empty",
    duplicate: "Domain already in ignored list",
  },
  ignoredSubdomains: {
    max: `Cannot have more than ${AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS.ignoredSubdomains.max} ignored subdomains`,
    itemMax: `Each subdomain must not exceed ${AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS.ignoredSubdomains.itemMax} characters`,
    invalid: "Invalid subdomain format (letters, numbers, and hyphens only)",
    empty: "Subdomain cannot be empty",
    duplicate: "Subdomain already in ignored list",
  },
} as const;

// =====================================
// Regex Patterns
// =====================================

// Domain validation regex - allows dots for domain names and optional wildcard prefix
export const DOMAIN_REGEX = /^(\*\.)?[a-z0-9.-]+\.[a-z]{2,}$/i;

// Subdomain validation regex - no dots, just letters, numbers, hyphens
export const SUBDOMAIN_REGEX = /^[a-z0-9-]+$/i;

// =====================================
// Default Values
// =====================================

export const AUTO_TAG_SETTINGS_DEFAULTS = {
  enabled: true,
  autoCreateDomainTags: true,
  autoCreateSubdomainTags: true,
  enableAutoHierarchy: true,
  enableCrossTagHierarchy: true,
  ignoredDomains: ["localhost", "127.0.0.1", "0.0.0.0"],
  ignoredSubdomains: [
    "www", "www2", "www3",
    "cdn", "static", "assets",
    "img", "images", "cache",
    "media", "content", "ssl",
    "secure"
  ],
} as const;

// =====================================
// Core Schemas
// =====================================

// Base AutoTagSettings Schema
export const AutoTagSettingsSchema = z.object({
  id: z.cuid(),
  workspaceId: z.cuid({
    message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.workspace.invalid,
  }),

  // Core settings
  enabled: z.boolean(),
  autoCreateDomainTags: z.boolean(),
  autoCreateSubdomainTags: z.boolean(),

  // Hierarchy settings
  enableAutoHierarchy: z.boolean(),
  enableCrossTagHierarchy: z.boolean(),

  // Ignored patterns - User editable arrays
  ignoredDomains: z.array(
    z.string()
      .min(1, AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredDomains.empty)
      .max(AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS.ignoredDomains.itemMax, {
        message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredDomains.itemMax,
      })
      .regex(DOMAIN_REGEX, {
        message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredDomains.invalid,
      })
  ).max(AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS.ignoredDomains.max, {
    message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredDomains.max,
  }),

  ignoredSubdomains: z.array(
    z.string()
      .min(1, AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredSubdomains.empty)
      .max(AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS.ignoredSubdomains.itemMax, {
        message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredSubdomains.itemMax,
      })
      .regex(SUBDOMAIN_REGEX, {
        message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredSubdomains.invalid,
      })
  ).max(AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS.ignoredSubdomains.max, {
    message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredSubdomains.max,
  }),

  createdAt: z.date(),
  updatedAt: z.date(),
});

// =====================================
// Operation Schemas
// =====================================

// Create AutoTagSettings Schema (with defaults)
export const CreateAutoTagSettingsSchema = z.object({
  enabled: z.boolean().default(AUTO_TAG_SETTINGS_DEFAULTS.enabled),
  autoCreateDomainTags: z.boolean().default(AUTO_TAG_SETTINGS_DEFAULTS.autoCreateDomainTags),
  autoCreateSubdomainTags: z.boolean().default(AUTO_TAG_SETTINGS_DEFAULTS.autoCreateSubdomainTags),
  enableAutoHierarchy: z.boolean().default(AUTO_TAG_SETTINGS_DEFAULTS.enableAutoHierarchy),
  enableCrossTagHierarchy: z.boolean().default(AUTO_TAG_SETTINGS_DEFAULTS.enableCrossTagHierarchy),
  ignoredDomains: z.array(z.string()).default([...AUTO_TAG_SETTINGS_DEFAULTS.ignoredDomains]),
  ignoredSubdomains: z.array(z.string()).default([...AUTO_TAG_SETTINGS_DEFAULTS.ignoredSubdomains]),
});

// Update AutoTagSettings Schema
export const UpdateAutoTagSettingsSchema = z.object({
  enabled: z.boolean().optional(),
  autoCreateDomainTags: z.boolean().optional(),
  autoCreateSubdomainTags: z.boolean().optional(),
  enableAutoHierarchy: z.boolean().optional(),
  enableCrossTagHierarchy: z.boolean().optional(),
  ignoredDomains: z.array(
    z.string()
      .min(1, AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredDomains.empty)
      .max(AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS.ignoredDomains.itemMax, {
        message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredDomains.itemMax,
      })
      .regex(DOMAIN_REGEX, {
        message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredDomains.invalid,
      })
  ).max(AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS.ignoredDomains.max, {
    message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredDomains.max,
  }).optional(),
  ignoredSubdomains: z.array(
    z.string()
      .min(1, AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredSubdomains.empty)
      .max(AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS.ignoredSubdomains.itemMax, {
        message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredSubdomains.itemMax,
      })
      .regex(SUBDOMAIN_REGEX, {
        message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredSubdomains.invalid,
      })
  ).max(AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS.ignoredSubdomains.max, {
    message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredSubdomains.max,
  }).optional(),
});

// =====================================
// User Management Schemas (for UI interactions)
// =====================================

// Add single ignored domain
export const AddIgnoredDomainSchema = z.object({
  domain: z.string()
    .min(1, AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredDomains.empty)
    .max(AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS.ignoredDomains.itemMax, {
      message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredDomains.itemMax,
    })
    .regex(DOMAIN_REGEX, {
      message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredDomains.invalid,
    }),
});

// Add single ignored subdomain
export const AddIgnoredSubdomainSchema = z.object({
  subdomain: z.string()
    .min(1, AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredSubdomains.empty)
    .max(AUTO_TAG_SETTINGS_VALIDATION_CONSTRAINTS.ignoredSubdomains.itemMax, {
      message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredSubdomains.itemMax,
    })
    .regex(SUBDOMAIN_REGEX, {
      message: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredSubdomains.invalid,
    }),
});

// Remove ignored item by index
export const RemoveIgnoredItemSchema = z.object({
  index: z.number().int().min(0, "Index must be a positive number"),
});

// =====================================
// Helper Functions
// =====================================

/**
 * Check if a domain should be ignored for auto-tagging
 * Supports both exact matches and explicit wildcards (*.example.com)
 */
export function isDomainIgnored(domain: string, ignoredDomains: string[]): boolean {
  const lowerDomain = domain.toLowerCase();
  return ignoredDomains.some(ignored => {
    const lowerIgnored = ignored.toLowerCase();

    // Check if it's a wildcard pattern (starts with *.)
    if (lowerIgnored.startsWith('*.')) {
      const wildcardDomain = lowerIgnored.substring(2); // Remove *.
      return lowerDomain === wildcardDomain || lowerDomain.endsWith(`.${wildcardDomain}`);
    }

    // Exact match only for non-wildcard patterns
    return lowerDomain === lowerIgnored;
  });
}

/**
 * Check if a subdomain should be ignored for auto-tagging
 */
export function isSubdomainIgnored(subdomain: string, ignoredSubdomains: string[]): boolean {
  const lowerSubdomain = subdomain.toLowerCase();
  return ignoredSubdomains.some(ignored =>
    lowerSubdomain === ignored.toLowerCase()
  );
}

/**
 * Validate if a domain can be added (not duplicate)
 */
export function canAddDomain(domain: string, existingDomains: string[]): {
  canAdd: boolean;
  reason?: string;
} {
  const lowerDomain = domain.toLowerCase();
  const exists = existingDomains.some(existing => existing.toLowerCase() === lowerDomain);

  if (exists) {
    return {
      canAdd: false,
      reason: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredDomains.duplicate,
    };
  }

  return { canAdd: true };
}

/**
 * Validate if a subdomain can be added (not duplicate)
 */
export function canAddSubdomain(subdomain: string, existingSubdomains: string[]): {
  canAdd: boolean;
  reason?: string;
} {
  const lowerSubdomain = subdomain.toLowerCase();
  const exists = existingSubdomains.some(existing => existing.toLowerCase() === lowerSubdomain);

  if (exists) {
    return {
      canAdd: false,
      reason: AUTO_TAG_SETTINGS_VALIDATION_MESSAGES.ignoredSubdomains.duplicate,
    };
  }

  return { canAdd: true };
}

/**
 * Validate auto-tag settings configuration
 */
export function validateAutoTagSettings(settings: CreateAutoTagSettings): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Check if at least one auto-creation option is enabled
  if (settings.enabled && !settings.autoCreateDomainTags && !settings.autoCreateSubdomainTags) {
    errors.push("At least one auto-creation option must be enabled when auto-tagging is enabled");
  }

  // Check if cross-hierarchy is enabled without regular hierarchy
  if (settings.enableCrossTagHierarchy && !settings.enableAutoHierarchy) {
    errors.push("Auto hierarchy must be enabled to use cross-tag hierarchy");
  }

  // Check for duplicate domains
  const lowerDomains = settings.ignoredDomains.map(d => d.toLowerCase());
  const uniqueDomains = new Set(lowerDomains);
  if (lowerDomains.length !== uniqueDomains.size) {
    errors.push("Duplicate domains found in ignored domains list");
  }

  // Check for duplicate subdomains
  const lowerSubdomains = settings.ignoredSubdomains.map(s => s.toLowerCase());
  const uniqueSubdomains = new Set(lowerSubdomains);
  if (lowerSubdomains.length !== uniqueSubdomains.size) {
    errors.push("Duplicate subdomains found in ignored subdomains list");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Generate default auto-tag settings for a workspace
 */
export function getDefaultAutoTagSettings(): CreateAutoTagSettings {
  return {
    enabled: AUTO_TAG_SETTINGS_DEFAULTS.enabled,
    autoCreateDomainTags: AUTO_TAG_SETTINGS_DEFAULTS.autoCreateDomainTags,
    autoCreateSubdomainTags: AUTO_TAG_SETTINGS_DEFAULTS.autoCreateSubdomainTags,
    enableAutoHierarchy: AUTO_TAG_SETTINGS_DEFAULTS.enableAutoHierarchy,
    enableCrossTagHierarchy: AUTO_TAG_SETTINGS_DEFAULTS.enableCrossTagHierarchy,
    ignoredDomains: [...AUTO_TAG_SETTINGS_DEFAULTS.ignoredDomains],
    ignoredSubdomains: [...AUTO_TAG_SETTINGS_DEFAULTS.ignoredSubdomains],
  };
}

/**
 * Normalize domain for consistent comparison
 */
export function normalizeDomain(domain: string): string {
  return domain.toLowerCase().trim();
}

/**
 * Normalize subdomain for consistent comparison
 */
export function normalizeSubdomain(subdomain: string): string {
  return subdomain.toLowerCase().trim();
}

// =====================================
// Type Exports
// =====================================

export type AutoTagSettings = z.infer<typeof AutoTagSettingsSchema>;
export type CreateAutoTagSettings = z.infer<typeof CreateAutoTagSettingsSchema>;
export type UpdateAutoTagSettings = z.infer<typeof UpdateAutoTagSettingsSchema>;
export type AddIgnoredDomain = z.infer<typeof AddIgnoredDomainSchema>;
export type AddIgnoredSubdomain = z.infer<typeof AddIgnoredSubdomainSchema>;
export type RemoveIgnoredItem = z.infer<typeof RemoveIgnoredItemSchema>;

// Re-export domain formatting functions for convenience
export {
  generateTagFromDomain,
  generateTagFromSubdomain,
  formatTitle,
  extractDomainParts,
  generateSlugFromTag,
  isLocalUrl,
  getDomainBrandColor,
  getBrandColorFromDomain,
  getTagColorForUrl,
  type DomainParts,
} from "@/utils/dictionaries/domain-formatter";
