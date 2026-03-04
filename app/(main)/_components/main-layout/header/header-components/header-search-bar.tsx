// @/app/(main)/_components/main-layout/header/header-components/header-search-bar.tsx

"use client"

import React from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SearchBarProps {
  onOpen: () => void
  workspaceSlug?: string
}

export function SearchBar({ onOpen, workspaceSlug }: SearchBarProps) {
  const isMac = typeof navigator !== 'undefined' && navigator.platform.includes('Mac')

  return (
    <button
      onClick={onOpen}
      className={cn(
        "relative group flex h-9 w-full max-w-sm items-center gap-2 rounded-md border bg-background/50 px-3 py-1 text-sm text-muted-foreground transition-colors",
        "hover:bg-accent hover:text-accent-foreground hover:border-muted-foreground/50",
        "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      )}
      disabled={!workspaceSlug}
    >
      <Search className="h-4 w-4 shrink-0" />
      <span className="flex-1 text-left">
        {workspaceSlug ? 'Search bookmarks, tags...' : 'Select a workspace to search'}
      </span>
      {workspaceSlug && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground/70">
          <kbd className="pointer-events-none h-5 select-none items-center gap-1 rounded border bg-muted/50 px-1.5 font-mono text-[10px] font-medium opacity-100 inline-flex">
            {isMac ? '⌘' : 'Ctrl'}
          </kbd>
          <kbd className="pointer-events-none h-5 select-none items-center gap-1 rounded border bg-muted/50 px-1.5 font-mono text-[10px] font-medium opacity-100 inline-flex">
            Space
          </kbd>
        </div>
      )}
    </button>
  )
}
