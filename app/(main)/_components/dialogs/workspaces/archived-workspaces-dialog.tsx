// @/app/(main)/_components/dialogs/workspaces/archived-workspaces-dialog.tsx

"use client"

import React, { useState } from "react"
import { Archive, RotateCcw, Trash2, Calendar, Users, Loader2 } from "lucide-react"
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { IconDisplay } from "@/components/ui/icon-picker"
import { Skeleton } from "@/components/ui/skeleton"
import { Separator } from "@/components/ui/separator"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

import { useArchivedWorkspaces, type WorkspaceListItem } from "@/hooks/core/workspaces"
import { logger } from '@/utils/logging/logger'

type ArchivedWorkspace = WorkspaceListItem

interface ArchivedWorkspacesDialogProps {
  children?: React.ReactNode
}

export function ArchivedWorkspacesDialog({ children }: ArchivedWorkspacesDialogProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedWorkspace, setSelectedWorkspace] = useState<ArchivedWorkspace | null>(null)
  const [actionType, setActionType] = useState<'restore' | 'delete' | null>(null)
  const queryClient = useQueryClient()

  const {
    workspaces: archivedWorkspaces, // Rename for component compatibility
    isLoading,
    error
  } = useArchivedWorkspaces()

  // ✅ Restore workspace mutation
  const restoreWorkspaceMutation = useMutation({
    mutationFn: async ({ workspaceSlug }: { workspaceSlug: string }) => {
      logger.info('Restoring workspace', { workspaceSlug })

      const response = await fetch(`/api/core/workspaces/${workspaceSlug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore' })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to restore workspace')
      }

      const result = await response.json()
      return result.data || result // Handle both wrapped and unwrapped response formats
    },
    onSuccess: (data, variables) => {
      // Enhanced logging for debugging
      logger.success('Workspace restore completed', {
        restored: {
          id: data.workspace.id,
          name: data.workspace.name,
          slug: data.workspace.slug
        },
        requested: {
          workspaceSlug: variables.workspaceSlug
        }
      })

      toast.success("Workspace restored!", {
        description: `${data.workspace.name} has been restored successfully.`,
        duration: 4000,
      })

      // Invalidate all workspace-related queries to refresh UI
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })

      // Close dialog
      setSelectedWorkspace(null)
      setActionType(null)
    },
    onError: (error) => {
      logger.error('Failed to restore workspace', { error: error.message })
      toast.error("Failed to restore workspace", {
        description: error.message,
        duration: 4000,
      })
    }
  })

  // ✅ Delete workspace mutation
  const deleteWorkspaceMutation = useMutation({
    mutationFn: async ({ workspaceId }: { workspaceId: string }) => {
      logger.info('Permanently deleting workspace', { workspaceId })

      const response = await fetch(`/api/core/workspaces/delete/${workspaceId}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to delete workspace')
      }

      return response.json()
    },
    onSuccess: (data, variables) => {
      // Enhanced logging for debugging
      logger.success('Workspace deletion completed', {
        deleted: {
          name: data.workspaceName,
          deletedAt: data.deletedAt
        },
        requested: {
          workspaceId: variables.workspaceId
        }
      })

      toast.success("Workspace deleted permanently", {
        description: `${data.workspaceName} has been permanently deleted.`,
        duration: 4000,
      })

      // Invalidate all workspace-related queries to refresh UI
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })

      // Close dialog
      setSelectedWorkspace(null)
      setActionType(null)
    },
    onError: (error) => {
      logger.error('Failed to delete workspace', { error: error.message })
      toast.error("Failed to delete workspace", {
        description: error.message,
        duration: 4000,
      })
    }
  })

  // ✅Extract loading states from mutations
  const isRestoring = restoreWorkspaceMutation.isPending
  const isDeleting = deleteWorkspaceMutation.isPending

  // Calculate days remaining until permanent deletion
  const getDaysRemaining = (deletedAt: string) => {
    const deletionDate = new Date(deletedAt)
    const now = new Date()
    const diffTime = deletionDate.getTime() - now.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    return Math.max(0, diffDays)
  }

  // Handle restore action
  const handleRestore = (workspace: ArchivedWorkspace) => {
    setSelectedWorkspace(workspace)
    setActionType('restore')
  }

  // Handle permanent delete action
  const handlePermanentDelete = (workspace: ArchivedWorkspace) => {
    setSelectedWorkspace(workspace)
    setActionType('delete')
  }

  // ✅ Use the mutation functions
  const handleConfirmAction = () => {
    if (!selectedWorkspace) return

    if (actionType === 'restore') {
      restoreWorkspaceMutation.mutate({ workspaceSlug: selectedWorkspace.slug })
    } else if (actionType === 'delete') {
      deleteWorkspaceMutation.mutate({ workspaceId: selectedWorkspace.id })
    }
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          {children || (
            <Button variant="outline" size="sm" className="gap-2">
              <Archive className="h-4 w-4" />
              Archived Workspaces
            </Button>
          )}
        </DialogTrigger>
        <DialogContent className="sm:max-w-[700px] max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Archive className="h-5 w-5" />
              Archived Workspaces
            </DialogTitle>
            <DialogDescription>
              Manage your archived workspaces. You can restore them or permanently delete them.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="space-y-4">
                {/* Skeleton workspace cards */}
                {[1, 2, 3].map((i) => (
                  <div key={i} className="border rounded-lg p-4 space-y-3">
                    {/* Workspace Header skeleton */}
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3 flex-1">
                        <Skeleton className="h-6 w-6 rounded" /> {/* Icon */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Skeleton className="h-5 w-32" /> {/* Workspace name */}
                            <Skeleton className="h-4 w-12" /> {/* Visibility badge */}
                          </div>
                          <Skeleton className="h-4 w-24" /> {/* Slug */}
                        </div>
                      </div>
                      <Skeleton className="h-8 w-20" /> {/* Days remaining badge */}
                    </div>

                    {/* Description skeleton */}
                    <Skeleton className="h-4 w-3/4" />

                    {/* Metadata skeleton */}
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        <Skeleton className="h-3 w-20" /> {/* Date */}
                      </div>
                      <div className="flex items-center gap-1">
                        <Users className="h-4 w-4" />
                        <Skeleton className="h-3 w-16" /> {/* Member count */}
                      </div>
                    </div>

                    {/* Action buttons skeleton */}
                    <div className="flex gap-2 pt-2">
                      <Skeleton className="h-9 w-20" /> {/* Restore button */}
                      <Skeleton className="h-9 w-24" /> {/* Delete button */}
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="text-center py-8">
                <p className="text-sm text-muted-foreground">Failed to load archived workspaces</p>
              </div>
            ) : !archivedWorkspaces || archivedWorkspaces.length === 0 ? (
              <div className="text-center py-8">
                <Archive className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No archived workspaces</h3>
                <p className="text-sm text-muted-foreground">
                  When you delete workspaces, they&apos;ll appear here for 7 days before permanent deletion.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {archivedWorkspaces.map((workspace: ArchivedWorkspace) => {
                  // ✅ Handle optional deletedAt property
                  const daysRemaining = workspace.deletedAt ? getDaysRemaining(workspace.deletedAt) : 7
                  const canManage = workspace.userRole === 'ADMIN' || workspace.isCreator

                  return (
                    <div key={workspace.id} className="border rounded-lg p-4 space-y-3">
                      {/* Workspace Header */}
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3 flex-1">
                          <IconDisplay
                            name={workspace.icon}
                            size={24}
                            fallback={
                              <div className="h-6 w-6 rounded bg-muted border" />
                            }
                          />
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

                        {/* Deletion countdown */}
                        <div className="text-right">
                          <Badge variant={daysRemaining <= 1 ? 'destructive' : daysRemaining <= 3 ? 'secondary' : 'outline'}>
                            {daysRemaining === 0 ? 'Deleting soon' : `${daysRemaining} days left`}
                          </Badge>
                        </div>
                      </div>

                      {/* Workspace Details */}
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          <span>{workspace.memberCount} members</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {/* ✅ Handle optional archivedAt property */}
                          <span>Archived {workspace.archivedAt ? new Date(workspace.archivedAt).toLocaleDateString() : 'Recently'}</span>
                        </div>
                      </div>

                      {/* Actions */}
                      {canManage && (
                        <>
                          <Separator />
                          <div className="flex justify-between items-center">
                            <p className="text-xs text-muted-foreground">
                              {daysRemaining === 0
                                ? 'This workspace will be permanently deleted very soon.'
                                : `This workspace will be permanently deleted in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'}.`
                              }
                            </p>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleRestore(workspace)}
                                disabled={isRestoring || isDeleting}
                                className="gap-1"
                              >
                                <RotateCcw className="h-3 w-3" />
                                Restore
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => handlePermanentDelete(workspace)}
                                disabled={isRestoring || isDeleting}
                                className="gap-1"
                              >
                                <Trash2 className="h-3 w-3" />
                                Delete Forever
                              </Button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog */}
      <AlertDialog open={!!selectedWorkspace && !!actionType} onOpenChange={() => {
        setSelectedWorkspace(null)
        setActionType(null)
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {actionType === 'restore' ? 'Restore Workspace' : 'Permanently Delete Workspace'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {actionType === 'restore' ? (
                <>
                  Are you sure you want to restore &quot;{selectedWorkspace?.name}&quot;?
                  It will become active again and all members will regain access.
                </>
              ) : (
                <>
                  Are you sure you want to permanently delete &quot;{selectedWorkspace?.name}&quot;?
                  This action cannot be undone and all data will be lost forever.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmAction}
              disabled={isRestoring || isDeleting}
              className={actionType === 'delete' ? 'bg-destructive hover:bg-destructive/90' : ''}
            >
              {isRestoring || isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : actionType === 'restore' ? (
                <RotateCcw className="h-4 w-4 mr-2" />
              ) : (
                <Trash2 className="h-4 w-4 mr-2" />
              )}
              {actionType === 'restore' ? 'Restore' : 'Delete Forever'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
