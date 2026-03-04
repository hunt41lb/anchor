// @/app/(main)/_components/dialogs/bookmarks/edit-bookmark-dialog.tsx

"use client"

import React from 'react'
import { Edit } from 'lucide-react'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

import { type UpdateBookmark } from '@/schemas/bookmark'
import { useBookmark } from '@/hooks/core/bookmarks'
import { logger } from '@/utils/logging/logger'
import { BookmarkForm, type BookmarkFormData } from '@/app/(main)/_components/dialogs/bookmarks/bookmark-form'

// =====================================
// Types
// =====================================

interface EditBookmarkDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceSlug: string
  bookmarkId: string
  onSuccess?: () => void
}


// =====================================
// Component
// =====================================

export function EditBookmarkDialog({
  open,
  onOpenChange,
  workspaceSlug,
  bookmarkId,
  onSuccess
}: EditBookmarkDialogProps) {
  // Only fetch bookmark data when dialog is open and we have valid params
  const shouldFetchBookmark = open && Boolean(workspaceSlug) && Boolean(bookmarkId)

  const { bookmark, updateBookmark, isUpdating, isLoading } = useBookmark(
    workspaceSlug || '',
    bookmarkId || '',
    ['tags'],
    shouldFetchBookmark
  )

  // Get initial form data from bookmark
  const initialData: Partial<BookmarkFormData> = bookmark ? {
    url: bookmark.url,
    title: bookmark.title,
    description: bookmark.description || '',
    favicon: bookmark.favicon || '',
    // Combine customIcon and customFaviconUrl into a single field
    customIcon: bookmark.customFaviconUrl || bookmark.customIcon || '',
    customFaviconUrl: undefined, // This will be set automatically by the form logic
    isCustomIcon: bookmark.isCustomIcon || false,
    isLocal: bookmark.isLocal || false,
    ipAddress: bookmark.ipAddress || '',
    privateUrl: bookmark.privateUrl || undefined,
    publicUrl: bookmark.publicUrl || undefined,
  } : {}

  const initialTags = bookmark?.tags?.map(bt => bt.tag.id) || []

  const handleSubmit = async (data: BookmarkFormData) => {
    if (!workspaceSlug || !bookmarkId) {
      logger.error('Missing required data for bookmark update', {
        workspaceSlug,
        bookmarkId
      })
      return
    }

    if (!bookmark) {
      logger.error('Bookmark data not loaded', {
        workspaceSlug,
        bookmarkId,
        isLoading
      })
      return
    }

    try {
      // Only include changed fields
      const updatedFields: UpdateBookmark = {}

      if (data.url && data.url.trim() !== bookmark.url) {
        updatedFields.url = data.url.trim()
      }

      if (data.title && data.title.trim() !== bookmark.title) {
        updatedFields.title = data.title.trim()
      }

      if (data.description !== bookmark.description) {
        updatedFields.description = data.description || undefined
      }

      if (data.customIcon !== (bookmark.customIcon || '')) {
        updatedFields.customIcon = data.customIcon || undefined
      }

      if (data.customFaviconUrl !== (bookmark.customFaviconUrl || '')) {
        updatedFields.customFaviconUrl = data.customFaviconUrl || undefined
      }

      if (data.isCustomIcon !== bookmark.isCustomIcon) {
        updatedFields.isCustomIcon = data.isCustomIcon
      }

      if (data.isLocal !== bookmark.isLocal) {
        updatedFields.isLocal = data.isLocal
      }

      if (data.ipAddress !== (bookmark.ipAddress || '')) {
        updatedFields.ipAddress = data.ipAddress || undefined
      }

      if (data.privateUrl !== (bookmark.privateUrl || '')) {
        updatedFields.privateUrl = data.privateUrl || undefined
      }

      if (data.publicUrl !== (bookmark.publicUrl || '')) {
        updatedFields.publicUrl = data.publicUrl || undefined
      }

      // Check for tag changes
      const currentTagIds = bookmark.tags?.map(bt => bt.tag.id) || []
      const newTagIds = data.tagIds || []
      const tagsChanged = newTagIds.length !== currentTagIds.length ||
                         !newTagIds.every(id => currentTagIds.includes(id))

      // Only update if there are actual changes
      if (Object.keys(updatedFields).length === 0 && !tagsChanged) {
        logger.info('No changes detected, closing dialog', { bookmarkId })
        onOpenChange(false)
        return
      }

      logger.info('Updating bookmark', {
        bookmarkId,
        bookmarkTitle: bookmark.title,
        updatedFields: Object.keys(updatedFields),
        tagsChanged
      })

      await updateBookmark({
        bookmarkData: Object.keys(updatedFields).length > 0 ? updatedFields : undefined,
        replaceTags: tagsChanged ? newTagIds : undefined
      })

      // Close dialog
      onOpenChange(false)

      // Call success callback
      if (onSuccess) {
        onSuccess()
      }
    } catch (error) {
      logger.error('Failed to update bookmark', {
        bookmarkId,
        bookmarkTitle: bookmark?.title,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  }

  if (isLoading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="max-w-2xl max-h-[80vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-4 w-4" />
              Edit Bookmark
            </DialogTitle>
            <DialogDescription>
              Loading bookmark details...
            </DialogDescription>
          </DialogHeader>

          {/* Skeleton Form */}
          <div className="space-y-4">
            {/* URL field skeleton */}
            <div className="space-y-2">
              <Skeleton className="h-4 w-8" /> {/* Label */}
              <Skeleton className="h-10 w-full" /> {/* Input with icon */}
              <Skeleton className="h-3 w-3/4" /> {/* Description */}
            </div>

            {/* Title field skeleton */}
            <div className="space-y-2">
              <Skeleton className="h-4 w-10" /> {/* Label */}
              <Skeleton className="h-10 w-full" /> {/* Input */}
              <Skeleton className="h-3 w-2/3" /> {/* Description */}
            </div>

            {/* Description field skeleton */}
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" /> {/* Label */}
              <Skeleton className="h-20 w-full" /> {/* Textarea */}
              <Skeleton className="h-3 w-1/2" /> {/* Description */}
            </div>

            {/* Additional Fields toggle skeleton */}
            <div className="space-y-3">
              <Skeleton className="h-5 w-32" /> {/* Toggle button */}
            </div>

            {/* Tags field skeleton */}
            <div className="space-y-2">
              <Skeleton className="h-4 w-16" /> {/* Label */}
              <Skeleton className="h-10 w-full" /> {/* Tags selector */}
            </div>
          </div>

          {/* Footer skeleton */}
          <div className="flex justify-end gap-2 mt-6">
            <Skeleton className="h-10 w-16" /> {/* Cancel button */}
            <Skeleton className="h-10 w-24" /> {/* Save Changes button */}
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  if (!bookmark) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="max-w-md"
          onClick={(e) => e.stopPropagation()}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-4 w-4" />
              Edit Bookmark
            </DialogTitle>
            <DialogDescription>
              Bookmark not found.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => onOpenChange(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-2xl max-h-[80vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Edit className="h-4 w-4" />
            Edit Bookmark
          </DialogTitle>
          <DialogDescription>
            Update the details for this bookmark.
          </DialogDescription>
        </DialogHeader>

        <BookmarkForm
          mode="update"
          workspaceSlug={workspaceSlug}
          initialData={initialData}
          initialTags={initialTags}
          onSubmit={handleSubmit}
          isSubmitting={isUpdating}
        >
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isUpdating}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isUpdating}
            >
              {isUpdating ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </BookmarkForm>
      </DialogContent>
    </Dialog>
  )
}
