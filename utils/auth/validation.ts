// @/utils/auth/validation.ts

import { THEME_IDS } from '@/lib/theme.config'

export const VALIDATION_CONSTRAINTS = {
  user: {
    name: {
      min: 1,
      max: 100,
    },
    username: {
      min: 3,
      max: 50,
    },
    email: {
      max: 255,
    },
    password: {
      min: 8,
      max: 255,
    },
  },
  auth: {
    // Two-factor authentication code
    twoFactorCode: {
      length: 6,
    },
  },
  preferences: {
    theme: {
      max: 50,
    },
    defaultPage: {
      max: 50,
    },
  },
} as const;

// Centralized error messages for consistency
export const VALIDATION_MESSAGES = {
  user: {
    name: {
      required: "Name is required",
      min: `Name must be at least ${VALIDATION_CONSTRAINTS.user.name.min} character`,
      max: `Name must not exceed ${VALIDATION_CONSTRAINTS.user.name.max} characters`,
    },
    username: {
      required: "Username is required",
      min: `Username must be at least ${VALIDATION_CONSTRAINTS.user.username.min} characters`,
      max: `Username must not exceed ${VALIDATION_CONSTRAINTS.user.username.max} characters`,
      invalid: "Username can only contain letters, numbers, and underscores",
    },
    email: {
      required: "Email is required",
      invalid: "Please enter a valid email address",
      max: `Email must not exceed ${VALIDATION_CONSTRAINTS.user.email.max} characters`,
    },
    password: {
      required: "Password is required",
      min: `Password must be at least ${VALIDATION_CONSTRAINTS.user.password.min} characters`,
      max: `Password must not exceed ${VALIDATION_CONSTRAINTS.user.password.max} characters`,
      weak: "Password must contain uppercase, lowercase, number, and special character",
    },
  },
  auth: {
    twoFactorCode: {
      required: "Verification code is required",
      invalid: `Code must be exactly ${VALIDATION_CONSTRAINTS.auth.twoFactorCode.length} digits`,
    },
    login: {
      failed: "Invalid email or password",
      blocked: "Too many failed attempts. Please try again later.",
    },
  },
  preferences: {
    mode: {
      invalid: "Mode must be light, dark, or system",
    },
    theme: {
      required: "Theme is required",
      max: `Theme name must not exceed ${VALIDATION_CONSTRAINTS.preferences.theme.max} characters`,
      invalid: "Invalid theme selection",
    },
    defaultPage: {
      required: "Default page is required",
      max: `Page name must not exceed ${VALIDATION_CONSTRAINTS.preferences.defaultPage.max} characters`,
      invalid: "Invalid page selection",
    },
    sidebarCollapsed: {
      invalid: "Sidebar state must be true or false",
    },
  },
} as const;

// Password strength regex
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/;

// Username format regex
export const USERNAME_REGEX = /^[a-zA-Z0-9_]+$/;

// User Preferences validation constants
export const USER_PREFERENCES_VALUES = {
  modes: ['light', 'dark', 'system'] as const,
  themes: THEME_IDS, // Now dynamically sourced from centralized theme config
  defaultPages: ['dashboard', 'bookmarks', 'last-visited'] as const, // Can expand as you add pages
} as const;
