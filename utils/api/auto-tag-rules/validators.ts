// @/utils/api/auto-tag-rules/validators.ts

import { AutoTagRuleType } from "@prisma/client";

/**
 * Validate auto-tag rule patterns based on type
 */
export function validatePatterns(type: AutoTagRuleType, patterns: string[]): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (patterns.length === 0) {
    errors.push('At least one pattern is required');
    return { isValid: false, errors };
  }

  for (const pattern of patterns) {
    const trimmedPattern = pattern.trim();

    if (!trimmedPattern) {
      errors.push('Pattern cannot be empty');
      continue;
    }

    switch (type) {
      case 'DOMAIN':
        validateDomainPattern(trimmedPattern, errors);
        break;
      case 'SUBDOMAIN':
        validateSubdomainPattern(trimmedPattern, errors);
        break;
      case 'FULL_DOMAIN':
        validateFullDomainPattern(trimmedPattern, errors);
        break;
      case 'URL_PATTERN':
        validateUrlPattern(trimmedPattern, errors);
        break;
      case 'KEYWORD':
        validateKeywordPattern(trimmedPattern, errors);
        break;
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Validate domain patterns like *.example.com, example.com, example.com/*
 */
function validateDomainPattern(pattern: string, errors: string[]): void {
  // Remove protocol if present
  const cleanPattern = pattern.replace(/^https?:\/\//, '');

  // Check for invalid characters
  if (!/^[a-zA-Z0-9.*\/-]+$/.test(cleanPattern)) {
    errors.push(`Invalid characters in domain pattern: ${pattern}`);
    return;
  }

  // Validate specific wildcard patterns
  const validPatterns = [
    /^\*\.[a-zA-Z0-9.-]+$/, // *.example.com
    /^[a-zA-Z0-9.-]+\.\*$/, // mail.example.*
    /^[a-zA-Z0-9.-]+\.\*\.[a-zA-Z0-9.-]+$/, // example.*.com
    /^[a-zA-Z0-9.-]+\/\*$/, // example.com/*
    /^\*\.[a-zA-Z0-9.-]+\/\*$/, // *.example.com/*
    /^[a-zA-Z0-9.-]+$/, // example.com (exact)
  ];

  const isValidPattern = validPatterns.some(regex => regex.test(cleanPattern));

  if (!isValidPattern) {
    errors.push(`Invalid domain pattern format: ${pattern}. Supported formats: *.example.com, mail.example.*, example.*.com, example.com/*, *.example.com/*`);
  }
}

/**
 * Validate subdomain patterns
 */
function validateSubdomainPattern(pattern: string, errors: string[]): void {
  // Subdomains should be simple strings or patterns
  if (!/^[a-zA-Z0-9*.-]+$/.test(pattern)) {
    errors.push(`Invalid subdomain pattern: ${pattern}. Use alphanumeric characters, hyphens, dots, and * only`);
  }

  // Don't allow multiple wildcards
  if ((pattern.match(/\*/g) || []).length > 1) {
    errors.push(`Too many wildcards in subdomain pattern: ${pattern}`);
  }
}

/**
 * Validate full domain patterns (exact domain match)
 */
function validateFullDomainPattern(pattern: string, errors: string[]): void {
  // Remove protocol if present
  const cleanPattern = pattern.replace(/^https?:\/\//, '');

  // Full domain should be a valid domain name (with optional subdomain)
  if (!/^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/.test(cleanPattern)) {
    errors.push(`Invalid full domain pattern: ${pattern}. Must be a valid domain name`);
  }
}

/**
 * Validate URL patterns
 */
function validateUrlPattern(pattern: string, errors: string[]): void {
  // URL patterns can include paths and wildcards
  if (pattern.length < 1) {
    errors.push(`URL pattern too short: ${pattern}`);
  }

  if (pattern.length > 500) {
    errors.push(`URL pattern too long: ${pattern}. Maximum 500 characters`);
  }

  // Allow more flexible URL patterns
  if (!/^[a-zA-Z0-9:\/\-._~!$&'()*+,;=:@%\s?#\[\]]+$/.test(pattern)) {
    errors.push(`Invalid characters in URL pattern: ${pattern}`);
  }
}

/**
 * Validate keyword patterns
 */
function validateKeywordPattern(pattern: string, errors: string[]): void {
  // Keywords can be simple strings or include wildcards
  if (pattern.length < 2) {
    errors.push(`Keyword pattern too short: ${pattern}. Minimum 2 characters`);
  }

  if (pattern.length > 100) {
    errors.push(`Keyword pattern too long: ${pattern}. Maximum 100 characters`);
  }

  // Allow alphanumeric, spaces, hyphens, underscores, and wildcards
  if (!/^[a-zA-Z0-9\s*_.-/]+$/.test(pattern)) {
    errors.push(`Invalid characters in keyword pattern: ${pattern}`);
  }
}

/**
 * Sanitize string input for database storage
 */
export function sanitizeString(input: string): string {
  return input.trim().replace(/\s+/g, ' ');
}
