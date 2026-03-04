// @/app/(main)/_components/ui/bookmark-components/bookmark-settings.tsx

"use client"

import { useState } from 'react'
import { Ellipsis, Edit, Trash2, ExternalLink } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EditBookmarkDialog, DeleteBookmarkDialog } from '@/app/(main)/_components/dialogs/bookmarks'

interface BookmarkSettingsProps {
  className?: string
  size?: 'sm' | 'md' | 'lg'
  workspaceSlug: string
  bookmarkId: string
  bookmarkTitle?: string
  bookmarkUrl?: string
  onSuccess?: () => void
}

export function BookmarkSettings({
  className,
  size = 'md',
  workspaceSlug,
  bookmarkId,
  bookmarkTitle,
  bookmarkUrl,
  onSuccess
}: BookmarkSettingsProps) {
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  const sizeClasses = {
    sm: 'h-3 w-3',
    md: 'h-4 w-4',
    lg: 'h-5 w-5'
  }

  const handleOpenBookmark = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (bookmarkUrl) {
      window.open(bookmarkUrl, '_blank')
    }
  }

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation()
    setEditDialogOpen(true)
  }

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation()
    setDeleteDialogOpen(true)
  }

  const handleSuccess = () => {
    if (onSuccess) {
      onSuccess()
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className={cn(
              "bookmark-settings",
              "opacity-0 group-hover:opacity-100",
              "transition-all duration-300 ease-in-out transform-gpu",
              "hover:scale-110 active:scale-95",
              "p-1 rounded-md",
              "hover:bg-muted/80",
              "text-muted-foreground hover:text-foreground",
              "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
              className
            )}
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
            }}
            aria-label="Bookmark settings"
          >
            <Ellipsis className={cn(sizeClasses[size])} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent 
          align="end" 
          className="w-48"
          onClick={(e) => e.stopPropagation()}
        >
          {bookmarkUrl && (
            <>
              <DropdownMenuItem onClick={handleOpenBookmark}>
                <ExternalLink className="h-4 w-4 mr-2" />
                Open Bookmark
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem onClick={handleEdit}>
            <Edit className="h-4 w-4 mr-2" />
            Edit Bookmark
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem 
            onClick={handleDelete}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete Bookmark
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Edit Dialog */}
      <EditBookmarkDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        workspaceSlug={workspaceSlug}
        bookmarkId={bookmarkId}
        onSuccess={handleSuccess}
      />

      {/* Delete Dialog */}
      <DeleteBookmarkDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        workspaceSlug={workspaceSlug}
        bookmarkId={bookmarkId}
        bookmarkTitle={bookmarkTitle}
        bookmarkUrl={bookmarkUrl}
        onSuccess={handleSuccess}
      />
    </>
  )
}
