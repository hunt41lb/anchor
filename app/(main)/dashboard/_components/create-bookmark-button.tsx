// @/app/(main)/dashboard/_components/create-bookmark-button.tsx

"use client"

import React, { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CreateBookmarkDialog } from '@/app/(main)/_components/dialogs/bookmarks/create-bookmark-dialog'
import { useWorkspaces } from '@/hooks/core/workspaces'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { IconDisplay } from '@/components/ui/icon-picker'

export function CreateBookmarkButton() {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedWorkspace, setSelectedWorkspace] = useState<string>('')
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  
  const { workspaces, isLoading } = useWorkspaces()
  
  // If only one workspace, skip selection
  React.useEffect(() => {
    if (workspaces.length === 1 && !selectedWorkspace) {
      setSelectedWorkspace(workspaces[0].slug)
    }
  }, [workspaces, selectedWorkspace])
  
  const handleWorkspaceSelect = (workspaceSlug: string) => {
    setSelectedWorkspace(workspaceSlug)
    setIsOpen(false)
    setShowCreateDialog(true)
  }
  
  const handleBookmarkCreated = () => {
    setShowCreateDialog(false)
    setSelectedWorkspace('')
  }
  
  // If loading or no workspaces, show disabled button
  if (isLoading || workspaces.length === 0) {
    return (
      <Button disabled>
        <Plus className="h-4 w-4" />
        Create Bookmark
      </Button>
    )
  }
  
  // If only one workspace, directly open create dialog
  if (workspaces.length === 1) {
    return (
      <CreateBookmarkDialog
        workspaceSlug={workspaces[0].slug}
        onSuccess={handleBookmarkCreated}
      >
        <Button>
          <Plus className="h-4 w-4" />
          Create Bookmark
        </Button>
      </CreateBookmarkDialog>
    )
  }
  
  // Multiple workspaces - show workspace selector first
  return (
    <>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <Button>
            <Plus className="h-4 w-4" />
            Create Bookmark
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Select Workspace</DialogTitle>
            <DialogDescription>
              Choose which workspace to add the bookmark to.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4">
            <Select onValueChange={handleWorkspaceSelect}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a workspace" />
              </SelectTrigger>
              <SelectContent>
                {workspaces.map((workspace) => (
                  <SelectItem key={workspace.id} value={workspace.slug}>
                    <div className="flex items-center gap-2">
                      <IconDisplay
                        name={workspace.icon}
                        fallback={<div className="h-4 w-4 rounded border" />}
                      />
                      <span>{workspace.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Create bookmark dialog - controlled by showCreateDialog state */}
      {selectedWorkspace && (
        <CreateBookmarkDialog
          workspaceSlug={selectedWorkspace}
          open={showCreateDialog}
          onOpenChange={setShowCreateDialog}
          onSuccess={handleBookmarkCreated}
        >
          {/* Empty trigger to prevent default button from showing */}
          <span />
        </CreateBookmarkDialog>
      )}
    </>
  )
}