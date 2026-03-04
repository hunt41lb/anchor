// @/app/(main)/_components/dialogs/collections/tag-selection-dialog.tsx

"use client"

import React, { useState, useMemo } from "react"
import { Plus, Loader2, Search } from "lucide-react"

import { useWorkspaces } from "@/hooks/core/workspaces"
import { useLightweightTags } from "@/hooks/core/tags"
import { useDashboardCollections } from "@/hooks/core/dashboard-collections"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorDisplay } from "@/components/ui/error-display"

interface TagSelectionDialogProps {
  children?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSuccess?: () => void
}

interface AvailableTag {
  id: string
  name: string
  color: string
  workspaceId: string
  workspaceName: string
  workspaceSlug: string
}

export function TagSelectionDialog({
  children,
  open,
  onOpenChange,
  onSuccess
}: TagSelectionDialogProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")

  // Use controlled open state if provided, otherwise use internal state
  const dialogOpen = open !== undefined ? open : isOpen
  const setDialogOpen = onOpenChange || setIsOpen

  // Get user's workspaces
  const { workspaces, isLoading: isLoadingWorkspaces, isError: isWorkspacesError } = useWorkspaces()

  // Get existing collections to filter out tags that already have collections
  const { collections } = useDashboardCollections()

  // Get the collection creation mutation
  const { createCollection, isCreating } = useDashboardCollections()

  // Get tags from each workspace
  // Use a stable array of workspace slugs to avoid hook ordering issues
  const workspaceSlugs = useMemo(() => {
    if (!workspaces) return ['', '', ''] // Always return 3 empty strings for consistent hook calls
    // Pad with empty strings to ensure consistent hook calls
    const slugs = workspaces.map(w => w.slug)
    while (slugs.length < 3) slugs.push('')
    return slugs.slice(0, 3) // Limit to 3 for now
  }, [workspaces])

  // Always call exactly 3 hooks for consistency
  const workspace1Tags = useLightweightTags(workspaceSlugs[0])
  const workspace2Tags = useLightweightTags(workspaceSlugs[1]) 
  const workspace3Tags = useLightweightTags(workspaceSlugs[2])
  
  // Create workspace tag queries array (only for actual workspaces)
  const workspaceTagQueries = useMemo(() => {
    if (!workspaces || workspaces.length === 0) return []
    
    const hookResults = [workspace1Tags, workspace2Tags, workspace3Tags]
    return workspaces.slice(0, 3).map((workspace, index) => ({
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      workspaceSlug: workspace.slug,
      ...hookResults[index]
    }))
  }, [workspaces, workspace1Tags, workspace2Tags, workspace3Tags])

  // Combine all available tags from all workspaces
  const availableTags = useMemo((): AvailableTag[] => {
    const allTags: AvailableTag[] = []
    
    workspaceTagQueries.forEach(({ workspaceId, workspaceName, workspaceSlug, tags }) => {
      if (tags && tags.length > 0) {
        tags.forEach(tag => {
          allTags.push({
            id: tag.id,
            name: tag.name,
            color: tag.color,
            workspaceId,
            workspaceName,
            workspaceSlug
          })
        })
      }
    })

    return allTags
  }, [workspaceTagQueries])

  // Filter out tags that already have collections
  const existingTagIds = useMemo(() => {
    if (!collections || collections.length === 0) return new Set()
    
    const tagIds = new Set<string>()
    collections.forEach(collection => {
      collection.tags?.forEach(tag => {
        tagIds.add(tag.tagId)
      })
    })
    return tagIds
  }, [collections])

  // Filter available tags by search term and existing collections
  const filteredTags = useMemo(() => {
    return availableTags
      .filter(tag => !existingTagIds.has(tag.id))
      .filter(tag => 
        searchTerm.trim() === "" || 
        tag.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tag.workspaceName.toLowerCase().includes(searchTerm.toLowerCase())
      )
      .sort((a, b) => {
        // Sort by workspace name, then tag name
        if (a.workspaceName !== b.workspaceName) {
          return a.workspaceName.localeCompare(b.workspaceName)
        }
        return a.name.localeCompare(b.name)
      })
  }, [availableTags, existingTagIds, searchTerm])

  // Handle tag selection
  const handleTagSelect = async (tag: AvailableTag) => {
    try {
      await createCollection({
        tagId: tag.id,
        workspaceId: tag.workspaceId,
        position: 0,
        isDefault: false,
        isVisible: true
      })
      
      setDialogOpen(false)
      setSearchTerm("")
      onSuccess?.()
    } catch (error) {
      console.error('Failed to create collection from tag:', error)
    }
  }

  // Check if any workspace tags are still loading
  const isLoadingTags = workspace1Tags.isLoading || workspace2Tags.isLoading || workspace3Tags.isLoading
  const hasTagErrors = workspace1Tags.isError || workspace2Tags.isError || workspace3Tags.isError

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button size="sm" className="h-8">
            <Plus className="h-4 w-4 mr-1" />
            Add Collection
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="sm:max-w-[700px] max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Select a Tag to Create Collection</DialogTitle>
          <DialogDescription>
            Choose a tag from your workspaces. A collection will be created that shows all bookmarks with this tag.
          </DialogDescription>
        </DialogHeader>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search tags..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
            disabled={isCreating}
          />
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {isLoadingWorkspaces || isLoadingTags ? (
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground">Loading tags...</div>
              <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            </div>
          ) : isWorkspacesError || hasTagErrors ? (
            <ErrorDisplay 
              message="Failed to load tags from your workspaces. Please try again." 
            />
          ) : filteredTags.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {availableTags.length === 0 ? (
                <div>
                  <p className="font-medium">No tags found</p>
                  <p className="text-sm mt-1">Create some tags in your workspaces first.</p>
                </div>
              ) : searchTerm ? (
                <div>
                  <p className="font-medium">No tags match your search</p>
                  <p className="text-sm mt-1">Try a different search term.</p>
                </div>
              ) : (
                <div>
                  <p className="font-medium">All your tags already have collections</p>
                  <p className="text-sm mt-1">Create new tags in your workspaces to add more collections.</p>
                </div>
              )}
            </div>
          ) : (
            <div className="max-h-[400px] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredTags.map((tag) => (
                  <button
                    key={`${tag.id}-${tag.workspaceId}`}
                    onClick={() => handleTagSelect(tag)}
                    disabled={isCreating || existingTagIds.has(tag.id)}
                    className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors text-left disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <div
                      className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: tag.color }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{tag.name}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {tag.workspaceName}
                      </p>
                    </div>
                    {isCreating && (
                      <Loader2 className="h-4 w-4 animate-spin flex-shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}