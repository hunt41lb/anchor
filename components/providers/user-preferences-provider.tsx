// @/components/providers/user-preferences-provider.tsx

"use client"

import * as React from "react"
import { useTheme as useNextTheme } from 'next-themes'
import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { useUserPreferences } from '@/hooks/core/user/use-user'
import { ThemeId, isValidThemeId, applyThemeCssClass } from '@/lib/theme.config'
import { UpdateUserPreferences, AVAILABLE_MODES, AVAILABLE_DEFAULT_PAGES } from '@/schemas/user-preferences'

// Type guards for validation
const isValidMode = (mode: string): mode is 'dark' | 'light' | 'system' => {
  return (AVAILABLE_MODES as readonly string[]).includes(mode)
}

const isValidDefaultPage = (page: string): page is 'dashboard' | 'bookmarks' | 'last-visited' => {
  return (AVAILABLE_DEFAULT_PAGES as readonly string[]).includes(page)
}

// Enhanced context for all user preferences (minus sidebar)
interface UserPreferencesContextType {
  // Theme preferences
  colorScheme: ThemeId
  setColorScheme: (scheme: ThemeId) => Promise<void>

  // Mode preferences (integrates with ModeProvider)
  mode: string | undefined
  setMode: (mode: string) => Promise<void>
  resolvedMode: string | undefined
  systemMode: string | undefined

  // UI preferences
  defaultPage: string
  setDefaultPage: (page: string) => Promise<void>

  // State
  mounted: boolean
  isLoading: boolean

  // Bulk update function
  updatePreferences: (updates: UpdateUserPreferences) => Promise<void>
}

const UserPreferencesContext = createContext<UserPreferencesContextType | undefined>(undefined)

// Comprehensive provider for all user preferences
export function UserPreferencesProvider({ children }: { children: React.ReactNode }) {
  const nextTheme = useNextTheme()
  const { preferences, updatePreferences: updateUserPreferences, isLoading } = useUserPreferences()

  // Local state for immediate UI updates (removed sidebar)
  const [colorScheme, setColorSchemeState] = useState<ThemeId>('default')
  const [defaultPage, setDefaultPageState] = useState<'dashboard' | 'bookmarks' | 'last-visited'>('dashboard')
  const [mounted, setMounted] = useState(false)

  // Initialize on mount with localStorage fallbacks (removed sidebar)
  useEffect(() => {
    setMounted(true)

    // Load immediate fallbacks from localStorage
    const savedColorScheme = localStorage.getItem('colorScheme')
    if (savedColorScheme && isValidThemeId(savedColorScheme)) {
      setColorSchemeState(savedColorScheme)
      applyThemeCssClass(savedColorScheme)
    }

    const savedDefaultPage = localStorage.getItem('defaultPage')
    if (savedDefaultPage && isValidDefaultPage(savedDefaultPage)) {
      setDefaultPageState(savedDefaultPage)
    }
  }, [])

  // Sync with user preferences when available (removed sidebar)
  useEffect(() => {
    if (!preferences || !mounted || isLoading) return

    // Sync theme mode - only if different
    if (preferences.mode && preferences.mode !== nextTheme.theme) {
      nextTheme.setTheme(preferences.mode)
    }

    // Sync color scheme - only if different
    if (preferences.theme && isValidThemeId(preferences.theme) && preferences.theme !== colorScheme) {
      setColorSchemeState(preferences.theme)
      applyThemeCssClass(preferences.theme)
    }

    // Sync default page
    if (preferences.defaultPage !== defaultPage) {
      setDefaultPageState(preferences.defaultPage)
    }
  }, [preferences, mounted, isLoading, nextTheme, colorScheme, defaultPage])

  // Apply changes to localStorage and DOM
  useEffect(() => {
    if (!mounted) return
    applyThemeCssClass(colorScheme)
    localStorage.setItem('colorScheme', colorScheme)
  }, [colorScheme, mounted])

  useEffect(() => {
    if (!mounted) return
    localStorage.setItem('defaultPage', defaultPage)
  }, [defaultPage, mounted])

  // Preference update functions
  const setColorScheme = useCallback(async (newScheme: ThemeId) => {
    if (!isValidThemeId(newScheme)) {
      console.warn('Invalid theme ID:', newScheme)
      return
    }

    // Immediate UI update
    setColorSchemeState(newScheme)
    applyThemeCssClass(newScheme)
    localStorage.setItem('colorScheme', newScheme)

    // Persist to database
    try {
      await updateUserPreferences({ theme: newScheme })
    } catch (error) {
      console.warn('Failed to save theme preference:', error)
    }
  }, [updateUserPreferences])

  const setMode = useCallback(async (newMode: string) => {
    if (!isValidMode(newMode)) {
      console.warn('Invalid theme mode:', newMode)
      return
    }

    // Immediate UI update
    nextTheme.setTheme(newMode)

    // Persist to database
    try {
      await updateUserPreferences({ mode: newMode })
    } catch (error) {
      console.warn('Failed to save mode preference:', error)
    }
  }, [nextTheme, updateUserPreferences])

  const setDefaultPage = useCallback(async (page: string) => {
    if (!isValidDefaultPage(page)) {
      console.warn('Invalid default page:', page)
      return
    }

    // Immediate UI update
    setDefaultPageState(page)
    localStorage.setItem('defaultPage', page)

    // Persist to database
    try {
      await updateUserPreferences({ defaultPage: page })
    } catch (error) {
      console.warn('Failed to save default page preference:', error)
    }
  }, [updateUserPreferences])

  // Bulk update function for efficiency (removed sidebar)
  const updatePreferences = useCallback(async (updates: UpdateUserPreferences) => {
    // Apply immediate updates with validation
    if (updates.theme && isValidThemeId(updates.theme)) {
      setColorSchemeState(updates.theme)
      applyThemeCssClass(updates.theme)
      localStorage.setItem('colorScheme', updates.theme)
    }

    if (updates.mode && isValidMode(updates.mode)) {
      nextTheme.setTheme(updates.mode)
    }

    if (updates.defaultPage && isValidDefaultPage(updates.defaultPage)) {
      setDefaultPageState(updates.defaultPage)
      localStorage.setItem('defaultPage', updates.defaultPage)
    }

    // Single database call
    try {
      await updateUserPreferences(updates)
    } catch (error) {
      console.warn('Failed to save preferences:', error)
    }
  }, [updateUserPreferences, nextTheme])

  const contextValue: UserPreferencesContextType = {
    // Theme preferences
    colorScheme,
    setColorScheme,

    // Mode preferences
    mode: nextTheme.theme,
    setMode,
    resolvedMode: nextTheme.resolvedTheme,
    systemMode: nextTheme.systemTheme,

    // UI preferences (removed sidebar)
    defaultPage,
    setDefaultPage,

    // State
    mounted,
    isLoading,

    // Bulk updates
    updatePreferences,
  }

  return (
    <UserPreferencesContext.Provider value={contextValue}>
      {children}
    </UserPreferencesContext.Provider>
  )
}

// Main hook for user preferences
export const useUserPreferencesContext = () => {
  const context = useContext(UserPreferencesContext)

  if (context === undefined) {
    throw new Error('useUserPreferencesContext must be used within a UserPreferencesProvider')
  }

  return context
}

// Convenience hooks for specific preferences (removed sidebar)
export const useUserColorScheme = () => {
  const { colorScheme, setColorScheme, mounted } = useUserPreferencesContext()
  return { colorScheme, setColorScheme, mounted }
}

export const useUserMode = () => {
  const { mode, setMode, resolvedMode, systemMode, mounted } = useUserPreferencesContext()
  return { mode, setMode, resolvedMode, systemMode, mounted }
}

export const useUserDefaultPage = () => {
  const { defaultPage, setDefaultPage, mounted } = useUserPreferencesContext()
  return { defaultPage, setDefaultPage, mounted }
}
