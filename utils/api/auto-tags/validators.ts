// @/utils/api/auto-tags/validators.ts

import { z } from "zod";
import {
  CreateAutoTagSettingsSchema,
  UpdateAutoTagSettingsSchema,
  AddIgnoredDomainSchema,
  AddIgnoredSubdomainSchema,
  canAddDomain,
  canAddSubdomain,
} from "@/schemas/auto-tag-settings";
import type { AutoTagSettings } from "@prisma/client";

// =====================================
// Validation Functions
// =====================================

/**
 * Validate create auto-tag settings input
 */
export function validateCreateAutoTagSettings(data: unknown) {
  try {
    const validated = CreateAutoTagSettingsSchema.parse(data);
    return { success: true, data: validated, error: null };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        data: null,
        error: error.issues.map((issue) => issue.message).join(", "),
      };
    }
    return {
      success: false,
      data: null,
      error: "Invalid input",
    };
  }
}

/**
 * Validate update auto-tag settings input
 */
export function validateUpdateAutoTagSettings(data: unknown) {
  try {
    const validated = UpdateAutoTagSettingsSchema.parse(data);
    return { success: true, data: validated, error: null };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        data: null,
        error: error.issues.map((issue) => issue.message).join(", "),
      };
    }
    return {
      success: false,
      data: null,
      error: "Invalid input",
    };
  }
}

/**
 * Validate add ignored domain input
 */
export function validateAddIgnoredDomain(
  domain: unknown,
  existingSettings: AutoTagSettings
) {
  try {
    const validated = AddIgnoredDomainSchema.parse({ domain });

    // Check if can be added
    const canAdd = canAddDomain(validated.domain, existingSettings.ignoredDomains);
    if (!canAdd.canAdd) {
      return {
        success: false,
        data: null,
        error: canAdd.reason || "Cannot add domain",
      };
    }

    return { success: true, data: validated.domain, error: null };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        data: null,
        error: error.issues.map((issue) => issue.message).join(", "),
      };
    }
    return {
      success: false,
      data: null,
      error: "Invalid domain",
    };
  }
}

/**
 * Validate add ignored subdomain input
 */
export function validateAddIgnoredSubdomain(
  subdomain: unknown,
  existingSettings: AutoTagSettings
) {
  try {
    const validated = AddIgnoredSubdomainSchema.parse({ subdomain });

    // Check if can be added
    const canAdd = canAddSubdomain(validated.subdomain, existingSettings.ignoredSubdomains);
    if (!canAdd.canAdd) {
      return {
        success: false,
        data: null,
        error: canAdd.reason || "Cannot add subdomain",
      };
    }

    return { success: true, data: validated.subdomain, error: null };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        data: null,
        error: error.issues.map((issue) => issue.message).join(", "),
      };
    }
    return {
      success: false,
      data: null,
      error: "Invalid subdomain",
    };
  }
}

/**
 * Validate URL for auto-tagging
 */
export function validateUrlForAutoTagging(url: unknown) {
  const urlSchema = z.string().url("Invalid URL format");

  try {
    const validated = urlSchema.parse(url);
    return { success: true, data: validated, error: null };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        data: null,
        error: error.issues.map((issue) => issue.message).join(", "),
      };
    }
    return {
      success: false,
      data: null,
      error: "Invalid URL",
    };
  }
}

/**
 * Validate batch size for bulk operations
 */
export function validateBatchSize(size: unknown) {
  const batchSizeSchema = z.number()
    .int("Batch size must be an integer")
    .min(1, "Batch size must be at least 1")
    .max(100, "Batch size cannot exceed 100");

  try {
    const validated = batchSizeSchema.parse(size);
    return { success: true, data: validated, error: null };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        data: null,
        error: error.issues.map((issue) => issue.message).join(", "),
      };
    }
    return {
      success: false,
      data: null,
      error: "Invalid batch size",
    };
  }
}

// =====================================
// Permission Validators
// =====================================

/**
 * Check if user can modify auto-tag settings
 * (Requires ADMIN role in workspace)
 */
export function canModifyAutoTagSettings(userRole: string): boolean {
  return userRole === "ADMIN";
}

/**
 * Check if user can trigger bulk re-tagging
 * (Requires ADMIN role in workspace)
 */
export function canBulkRetag(userRole: string): boolean {
  return userRole === "ADMIN";
}

/**
 * Check if user can remove auto-tags
 * (Requires WRITE or ADMIN role in workspace)
 */
export function canRemoveAutoTags(userRole: string): boolean {
  return userRole === "ADMIN" || userRole === "WRITE";
}

// =====================================
// Business Logic Validators
// =====================================

/**
 * Validate auto-tag settings configuration
 */
export function validateSettingsConfiguration(settings: AutoTagSettings): {
  isValid: boolean;
  warnings: string[];
  errors: string[];
} {
  const warnings: string[] = [];
  const errors: string[] = [];

  // Check if at least one auto-creation option is enabled
  if (settings.enabled) {
    if (!settings.autoCreateDomainTags && !settings.autoCreateSubdomainTags) {
      errors.push("At least one auto-creation option must be enabled");
    }
  }

  // Check if cross-hierarchy requires auto-hierarchy
  if (settings.enableCrossTagHierarchy && !settings.enableAutoHierarchy) {
    warnings.push("Cross-tag hierarchy requires auto-hierarchy to be enabled");
  }

  // Check if too many domains are ignored
  if (settings.ignoredDomains.length > 50) {
    warnings.push("Large number of ignored domains may impact performance");
  }

  // Check if too many subdomains are ignored
  if (settings.ignoredSubdomains.length > 50) {
    warnings.push("Large number of ignored subdomains may impact performance");
  }

  return {
    isValid: errors.length === 0,
    warnings,
    errors,
  };
}

/**
 * Check if URL should be auto-tagged
 */
export function shouldAutoTagUrl(
  url: string,
  settings: AutoTagSettings
): { shouldTag: boolean; reason?: string } {
  // Check if auto-tagging is enabled
  if (!settings.enabled) {
    return { shouldTag: false, reason: "Auto-tagging is disabled" };
  }

  // Check if URL is valid
  try {
    new URL(url);
  } catch {
    return { shouldTag: false, reason: "Invalid URL" };
  }

  // Check for local URLs
  if (url.includes("localhost") || url.includes("127.0.0.1") || url.includes("0.0.0.0")) {
    return { shouldTag: false, reason: "Local URLs are not auto-tagged" };
  }

  return { shouldTag: true };
}
