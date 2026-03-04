// @/app/(main)/_components/dialogs/workspaces/delete-workspace-dialog.tsx

"use client"

import React, { useState } from "react"
import { Trash2, Loader2, AlertTriangle } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { IconDisplay } from "@/components/ui/icon-picker"
import { useWorkspace } from "@/hooks/core/workspaces"
import type { WorkspaceListItem } from '@/types/workspace-forms'

interface DeleteWorkspaceDialogProps {
  workspace: WorkspaceListItem
  children?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSuccess?: () => void
}

export function DeleteWorkspaceDialog({
  workspace,
  children,
  open,
  onOpenChange,
  onSuccess
}: DeleteWorkspaceDialogProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [confirmationText, setConfirmationText] = useState("")
  const [showConfirmation, setShowConfirmation] = useState(false)

  // Use controlled open state if provided, otherwise use internal state
  const dialogOpen = open !== undefined ? open : isOpen
  const setDialogOpen = onOpenChange || setIsOpen

  // Use the workspace hook for proper cache management and toasts
  const { archiveWorkspace, isArchiving, canArchive } = useWorkspace(workspace.slug)

  // Check if confirmation text matches workspace name
  const isConfirmationValid = confirmationText === workspace.name

  // Handle archive action using the proper hook
  const handleArchive = () => {
    // Use the hook's archiveWorkspace function
    archiveWorkspace()

    // Close dialog immediately (the hook handles success/error)
    setDialogOpen(false)
    setShowConfirmation(false)
    setConfirmationText("")

    // Call success callback if provided
    onSuccess?.()
  }

  // Handle dialog close
  const handleOpenChange = (open: boolean) => {
    if (!open && !isArchiving) {
      setConfirmationText("")
      setShowConfirmation(false)
    }
    setDialogOpen(open)
  }

  // Don't render if user can't archive
  if (!canArchive) {
    return null
  }

  return (
    <Dialog open={dialogOpen} onOpenChange={handleOpenChange}>
      {open === undefined && (
        <DialogTrigger asChild>
          {children || (
            <Button variant="destructive" size="sm" className="gap-2">
              <Trash2 className="h-4 w-4" />
              Delete Workspace
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Delete Workspace
          </DialogTitle>
          <DialogDescription className="text-left">
            This action will permanently archive your workspace. You can still recover it within 7 days,
            after which it will be permanently deleted.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Workspace Info - using passed data */}
          <div className="rounded-lg border p-4 bg-muted/20">
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0">
                <IconDisplay
                  name={workspace.icon}
                  size={24}
                  fallback={
                    <div className="h-6 w-6 rounded bg-primary/10 border" />
                  }
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-medium truncate">{workspace.name}</h3>
                  <Badge variant={workspace.visibility === 'PUBLIC' ? 'default' : 'secondary'} className="text-xs">
                    {workspace.visibility.toLowerCase()}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground truncate">
                  /workspaces/{workspace.slug}
                </p>
                {workspace.description && (
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                    {workspace.description}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Warning Info */}
          <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4">
            <h4 className="font-medium text-destructive mb-2">What happens when you delete this workspace:</h4>
            <ul className="text-sm space-y-1 text-muted-foreground">
              <li>• The workspace will be archived immediately</li>
              <li>• All members will lose access</li>
              <li>• All bookmarks and content will be preserved for 7 days</li>
              <li>• After 7 days, everything will be permanently deleted</li>
              <li>• This action cannot be undone after the 7-day period</li>
            </ul>
          </div>

          {/* Member Count Warning */}
          {workspace.memberCount > 1 && (
            <div className="rounded-lg border border-warning p-4">
              <div className="flex items-center gap-2 text-warning">
                <AlertTriangle className="h-4 w-4" />
                <span className="font-medium">This workspace has {workspace.memberCount} members</span>
              </div>
              <p className="text-sm text-warning mt-1">
                All members will immediately lose access when you delete this workspace.
              </p>
            </div>
          )}

          {!showConfirmation ? (
            <div className="flex justify-center pt-4">
              <Button
                onClick={() => setShowConfirmation(true)}
                variant="destructive"
                className="gap-2"
                disabled={isArchiving}
              >
                <Trash2 className="h-4 w-4" />
                I understand, delete this workspace
              </Button>
            </div>
          ) : (
            <>
              {/* Confirmation Input */}
              <div className="space-y-3">
                <div>
                  <Label htmlFor="confirmation" className="text-sm font-medium">
                    Type <code className="bg-muted px-1 py-0.5 rounded text-sm font-mono">{workspace.name}</code> to confirm:
                  </Label>
                  <Input
                    id="confirmation"
                    value={confirmationText}
                    onChange={(e) => setConfirmationText(e.target.value)}
                    placeholder={workspace.name}
                    className="mt-2"
                    disabled={isArchiving}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowConfirmation(false)
                    setConfirmationText("")
                  }}
                  disabled={isArchiving}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleArchive}
                  disabled={!isConfirmationValid || isArchiving}
                  variant="destructive"
                  className="gap-2"
                >
                  {isArchiving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4" />
                      Delete Workspace
                    </>
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
