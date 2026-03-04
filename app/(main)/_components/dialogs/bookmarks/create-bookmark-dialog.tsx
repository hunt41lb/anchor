// @/app/(main)/_components/dialogs/bookmarks/create-bookmark-dialog.tsx

"use client"

import React, { useState } from 'react'
import { Plus } from 'lucide-react'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

import { type CreateBookmark } from '@/schemas/bookmark'
import { useCreateBookmark, type Bookmark } from '@/hooks/core/bookmarks'
import { BookmarkForm, type BookmarkFormData } from '@/app/(main)/_components/dialogs/bookmarks/bookmark-form'

// =====================================
// Types
// =====================================

interface CreateBookmarkDialogProps {
  children?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  workspaceSlug: string
  onSuccess?: (bookmark: Bookmark) => void
}


// =====================================
// Component
// =====================================

export function CreateBookmarkDialog({
  children,
  open,
  onOpenChange,
  workspaceSlug,
  onSuccess
}: CreateBookmarkDialogProps) {
  const [isOpen, setIsOpen] = useState(false)

  const { createBookmarkAsync, isCreating } = useCreateBookmark(workspaceSlug)

  // Use controlled open state if provided, otherwise use internal state
  const dialogOpen = open !== undefined ? open : isOpen
  const setDialogOpen = onOpenChange || setIsOpen


  // Handle form submission
  const handleSubmit = async (data: BookmarkFormData) => {
    if (!workspaceSlug) {
      return
    }

    try {
      // Prepare bookmark data
      const bookmarkData: CreateBookmark = {
        url: data.url.trim(),
        title: data.title.trim(),
        description: data.description?.trim() || undefined,
        favicon: data.favicon?.trim() || undefined, // Auto-fetched favicon for the main URL
        customIcon: data.customIcon?.trim() || undefined,
        // Store the user's input URL, not a processed favicon URL
        customFaviconUrl: data.customFaviconUrl?.trim() || undefined,
        isLocal: data.isLocal === true, // Always send boolean value
        isCustomIcon: data.isCustomIcon === true,
        ipAddress: data.ipAddress?.trim() || undefined,
        privateUrl: data.privateUrl?.trim() || undefined,
        publicUrl: data.publicUrl?.trim() || undefined,
        tagIds: data.tagIds && data.tagIds.length > 0 ? data.tagIds : undefined,
        skipAutoTagging: data.skipAutoTagging === true, // Pass skip auto-tagging flag
      }

      const result = await createBookmarkAsync(bookmarkData)

      // Close dialog
      setDialogOpen(false)

      // Call success callback
      if (onSuccess && result.bookmark) {
        onSuccess(result.bookmark)
      }
    } catch (error) {
      // Error handling is already done in the hook
      console.error('Failed to create bookmark:', error)
    }
  }

  return (
    <Dialog
      open={dialogOpen}
      onOpenChange={setDialogOpen}
    >
      <DialogTrigger asChild>
        {children || (
          <Button size="sm" className="h-8">
            <Plus className="h-4 w-4 mr-1" />
            New Bookmark
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="sm:max-w-[550px]" from="top">
        <DialogHeader>
          <DialogTitle>Add New Bookmark</DialogTitle>
          <DialogDescription>
            Save a link to your workspace for easy access and organization.
          </DialogDescription>
        </DialogHeader>

        <BookmarkForm
          mode="create"
          workspaceSlug={workspaceSlug}
          onSubmit={handleSubmit}
          isSubmitting={isCreating}
        >
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={isCreating}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isCreating}
            >
              {isCreating ? 'Creating...' : 'Create Bookmark'}
            </Button>
          </DialogFooter>
        </BookmarkForm>
      </DialogContent>
    </Dialog>
  )
}
