// @/app/(main)/_components/main-layout/header/main-header.tsx

"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import { HeaderBreadcrumb } from "./header-components/header-breadcrumb"
import { SearchBar } from "./header-components/header-search-bar"
import { CommandPalette } from "@/components/ui/command-palette"

export function MainHeader() {
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
  const params = useParams()
  const workspaceSlug = params.workspaceSlug as string

  // Global keyboard listener for Cmd/Ctrl + Space
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Check for Cmd (Mac) or Ctrl (Windows/Linux) + Space
      if ((event.metaKey || event.ctrlKey) && event.code === 'Space') {
        event.preventDefault()
        setCommandPaletteOpen(true)
      }
    }

    // Add event listener
    document.addEventListener('keydown', handleKeyDown)

    // Cleanup on unmount
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  return (
    <>
      <header className="flex h-16 shrink-0 items-center rounded-t-lg gap-2 border-b px-4 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        {/* Sidebar Toggle */}
        <SidebarTrigger className="-ml-1" />

        {/* Visual Separator */}
        <Separator orientation="vertical" className="mr-2 h-4" />

        {/* Breadcrumb Navigation - Far Left */}
        <HeaderBreadcrumb />

        {/* Spacer to push search to center-right */}
        <div className="flex-1" />

        {/* Search Bar */}
        <SearchBar
          onOpen={() => setCommandPaletteOpen(true)}
          workspaceSlug={workspaceSlug}
        />
      </header>

      {/* Command Palette */}
      <CommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        workspaceSlug={workspaceSlug}
      />
    </>
  )
}
