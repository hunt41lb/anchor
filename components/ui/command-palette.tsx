// @/components/ui/command-palette.tsx

"use client"

import React, { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  Search,
  Bookmark,
  Plus,
  ArrowRight
} from 'lucide-react'

import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
} from '@/components/ui/command'
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { useWorkspaceSearch } from '@/hooks/core/workspaces/use-workspace-search'
import { CreateBookmarkDialog } from '@/app/(main)/_components/dialogs/bookmarks/create-bookmark-dialog'
import { CreateTagDialog } from '@/app/(main)/_components/dialogs/tags/create-tag-dialog'

// =====================================
// Types
// =====================================

export interface SearchResult {
  id: string
  type: 'bookmark' | 'tag' | 'action' | 'workspace'
  title: string
  subtitle?: string
  url?: string
  icon?: string
  color?: string
  badges?: Array<{ name: string; color: string }>
  bookmarkCount?: number
  workspaceName?: string
  workspaceSlug?: string
  action?: () => void
}

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceSlug?: string
}

// =====================================
// Quick Actions (generated dynamically with real actions)
// =====================================

// =====================================
// Component
// =====================================

export function CommandPalette({
  open,
  onOpenChange,
  workspaceSlug
}: CommandPaletteProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [createBookmarkOpen, setCreateBookmarkOpen] = useState(false)
  const [createTagOpen, setCreateTagOpen] = useState(false)
  const router = useRouter()

  // Use real search hook - always enable global search for universal results
  const {
    results,
    isLoading,
    isError
  } = useWorkspaceSearch({
    workspaceSlug: workspaceSlug || 'global',
    query: searchQuery,
    types: ['bookmarks', 'tags', 'actions', 'workspaces'], // Always include all types
    limit: 20,
    global: true // Always enable global search for universal access
  })

  // Generate quick actions with real functionality
  const getQuickActions = (): SearchResult[] => [
    {
      id: 'create-bookmark',
      type: 'action',
      title: 'Create Bookmark',
      subtitle: 'Add a new bookmark to your workspace',
      action: () => {
        onOpenChange(false) // Close command palette first
        setCreateBookmarkOpen(true)
      }
    },
    {
      id: 'create-tag',
      type: 'action',
      title: 'Create Tag',
      subtitle: 'Add a new tag for organizing',
      action: () => {
        onOpenChange(false) // Close command palette first
        setCreateTagOpen(true)
      }
    }
  ]

  // Combined search results with fallback actions
  // Map API actions to include executable functions
  const searchResults = {
    bookmarks: results.bookmarks,
    tags: results.tags,
    workspaces: results.workspaces || [],
    actions: searchQuery.trim()
      ? results.actions.map(action => ({
          ...action,
          action: action.id === 'create-bookmark'
            ? () => {
                onOpenChange(false)
                setCreateBookmarkOpen(true)
              }
            : action.id === 'create-tag'
            ? () => {
                onOpenChange(false)
                setCreateTagOpen(true)
              }
            : undefined
        }))
      : getQuickActions()
  }

  // Handle result selection
  const handleSelect = useCallback((result: SearchResult) => {
    if (result.type === 'action' && result.action) {
      result.action()
    } else if (result.type === 'bookmark' && result.url) {
      window.open(result.url, '_blank')
    } else if (result.type === 'tag' && result.workspaceSlug && result.url) {
      router.push(`/workspaces/${result.workspaceSlug}/tags/${result.url}`)
    } else if (result.type === 'workspace' && result.url) {
      router.push(result.url)
    }

    // Close the palette after selection
    onOpenChange(false)
    setSearchQuery('')
  }, [router, onOpenChange])

  // Reset search when dialog closes
  useEffect(() => {
    if (!open) {
      setSearchQuery('')
    }
  }, [open])

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="overflow-hidden p-0 shadow-lg max-w-[640px]">
          <DialogTitle className="sr-only">Command Palette</DialogTitle>
          <Command shouldFilter={false}> {/* We handle filtering ourselves */}
          <div className="flex items-center border-b px-3">
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <CommandInput
              placeholder="Search bookmarks, tags, or type a command..."
              value={searchQuery}
              onValueChange={setSearchQuery}
              className="border-0 outline-none ring-0 focus:ring-0"
            />
            {!searchQuery && (
              <div className="flex items-center gap-1 pr-3 text-xs text-muted-foreground">
                <kbd className="pointer-events-none h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 inline-flex">
                  {typeof navigator !== 'undefined' && navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'}
                </kbd>
                <kbd className="pointer-events-none h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 inline-flex">
                  Space
                </kbd>
              </div>
            )}
          </div>

          <CommandList className="max-h-[400px]">
            {/* Show custom empty state when appropriate */}
            {(searchQuery.trim() && !isLoading && searchResults.bookmarks.length === 0 &&
               searchResults.tags.length === 0 && searchResults.actions.length === 0 && searchResults.workspaces.length === 0) && (
              <CommandEmpty>
                <div className="flex flex-col items-center justify-center py-6 text-center">
                  {isLoading ? (
                    <>
                      <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary mb-2" />
                      <p className="text-sm font-medium">Searching...</p>
                    </>
                  ) : isError ? (
                    <>
                      <Search className="h-8 w-8 text-muted-foreground mb-2" />
                      <p className="text-sm font-medium">Search error</p>
                      <p className="text-xs text-muted-foreground">
                        Failed to search
                      </p>
                    </>
                  ) : (
                    <>
                      <Search className="h-8 w-8 text-muted-foreground mb-2" />
                      <p className="text-sm font-medium">No results found</p>
                      <p className="text-xs text-muted-foreground">
                        Try searching for bookmarks, tags, workspaces, or actions
                      </p>
                    </>
                  )}
                </div>
              </CommandEmpty>
            )}

            {/* Quick Actions */}
            {workspaceSlug && searchResults.actions.length > 0 && (
              <CommandGroup heading="Quick Actions">
                {searchResults.actions.map((action) => (
                  <CommandItem
                    key={action.id}
                    value={action.title}
                    onSelect={() => handleSelect(action)}
                    className="flex items-center gap-3 px-3 py-2"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                      <Plus className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium">{action.title}</div>
                      {action.subtitle && (
                        <div className="text-xs text-muted-foreground truncate">
                          {action.subtitle}
                        </div>
                      )}
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {/* Bookmarks */}
            {searchResults.bookmarks.length > 0 && (
              <>
                {searchResults.actions.length > 0 && <CommandSeparator />}
                <CommandGroup heading="Bookmarks">
                  {searchResults.bookmarks.map((bookmark) => (
                    <CommandItem
                      key={bookmark.id}
                      value={bookmark.title}
                      onSelect={() => handleSelect(bookmark)}
                      className="flex items-center gap-3 px-3 py-2"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10">
                        <Bookmark className="h-4 w-4 text-blue-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{bookmark.title}</div>
                        {bookmark.subtitle && (
                          <div className="text-xs text-muted-foreground truncate">
                            {bookmark.subtitle}
                          </div>
                        )}
                        {(bookmark.badges && bookmark.badges.length > 0) || bookmark.workspaceName ? (
                          <div className="flex items-center gap-2 mt-1">
                            {/* Badges */}
                            {bookmark.badges && bookmark.badges.length > 0 && (
                              <div className="flex gap-1">
                                {bookmark.badges.slice(0, 2).map((badge) => (
                                  <Badge
                                    key={badge.name}
                                    variant="secondary"
                                    className="text-xs h-4 px-1 border-0"
                                    style={{
                                      backgroundColor: badge.color || '#6B7280',
                                      color: '#ffffff'
                                    }}
                                  >
                                    {badge.name}
                                  </Badge>
                                ))}
                                {bookmark.badges.length > 2 && (
                                  <Badge variant="secondary" className="text-xs h-4 px-1">
                                    +{bookmark.badges.length - 2}
                                  </Badge>
                                )}
                              </div>
                            )}
                            
                            {/* Workspace name */}
                            {bookmark.workspaceName && (
                              <div className="text-xs text-muted-foreground/70 flex-shrink-0">
                                in {bookmark.workspaceName}
                              </div>
                            )}
                          </div>
                        ) : null}
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}

            {/* Tags */}
            {searchResults.tags.length > 0 && (
              <>
                {(searchResults.actions.length > 0 || searchResults.bookmarks.length > 0) && (
                  <CommandSeparator />
                )}
                <CommandGroup heading="Tags">
                  {searchResults.tags.map((tag) => (
                    <CommandItem
                      key={tag.id}
                      value={tag.title}
                      onSelect={() => handleSelect(tag)}
                      className="flex items-center gap-3 px-3 py-2"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg">
                        <div
                          className="h-4 w-4 rounded-full"
                          style={{ backgroundColor: tag.color || '#6B7280' }}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium">{tag.title}</div>
                        {tag.subtitle && (
                          <div className="text-xs text-muted-foreground">
                            {tag.subtitle}
                          </div>
                        )}
                        {tag.workspaceName && (
                          <div className="text-xs text-muted-foreground/70">
                            in {tag.workspaceName}
                          </div>
                        )}
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}

            {/* Workspaces */}
            {searchResults.workspaces.length > 0 && (
              <>
                {(searchResults.actions.length > 0 || searchResults.bookmarks.length > 0 || searchResults.tags.length > 0) && (
                  <CommandSeparator />
                )}
                <CommandGroup heading="Workspaces">
                  {searchResults.workspaces.map((workspace) => (
                    <CommandItem
                      key={workspace.id}
                      value={workspace.title}
                      onSelect={() => handleSelect(workspace)}
                      className="flex items-center gap-3 px-3 py-2"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                        <div className="h-4 w-4 rounded bg-primary/20" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium">{workspace.title}</div>
                        {workspace.subtitle && (
                          <div className="text-xs text-muted-foreground">
                            {workspace.subtitle}
                          </div>
                        )}
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>

          {/* Footer */}
          <div className="border-t px-3 py-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1">
                  <kbd className="pointer-events-none h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 inline-flex">
                    ↑↓
                  </kbd>
                  <span>navigate</span>
                </div>
                <div className="flex items-center gap-1">
                  <kbd className="pointer-events-none h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 inline-flex">
                    ↵
                  </kbd>
                  <span>select</span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <kbd className="pointer-events-none h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 inline-flex">
                  esc
                </kbd>
                <span>close</span>
              </div>
            </div>
          </div>
        </Command>
        </DialogContent>
      </Dialog>

    {/* Dialog Components for Quick Actions - Only show when we have a workspace */}
    {workspaceSlug && workspaceSlug !== 'global' && (
      <>
        <CreateBookmarkDialog
          open={createBookmarkOpen}
          onOpenChange={setCreateBookmarkOpen}
          workspaceSlug={workspaceSlug}
          onSuccess={() => {
            setCreateBookmarkOpen(false)
          }}
        >
          <span style={{ display: 'none' }} />
        </CreateBookmarkDialog>

        <CreateTagDialog
          open={createTagOpen}
          onOpenChange={setCreateTagOpen}
          workspaceSlug={workspaceSlug}
          onSuccess={() => {
            setCreateTagOpen(false)
          }}
        />
      </>
    )}
    </>
  )
}
