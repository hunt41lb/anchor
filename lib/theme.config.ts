// @/lib/themes.config.ts

/**
 * Central theme configuration
 * This is the single source of truth for all available themes in the application.
 * When adding a new theme, simply add it here and it will be available throughout the app.
 */

export const THEMES = {
  default: {
    id: 'default',
    name: 'Default',
    description: 'Clean and professional theme with balanced colors',
    cssClass: null, // Default theme doesn't apply a CSS class
    preview: {
      primary: 'oklch(0.623 0.214 259.815)',
      background: 'oklch(1 0 0)',
      accent: 'oklch(0.967 0.001 286.375)',
    },
  },
  bubblegum: {
    id: 'bubblegum',
    name: 'Bubblegum',
    description: 'Playful pink and purple theme with soft rounded edges',
    cssClass: 'theme-bubblegum',
    preview: {
      primary: 'oklch(0.6209 0.1801 348.1385)',
      background: 'oklch(0.9399 0.0203 345.6985)',
      accent: 'oklch(0.9195 0.0801 87.6670)',
    },
  },
  candyland: {
    id: 'candyland',
    name: 'Candyland',
    description: 'Sweet and colorful theme inspired by candy and treats',
    cssClass: 'theme-candyland',
    preview: {
      primary: 'oklch(0.8677 0.0735 7.0855)',
      background: 'oklch(0.9809 0.0025 228.7836)',
      accent: 'oklch(0.9680 0.2110 109.7692)',
    },
  },
  cyberpunk: {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    description: 'Dark futuristic theme with neon accents and sharp edges',
    cssClass: 'theme-cyberpunk',
    preview: {
      primary: 'oklch(0.6726 0.2904 341.4084)',
      background: 'oklch(0.9816 0.0017 247.8390)',
      accent: 'oklch(0.8903 0.1739 171.2690)',
    },
  },
  indigo: {
    id: 'indigo',
    name: 'Indigo',
    description: 'Elegant indigo theme with a modern touch',
    cssClass: 'theme-indigo',
    preview: {
      primary: 'oklch(58.5% 0.233 277.117)',
      background: 'oklch(21% 0.034 264.665)',
      accent: 'oklch(16.927% 0.02454 265.171)',
    },
  },
  'midnight-mist': {
    id: 'midnight-mist',
    name: 'Midnight Mist',
    description: 'Mystical dark theme with ethereal purple gradients and cosmic vibes',
    cssClass: 'theme-midnight-mist',
    preview: {
      primary: 'oklch(0.7879 0.0341 279.94)',
      background: 'oklch(0.05 0.01 270)',
      accent: 'oklch(0.5854 0.2041 277.12)',
    },
  },
} as const

/**
 * TypeScript types derived from the theme configuration
 */
export type ThemeId = keyof typeof THEMES
export type Theme = typeof THEMES[ThemeId]
export type ThemePreview = Theme['preview']

/**
 * Utility functions for working with themes
 */
export const getThemeIds = (): readonly ThemeId[] => Object.keys(THEMES) as readonly ThemeId[]

export const getThemes = (): readonly Theme[] => Object.values(THEMES)

export const getTheme = (id: ThemeId): Theme => THEMES[id]

export const getThemeByName = (name: string): Theme | undefined =>
  Object.values(THEMES).find(theme => theme.name.toLowerCase() === name.toLowerCase())

export const isValidThemeId = (themeId: string): themeId is ThemeId =>
  themeId in THEMES

export const getThemeCssClass = (themeId: ThemeId): string | null =>
  THEMES[themeId].cssClass

/**
 * Arrays and options for use in validation schemas and form components
 */
export const THEME_IDS = getThemeIds()

export const THEME_OPTIONS = getThemes().map(theme => ({
  value: theme.id,
  label: theme.name,
  description: theme.description,
}))

/**
 * For backwards compatibility with existing validation schemas
 */
export const AVAILABLE_THEMES = THEME_IDS

/**
 * Helper function to apply theme CSS class to document
 * This can be used in theme providers or components
 */
export const applyThemeCssClass = (themeId: ThemeId): void => {
  if (typeof document === 'undefined') return

  const root = document.documentElement

  // Remove all existing theme classes
  getThemes().forEach(theme => {
    if (theme.cssClass) {
      root.classList.remove(theme.cssClass)
    }
  })

  // Apply the new theme class if it exists
  const newThemeClass = getThemeCssClass(themeId)
  if (newThemeClass) {
    root.classList.add(newThemeClass)
  }
}

/**
 * Default theme configuration
 */
export const DEFAULT_THEME_ID: ThemeId = 'default'
export const DEFAULT_THEME = getTheme(DEFAULT_THEME_ID)
