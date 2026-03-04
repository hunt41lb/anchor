// @/app/(main)/_components/dialogs/bookmarks/delete-bookmark-dialog.tsx

"use client"

import React from 'react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useBookmark } from '@/hooks/core/bookmarks'
import { logger } from '@/utils/logging/logger'
import { Trash2, ExternalLink } from 'lucide-react'

// =====================================
// Types
// =====================================

interface DeleteBookmarkDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceSlug: string
  bookmarkId: string
  bookmarkTitle?: string
  bookmarkUrl?: string
  onSuccess?: () => void
}

// =====================================
// Component
// =====================================

export function DeleteBookmarkDialog({
  open,
  onOpenChange,
  workspaceSlug,
  bookmarkId,
  bookmarkTitle,
  bookmarkUrl,
  onSuccess
}: DeleteBookmarkDialogProps) {
  // Only fetch bookmark data when dialog is open and we have valid params
  const shouldFetchBookmark = open && Boolean(workspaceSlug) && Boolean(bookmarkId)
  
  const { bookmark, deleteBookmark, isDeleting, isLoading } = useBookmark(
    workspaceSlug || '', 
    bookmarkId || '', 
    ['tags'],
    shouldFetchBookmark
  )

  // Use provided props or fallback to fetched data
  const displayTitle = bookmarkTitle || bookmark?.title || 'Unknown Bookmark'
  const displayUrl = bookmarkUrl || bookmark?.url
  const bookmarkTags = bookmark?.tags || []

  const handleDelete = async () => {
    if (!workspaceSlug || !bookmarkId) {
      logger.error('Missing required data for bookmark deletion', {
        workspaceSlug,
        bookmarkId
      })
      return
    }

    try {
      logger.info('Deleting bookmark', {
        workspaceSlug,
        bookmarkId,
        bookmarkTitle: displayTitle,
        bookmarkUrl: displayUrl
      })

      await deleteBookmark()

      logger.success('Bookmark deleted successfully', {
        bookmarkId,
        bookmarkTitle: displayTitle
      })

      // Close dialog
      onOpenChange(false)

      // Call success callback
      if (onSuccess) {
        onSuccess()
      }
    } catch (error) {
      logger.error('Failed to delete bookmark', {
        bookmarkId,
        bookmarkTitle: displayTitle,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  }

  const truncateUrl = (url: string, maxLength: number = 50) => {
    if (url.length <= maxLength) return url
    return `${url.substring(0, maxLength)}...`
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent 
        className="max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Trash2 className="h-4 w-4 text-destructive" />
            Delete Bookmark
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              <p>
                Are you sure you want to delete{' '}
                <span className="font-medium text-foreground">{displayTitle}</span>?
                This action cannot be undone.
              </p>

              {/* Bookmark URL */}
              {displayUrl && (
                <div className="rounded-lg border p-3 space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <ExternalLink className="h-3 w-3 text-muted-foreground" />
                    <span className="font-medium">URL:</span>
                  </div>
                  <p className="text-xs text-muted-foreground break-all">
                    {truncateUrl(displayUrl)}
                  </p>
                </div>
              )}

              {/* Tags Information */}
              {bookmarkTags.length > 0 && (
                <div className="rounded-lg border p-3 space-y-2">
                  <div className="text-sm font-medium">
                    Tagged with {bookmarkTags.length} {bookmarkTags.length === 1 ? 'tag' : 'tags'}:
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {bookmarkTags.slice(0, 5).map((bookmarkTag) => (
                      <Badge
                        key={bookmarkTag.tag.id}
                        variant="secondary"
                        className="text-xs flex items-center gap-1"
                      >
                        <div
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: bookmarkTag.tag.color }}
                        />
                        {bookmarkTag.tag.name}
                      </Badge>
                    ))}
                    {bookmarkTags.length > 5 && (
                      <Badge variant="secondary" className="text-xs">
                        +{bookmarkTags.length - 5} more
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    All tag associations will be removed.
                  </p>
                </div>
              )}

              {/* Loading state */}
              {isLoading && (
                <div className="space-y-3">
                  {/* URL Information skeleton */}
                  <div className="rounded-lg border p-3 space-y-2">
                    <div className="flex items-center gap-2 text-sm">
                      <ExternalLink className="h-3 w-3 text-muted-foreground" />
                      <span className="font-medium">URL:</span>
                    </div>
                    <Skeleton className="h-3 w-3/4" /> {/* URL skeleton */}
                  </div>

                  {/* Tags Information skeleton */}
                  <div className="rounded-lg border p-3 space-y-2">
                    <Skeleton className="h-4 w-32" /> {/* Tags header skeleton */}
                    <div className="flex flex-wrap gap-1">
                      <Skeleton className="h-5 w-16" /> {/* Tag badge skeleton */}
                      <Skeleton className="h-5 w-20" /> {/* Tag badge skeleton */}
                      <Skeleton className="h-5 w-14" /> {/* Tag badge skeleton */}
                    </div>
                    <Skeleton className="h-3 w-48" /> {/* Description skeleton */}
                  </div>
                </div>
              )}

              {/* Warning */}
              <div className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-sm">
                <Trash2 className="h-4 w-4 text-destructive mt-0.5 flex-shrink-0" />
                <div className="text-destructive">
                  <p className="font-medium">Warning</p>
                  <p>
                    This bookmark will be permanently deleted from your workspace. 
                    This action cannot be undone.
                  </p>
                </div>
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>
            Cancel
          </AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={isDeleting}
            onClick={handleDelete}
          >
            {isDeleting ? (
              <>Deleting...</>
            ) : (
              <>
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Bookmark
              </>
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}