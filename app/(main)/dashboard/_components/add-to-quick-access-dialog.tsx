// @/app/(main)/dashboard/_components/add-to-quick-access-dialog.tsx

"use client"

import React, { useState, useMemo, useEffect } from 'react'
import { Search, Plus, Check, Loader2, Star } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { useQuickAccess } from '@/hooks/core/bookmarks'
import { useWorkspaces } from '@/hooks/core/workspaces'
import { BookmarkIcon } from '@/app/(main)/_components/ui/bookmark-components/bookmark-icon'
import { cn } from '@/lib/utils'
import { MotionEffect } from '@/components/animations/motion-effect'

// Types for bookmarks from all workspaces
interface BookmarkFromWorkspace {
  id: string
  title: string
  url: string
  fullDomain: string
  favicon: string | null
  workspaceId: string
  workspaceName: string
  workspaceSlug: string
}

interface AddToQuickAccessDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentQuickAccessIds: string[]
  onAddBookmarks: () => void // Simplified - no need to pass bookmarks, just trigger refresh
}

export function AddToQuickAccessDialog({
  open,
  onOpenChange,
  currentQuickAccessIds,
  onAddBookmarks,
}: AddToQuickAccessDialogProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedBookmarkIds, setSelectedBookmarkIds] = useState<Set<string>>(new Set())
  const [allBookmarks, setAllBookmarks] = useState<BookmarkFromWorkspace[]>([])
  const [isLoadingBookmarks, setIsLoadingBookmarks] = useState(false)

  const { workspaces, isLoading } = useWorkspaces()
  const { bulkAddToQuickAccess, isBulkAdding } = useQuickAccess()

  // Fetch bookmarks from all workspaces
  useEffect(() => {
    if (!open || workspaces.length === 0) return

    const fetchAllBookmarks = async () => {
      setIsLoadingBookmarks(true)
      try {
        const bookmarkPromises = workspaces.map(async (workspace) => {
          const response = await fetch(`/api/core/workspaces/${workspace.slug}/bookmarks?page=1&limit=100&sortBy=createdAt&sortOrder=desc`)
          if (!response.ok) {
            console.warn(`Failed to fetch bookmarks from workspace ${workspace.slug}`)
            return []
          }
          const data = await response.json()
          return (data.bookmarks || []).map((bookmark: {
            id: string
            title: string
            url: string
            fullDomain: string
            favicon: string | null
            workspaceId: string
          }): BookmarkFromWorkspace => ({
            ...bookmark,
            workspaceName: workspace.name,
            workspaceSlug: workspace.slug,
          }))
        })

        const results = await Promise.all(bookmarkPromises)
        const allBookmarksFlat = results.flat()
        setAllBookmarks(allBookmarksFlat)
      } catch (error) {
        console.error('Failed to fetch bookmarks from all workspaces:', error)
      } finally {
        setIsLoadingBookmarks(false)
      }
    }

    fetchAllBookmarks()
  }, [open, workspaces])

  // Filter bookmarks that are not already in quick access
  const availableBookmarks = useMemo(() => {
    return allBookmarks.filter((bookmark) =>
      !currentQuickAccessIds.includes(bookmark.id)
    )
  }, [allBookmarks, currentQuickAccessIds])

  // Filter by search query
  const filteredBookmarks = useMemo(() => {
    if (!searchQuery) return availableBookmarks

    const query = searchQuery.toLowerCase()
    return availableBookmarks.filter((bookmark) =>
      bookmark.title.toLowerCase().includes(query) ||
      bookmark.url.toLowerCase().includes(query) ||
      bookmark.fullDomain.toLowerCase().includes(query) ||
      bookmark.workspaceName.toLowerCase().includes(query)
    )
  }, [availableBookmarks, searchQuery])

  const handleToggleBookmark = (bookmarkId: string) => {
    setSelectedBookmarkIds(prev => {
      const newSet = new Set(prev)
      if (newSet.has(bookmarkId)) {
        newSet.delete(bookmarkId)
      } else {
        newSet.add(bookmarkId)
      }
      return newSet
    })
  }

  const handleAddSelected = async () => {
    if (selectedBookmarkIds.size === 0) return

    try {
      // Create requests with proper workspace slug for each bookmark
      const bookmarkRequests = Array.from(selectedBookmarkIds).map(bookmarkId => {
        const bookmark = allBookmarks.find(b => b.id === bookmarkId)
        if (!bookmark) {
          console.error(`Bookmark with id ${bookmarkId} not found`)
          return null
        }
        return {
          bookmarkId,
          workspaceSlug: bookmark.workspaceSlug
        }
      }).filter(Boolean) as Array<{ bookmarkId: string; workspaceSlug: string }>
      
      await bulkAddToQuickAccess(bookmarkRequests)

      // Trigger refresh in parent component
      onAddBookmarks()
      setSelectedBookmarkIds(new Set())
      setSearchQuery('')
      onOpenChange(false)
    } catch (error) {
      // Error handling is done in the hook via toast
      console.error('Failed to add bookmarks to quick access:', error)
    }
  }

  const handleCancel = () => {
    setSelectedBookmarkIds(new Set())
    setSearchQuery('')
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[85vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Star className="h-5 w-5 text-primary" />
            Add to Quick Access
          </DialogTitle>
          <DialogDescription>
            Select bookmarks to pin to your quick access panel for faster navigation
          </DialogDescription>
        </DialogHeader>

        {/* Search Input */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search bookmarks across all workspaces..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Selected Count Badge */}
        {selectedBookmarkIds.size > 0 && (
          <div className="flex items-center justify-between">
            <Badge variant="secondary" className="gap-1">
              <Check className="h-3 w-3" />
              {selectedBookmarkIds.size} selected
            </Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedBookmarkIds(new Set())}
            >
              Clear selection
            </Button>
          </div>
        )}

        {/* Bookmarks List */}
        <ScrollArea className="flex-1 overflow-y-auto">
          <div className="pr-4">
            {isLoading || isLoadingBookmarks ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : filteredBookmarks.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">
                  {searchQuery
                    ? 'No bookmarks found matching your search'
                    : availableBookmarks.length === 0
                    ? 'All bookmarks are already in quick access'
                    : 'No bookmarks available'}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
              {filteredBookmarks.map((bookmark, index) => (
                <MotionEffect
                  key={bookmark.id}
                  fade={{ initialOpacity: 0, opacity: 1 }}
                  slide={{ direction: 'right', offset: 10 }}
                  delay={Math.min(index * 0.02, 0.2)}
                  transition={{ type: 'spring', stiffness: 200, damping: 25 }}
                >
                  <div
                    onClick={() => handleToggleBookmark(bookmark.id)}
                    className={cn(
                      "relative group cursor-pointer rounded-lg border p-4",
                      "transition-all duration-200",
                      "hover:shadow-md hover:scale-[1.01]",
                      selectedBookmarkIds.has(bookmark.id)
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50"
                    )}
                  >
                    {/* Selection Indicator */}
                    <div
                      className={cn(
                        "absolute -top-2 -right-2 rounded-full p-1",
                        "transition-all duration-200",
                        selectedBookmarkIds.has(bookmark.id)
                          ? "bg-primary text-primary-foreground scale-100"
                          : "bg-muted scale-0"
                      )}
                    >
                      <Check className="h-3 w-3" />
                    </div>

                    {/* Bookmark Content */}
                    <div className="flex items-center gap-3">
                      {/* Favicon */}
                      <BookmarkIcon 
                        type="link"
                        faviconUrl={bookmark.favicon}
                        size="sm"
                        className="flex-shrink-0"
                      />
                      
                      {/* Text Content */}
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-sm truncate">
                          {bookmark.title}
                        </h4>
                        <p className="text-xs text-muted-foreground truncate">
                          {bookmark.fullDomain}
                        </p>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          <span className="inline-flex items-center gap-1">
                            <Badge variant="outline" className="text-xs px-1.5 py-0.5 h-auto">
                              {bookmark.workspaceName}
                            </Badge>
                          </span>
                        </p>
                      </div>
                      
                      {/* Selection Checkbox */}
                      <div className={cn(
                        "w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0",
                        selectedBookmarkIds.has(bookmark.id)
                          ? "bg-primary border-primary"
                          : "border-border"
                      )}>
                        {selectedBookmarkIds.has(bookmark.id) && (
                          <Check className="h-3 w-3 text-primary-foreground" />
                        )}
                      </div>
                    </div>
                  </div>
                </MotionEffect>
              ))}
            </div>
          )}
          </div>
        </ScrollArea>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={handleCancel}>
            Cancel
          </Button>
          <Button
            onClick={handleAddSelected}
            disabled={selectedBookmarkIds.size === 0 || isBulkAdding}
          >
            {isBulkAdding ? (
              <>
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                Adding...
              </>
            ) : (
              <>
                <Plus className="h-4 w-4 mr-1" />
                Add {selectedBookmarkIds.size > 0 && `(${selectedBookmarkIds.size})`}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
