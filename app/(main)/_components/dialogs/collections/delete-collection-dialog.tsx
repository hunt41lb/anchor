// @/app/(main)/_components/dialogs/collections/delete-collection-dialog.tsx

"use client"

import React, { useState } from "react"
import { Trash2, Loader2, AlertTriangle } from "lucide-react"

import type { DashboardCollectionListItem } from "@/hooks/core/dashboard-collections"

import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"

interface DeleteCollectionDialogProps {
  collection: DashboardCollectionListItem
  children?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSuccess?: () => void
  onDelete?: (collectionId: string) => Promise<void>  // Accept deletion function as prop
}

export function DeleteCollectionDialog({
  collection,
  children,
  open,
  onOpenChange,
  onSuccess,
  onDelete
}: DeleteCollectionDialogProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [confirmText, setConfirmText] = useState("")
  const [isDeleting, setIsDeleting] = useState(false)

  // Use controlled open state if provided, otherwise use internal state
  const dialogOpen = open !== undefined ? open : isOpen
  const setDialogOpen = onOpenChange || setIsOpen

  const isConfirmValid = confirmText.toLowerCase() === collection.name.toLowerCase()

  const handleDelete = async () => {
    if (!isConfirmValid || !onDelete) return

    console.log('DEBUG: handleDelete called for collection:', collection.id)
    setIsDeleting(true)
    
    try {
      await onDelete(collection.id)
      console.log('DEBUG: onDelete completed successfully')
      setConfirmText("")
      setDialogOpen(false)
      onSuccess?.()
    } catch (error) {
      console.error('Failed to delete collection:', error)
    } finally {
      setIsDeleting(false)
    }
  }

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setConfirmText("")
    }
    setDialogOpen(open)
  }

  return (
    <AlertDialog open={dialogOpen} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        {children || (
          <Button size="sm" variant="destructive">
            <Trash2 className="h-4 w-4 mr-1" />
            Delete Collection
          </Button>
        )}
      </AlertDialogTrigger>

      <AlertDialogContent className="sm:max-w-[500px]">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Delete Collection
          </AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete the collection and remove all its tag associations.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-4">
          {/* Collection Details */}
          <div className="rounded-lg border p-4 space-y-3">
            <div className="flex items-center gap-2">
              {collection.icon && (
                <div className="flex items-center justify-center w-8 h-8 rounded-md border">
                  {/* Icon would be rendered here */}
                  <span className="text-sm">{collection.icon}</span>
                </div>
              )}
              <div className="flex-1">
                <h4 className="font-medium">{collection.name}</h4>
                <p className="text-sm text-muted-foreground">
                  {collection.tags?.length || 0} tag{(collection.tags?.length || 0) !== 1 ? 's' : ''}
                </p>
              </div>
              {collection.color && (
                <Badge
                  className="h-4 w-4 rounded-full p-0 border-0"
                  style={{ backgroundColor: collection.color }}
                />
              )}
            </div>

            {/* Show some tags if they exist */}
            {collection.tags && collection.tags.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">This will remove associations with:</p>
                <div className="flex flex-wrap gap-1">
                  {collection.tags.slice(0, 5).map((tag) => (
                    <Badge
                      key={tag.id}
                      variant="outline"
                      className="text-xs"
                      style={{ borderColor: tag.tag.color }}
                    >
                      <div
                        className="w-1.5 h-1.5 rounded-full mr-1"
                        style={{ backgroundColor: tag.tag.color }}
                      />
                      {tag.tag.name}
                    </Badge>
                  ))}
                  {collection.tags.length > 5 && (
                    <Badge variant="outline" className="text-xs">
                      +{collection.tags.length - 5} more
                    </Badge>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Confirmation Input */}
          <div className="space-y-2">
            <Label htmlFor="confirm-name">
              To confirm deletion, type &quot;{collection.name}&quot; below:
            </Label>
            <Input
              id="confirm-name"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={collection.name}
              disabled={isDeleting}
              className={!isConfirmValid && confirmText.length > 0 ? "border-destructive" : ""}
            />
            {!isConfirmValid && confirmText.length > 0 && (
              <p className="text-sm text-destructive">
                Text does not match collection name
              </p>
            )}
          </div>

          {/* Warning Message */}
          <div className="rounded-md bg-destructive/15 p-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-destructive">
                  This action is permanent
                </p>
                <p className="text-sm text-destructive/80">
                  The collection will be deleted immediately and cannot be recovered.
                  Your bookmarks and tags will not be affected, only the collection itself.
                </p>
              </div>
            </div>
          </div>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={!isConfirmValid || isDeleting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Delete Collection
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
