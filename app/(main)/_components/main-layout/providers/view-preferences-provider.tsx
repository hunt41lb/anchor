// @/app/(main)/_components/main-layout/providers/view-preferences-provider.tsx

"use client"

import { createContext, useContext, useState, useEffect, ReactNode } from "react"
import {
  ViewPreferences,
  DEFAULT_VIEW_PREFERENCES,
  getStoredPreferences,
  storePreferences,
  BookmarkSize,
  BookmarkLayout,
  IconSize,
  GridLayout,
  GroupBy,
  SortOrder
} from "@/utils/view-preferences"

interface ViewPreferencesContextType {
  preferences: ViewPreferences
  updateBookmarkSize: (size: BookmarkSize) => void
  updateBookmarkLayout: (layout: BookmarkLayout) => void
  updateIconSize: (size: IconSize) => void
  updateGridLayout: (layout: GridLayout) => void
  updateAnimations: (enabled: boolean) => void
  updateDisplayDensity: (density: "comfortable" | "cozy" | "compact") => void
  updateGroupingEnabled: (enabled: boolean) => void
  updateGroupBy: (groupBy: GroupBy) => void
  updateSortOrder: (sortOrder: SortOrder) => void
  resetToDefaults: () => void
}

const ViewPreferencesContext = createContext<ViewPreferencesContextType | undefined>(undefined)

export function ViewPreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<ViewPreferences>(DEFAULT_VIEW_PREFERENCES)
  const [isInitialized, setIsInitialized] = useState(false)

  // Load preferences from localStorage on mount
  useEffect(() => {
    const stored = getStoredPreferences()
    setPreferences(stored)
    setIsInitialized(true)
  }, [])

  // Save preferences to localStorage whenever they change
  useEffect(() => {
    if (isInitialized) {
      storePreferences(preferences)
    }
  }, [preferences, isInitialized])

  const updateBookmarkSize = (size: BookmarkSize) => {
    setPreferences(prev => ({ ...prev, bookmarkSize: size }))
  }

  const updateBookmarkLayout = (layout: BookmarkLayout) => {
    setPreferences(prev => ({ ...prev, bookmarkLayout: layout }))
  }

  const updateIconSize = (size: IconSize) => {
    setPreferences(prev => ({ ...prev, iconSize: size }))
  }

  const updateGridLayout = (layout: GridLayout) => {
    setPreferences(prev => ({ ...prev, gridLayout: layout }))
  }

  const updateAnimations = (enabled: boolean) => {
    setPreferences(prev => ({ ...prev, showAnimations: enabled }))
  }

  const updateDisplayDensity = (density: "comfortable" | "cozy" | "compact") => {
    setPreferences(prev => ({ ...prev, displayDensity: density }))
  }

  const updateGroupingEnabled = (enabled: boolean) => {
    setPreferences(prev => ({ ...prev, groupingEnabled: enabled }))
  }

  const updateGroupBy = (groupBy: GroupBy) => {
    setPreferences(prev => ({ ...prev, groupBy }))
  }

  const updateSortOrder = (sortOrder: SortOrder) => {
    setPreferences(prev => ({ ...prev, sortOrder }))
  }

  const resetToDefaults = () => {
    setPreferences(DEFAULT_VIEW_PREFERENCES)
  }

  return (
    <ViewPreferencesContext.Provider
      value={{
        preferences,
        updateBookmarkSize,
        updateBookmarkLayout,
        updateIconSize,
        updateGridLayout,
        updateAnimations,
        updateDisplayDensity,
        updateGroupingEnabled,
        updateGroupBy,
        updateSortOrder,
        resetToDefaults
      }}
    >
      {children}
    </ViewPreferencesContext.Provider>
  )
}

export function useViewPreferences() {
  const context = useContext(ViewPreferencesContext)
  if (context === undefined) {
    throw new Error("useViewPreferences must be used within a ViewPreferencesProvider")
  }
  return context
}
