// @/utils/view-preferences.ts

export type BookmarkSize = "default" | "expanded"
export type BookmarkLayout = "horizontal" | "vertical"
export type IconSize = "xs" | "sm" | "md" | "lg"
export type GridLayout = "auto" | "grid" | "list" | "2-cols" | "3-cols" | "4-cols" | "5-cols"
export type GroupBy = "domain" | "subdomain" | "status"
export type SortOrder = "alphabetical" | "recent" | "oldest"

export interface ViewPreferences {
  bookmarkSize: BookmarkSize
  bookmarkLayout: BookmarkLayout
  iconSize: IconSize
  gridLayout: GridLayout
  showAnimations: boolean
  displayDensity: "comfortable" | "cozy" | "compact"
  // Grouping preferences
  groupingEnabled: boolean
  groupBy: GroupBy
  // Sorting preferences
  sortOrder: SortOrder
}

export const DEFAULT_VIEW_PREFERENCES: ViewPreferences = {
  bookmarkSize: "default",
  bookmarkLayout: "horizontal",
  iconSize: "md",
  gridLayout: "auto",
  showAnimations: true,
  displayDensity: "comfortable",
  // Default grouping settings
  groupingEnabled: true,
  groupBy: "domain",
  // Default sorting settings
  sortOrder: "alphabetical"
}

export function getStoredPreferences(): ViewPreferences {
  if (typeof window === "undefined") return DEFAULT_VIEW_PREFERENCES

  const stored = localStorage.getItem("view-preferences")
  if (!stored) return DEFAULT_VIEW_PREFERENCES

  try {
    return { ...DEFAULT_VIEW_PREFERENCES, ...JSON.parse(stored) }
  } catch {
    return DEFAULT_VIEW_PREFERENCES
  }
}

export function storePreferences(preferences: ViewPreferences): void {
  if (typeof window === "undefined") return
  localStorage.setItem("view-preferences", JSON.stringify(preferences))
}

// Map our sort order preferences to bookmark API parameters
export function getSortParams(sortOrder: SortOrder): { sortBy: string; sortOrder: 'asc' | 'desc' } {
  switch (sortOrder) {
    case 'alphabetical':
      return { sortBy: 'title', sortOrder: 'asc' }
    case 'recent':
      return { sortBy: 'createdAt', sortOrder: 'desc' }
    case 'oldest':
      return { sortBy: 'createdAt', sortOrder: 'asc' }
    default:
      return { sortBy: 'title', sortOrder: 'asc' }
  }
}
