// @/components/providers/mode-provider.tsx

"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"

// Simple provider for light/dark/system modes - no user preferences
export function ModeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      {children}
    </NextThemesProvider>
  )
}

import { useTheme } from 'next-themes'

// Simple hook for basic mode functionality
export const useMode = () => {
  const { theme, setTheme, resolvedTheme, systemTheme } = useTheme()

  return {
    mode: theme,
    setMode: setTheme,
    resolvedMode: resolvedTheme,
    systemMode: systemTheme,
  }
}
