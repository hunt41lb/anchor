// @/schemas/user-preferences.ts

import * as z from "zod";
import {
  VALIDATION_CONSTRAINTS,
  VALIDATION_MESSAGES,
  USER_PREFERENCES_VALUES
} from "@/utils/auth/validation";
import { THEME_IDS, isValidThemeId } from "@/lib/theme.config";

// Base User Preferences Schema
export const UserPreferencesSchema = z.object({
  id: z.cuid(),
  userId: z.cuid(),

  // UI Preferences
  mode: z.enum(USER_PREFERENCES_VALUES.modes, {
    message: VALIDATION_MESSAGES.preferences.mode.invalid,
  }),

  theme: z.string()
    .min(1, {
      message: VALIDATION_MESSAGES.preferences.theme.required,
    })
    .max(VALIDATION_CONSTRAINTS.preferences.theme.max, {
      message: VALIDATION_MESSAGES.preferences.theme.max,
    }),

  defaultPage: z.enum(USER_PREFERENCES_VALUES.defaultPages, {
    message: VALIDATION_MESSAGES.preferences.defaultPage.invalid,
  }),

  sidebarCollapsed: z.boolean({
    message: VALIDATION_MESSAGES.preferences.sidebarCollapsed.invalid,
  }),

  quickAccessOrder: z.array(z.string()).nullable().optional(),

  // Timestamps
  createdAt: z.date(),
  updatedAt: z.date(),
});

// Schema for creating new user preferences
export const CreateUserPreferencesSchema = z.object({
  userId: z.cuid(),

  mode: z.enum(USER_PREFERENCES_VALUES.modes, {
    message: VALIDATION_MESSAGES.preferences.mode.invalid,
  }).default("system"),

  theme: z.string()
    .min(1, {
      message: VALIDATION_MESSAGES.preferences.theme.required,
    })
    .max(VALIDATION_CONSTRAINTS.preferences.theme.max, {
      message: VALIDATION_MESSAGES.preferences.theme.max,
    })
    .default("default"),

  defaultPage: z.enum(USER_PREFERENCES_VALUES.defaultPages, {
    message: VALIDATION_MESSAGES.preferences.defaultPage.invalid,
  }).default("dashboard"),

  sidebarCollapsed: z.boolean({
    message: VALIDATION_MESSAGES.preferences.sidebarCollapsed.invalid,
  }).default(false),

  quickAccessOrder: z.array(z.string()).nullable().optional(),
});

// Schema for updating user preferences (partial updates allowed)
export const UpdateUserPreferencesSchema = z.object({
  mode: z.enum(USER_PREFERENCES_VALUES.modes, {
    message: VALIDATION_MESSAGES.preferences.mode.invalid,
  }).optional(),

  theme: z.string()
    .min(1, {
      message: VALIDATION_MESSAGES.preferences.theme.required,
    })
    .max(VALIDATION_CONSTRAINTS.preferences.theme.max, {
      message: VALIDATION_MESSAGES.preferences.theme.max,
    })
    .optional(),

  defaultPage: z.enum(USER_PREFERENCES_VALUES.defaultPages, {
    message: VALIDATION_MESSAGES.preferences.defaultPage.invalid,
  }).optional(),

  sidebarCollapsed: z.boolean({
    message: VALIDATION_MESSAGES.preferences.sidebarCollapsed.invalid,
  }).optional(),

  quickAccessOrder: z.array(z.string()).nullable().optional(),
});

// Schema for validating theme values (flexible for new themes)
export const ThemeValidationSchema = z.object({
  theme: z.string()
    .min(1, {
      message: VALIDATION_MESSAGES.preferences.theme.required,
    })
    .max(VALIDATION_CONSTRAINTS.preferences.theme.max, {
      message: VALIDATION_MESSAGES.preferences.theme.max,
    })
    .refine((theme) => {
      // Use the centralized theme validation
      return isValidThemeId(theme) || theme.startsWith('custom-');
    }, {
      message: "Theme must be a known theme or start with 'custom-'",
    }),
});

// Schema for client-side preference updates (what users can change)
export const UserPreferencesUpdateSchema = UpdateUserPreferencesSchema.extend({
  // Add any additional client-side validation here
});

// Export types for use in components and API routes
export type UserPreferences = z.infer<typeof UserPreferencesSchema>;
export type CreateUserPreferences = z.infer<typeof CreateUserPreferencesSchema>;
export type UpdateUserPreferences = z.infer<typeof UpdateUserPreferencesSchema>;
export type UserPreferencesUpdate = z.infer<typeof UserPreferencesUpdateSchema>;

// Export available options for use in components
export const AVAILABLE_MODES = USER_PREFERENCES_VALUES.modes;
export const AVAILABLE_THEMES = THEME_IDS;
export const AVAILABLE_DEFAULT_PAGES = USER_PREFERENCES_VALUES.defaultPages;

// Helper function to get default preferences
export function getDefaultPreferences(userId: string): CreateUserPreferences {
  return {
    userId,
    mode: "system",
    theme: "default",
    defaultPage: "dashboard",
    sidebarCollapsed: false,
  };
}
