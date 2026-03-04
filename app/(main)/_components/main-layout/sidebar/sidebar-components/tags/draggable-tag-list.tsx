// @/app/(main)/_components/main-layout/sidebar/sidebar-components/tags/draggable-tag-list.tsx

"use client"

import React, { useState, useMemo } from "react"
import { createPortal } from "react-dom"
import { useRouter, usePathname } from "next/navigation"
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverEvent,
  UniqueIdentifier,
  defaultDropAnimationSideEffects,
  closestCenter,
  useDroppable
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import {
  restrictToVerticalAxis,
  restrictToWindowEdges,
} from '@dnd-kit/modifiers'
import { Plus } from "lucide-react"
import {
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarMenuSub,
} from "@/components/ui/sidebar"
import {
  Collapsible,
  CollapsibleContent,
} from "@/components/ui/collapsible"
import { CreateTagDialog } from "@/app/(main)/_components/dialogs/tags/create-tag-dialog"
import { EditTagDialog } from "@/app/(main)/_components/dialogs/tags/edit-tag-dialog"
import { DeleteTagDialog } from "@/app/(main)/_components/dialogs/tags/delete-tag-dialog"
import { DraggableTag } from './draggable-tag'
import {
  type Tag as TagType,
  type LightweightHierarchicalTag,
  useSidebarTagHierarchy,
  useReorderTags,
  useMoveTag
} from '@/hooks/core/tags'
import { logger } from '@/utils/logging/logger'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

// Root drop zone component
function RootDropZone({ isActive, isValidDrop }: { isActive: boolean; isValidDrop: boolean }) {
  const { setNodeRef } = useDroppable({
    id: 'root-drop-zone',
    data: {
      type: 'root'
    }
  })

  if (!isActive) return null

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'mx-4 mb-2 p-2 border-2 border-dashed rounded-md transition-colors',
        isValidDrop ? 'border-primary bg-primary/5' : 'border-red-500 bg-red-500/5'
      )}
    >
      <div className="text-xs text-center text-muted-foreground">
        {isValidDrop ? 'Drop here to move to root level' : 'Cannot move to root level'}
      </div>
    </div>
  )
}

interface DraggableTagListProps {
  workspaceSlug: string
  canEdit?: boolean
}

export function DraggableTagList({ workspaceSlug, canEdit = false }: DraggableTagListProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [createTagDialogOpen, setCreateTagDialogOpen] = useState(false)
  const [expandedTags, setExpandedTags] = useState<Set<string>>(new Set())
  const [hoveredTag, setHoveredTag] = useState<string | null>(null)
  const [openDropdownTag, setOpenDropdownTag] = useState<string | null>(null)
  const [showAllTags, setShowAllTags] = useState(false)
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null)
  const [overId, setOverId] = useState<UniqueIdentifier | null>(null)
  const [dropPosition, setDropPosition] = useState<'before' | 'after' | 'into' | 'root' | null>(null)
  const [editTagDialog, setEditTagDialog] = useState<{
    open: boolean
    tagSlug: string
  } | null>(null)
  const [deleteTagDialog, setDeleteTagDialog] = useState<{
    open: boolean
    tagSlug: string
    tagName: string
    hasChildren: boolean
    childrenCount: number
  } | null>(null)

  // Use lightweight hierarchy for optimal sidebar performance
  const {
    hierarchy: hierarchicalTags,
    isLoading: tagsLoading,
    error: tagsError
  } = useSidebarTagHierarchy(workspaceSlug)

  // Mutations
  const reorderTagsMutation = useReorderTags(workspaceSlug)
  const moveTagMutation = useMoveTag(workspaceSlug)


  // Flatten hierarchy for DnD context
  const flattenedTags = useMemo(() => {
    const flatten = (tags: LightweightHierarchicalTag[], parentId: string | null = null, depth = 0): Array<LightweightHierarchicalTag & { parentId: string | null; depth: number }> => {
      let result: Array<LightweightHierarchicalTag & { parentId: string | null; depth: number }> = []

      tags.forEach(tag => {
        result.push({ ...tag, parentId, depth })
        if (tag.children && expandedTags.has(tag.id)) {
          result = [...result, ...flatten(tag.children, tag.id, depth + 1)]
        }
      })

      return result
    }

    return flatten(showAllTags ? hierarchicalTags : hierarchicalTags.slice(0, 30))
  }, [hierarchicalTags, expandedTags, showAllTags])

  // Find tag by ID in hierarchy
  const findTagById = (id: string, tags: LightweightHierarchicalTag[] = hierarchicalTags): LightweightHierarchicalTag | null => {
    for (const tag of tags) {
      if (tag.id === id) return tag
      if (tag.children) {
        const found = findTagById(id, tag.children)
        if (found) return found
      }
    }
    return null
  }

  // Use closestCenter for better drag detection
  const collisionDetection = closestCenter

  // Configure sensors for keyboard and pointer with stricter constraints
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Increased from 5 to require more movement before drag starts
        tolerance: 5,
        delay: 200 // Increased from 150ms to better distinguish clicks from drags
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: (event, { currentCoordinates }) => {
        // Ensures keyboard navigation maintains proper positioning
        return currentCoordinates
      }
    })
  )

  // Handle drag start
  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id)
  }

  // Handle drag over
  const handleDragOver = (event: DragOverEvent) => {
    const { active, over, delta } = event

    if (!active) {
      setOverId(null)
      setDropPosition(null)
      return
    }

    // Handle root drop zone
    if (over?.id === 'root-drop-zone') {
      setOverId(over.id)
      setDropPosition('root')
      return
    }

    if (!over || active.id === over.id) {
      setOverId(null)
      setDropPosition(null)
      return
    }

    setOverId(over.id)

    // Get the active and over tag information
    const activeTag = findTagById(active.id as string)
    const overTag = findTagById(over.id as string)

    if (!activeTag || !overTag) {
      setDropPosition(null)
      return
    }

    // Get parent information
    const activeFlatTag = flattenedTags.find(t => t.id === active.id)
    const overFlatTag = flattenedTags.find(t => t.id === over.id)

    const activeParentId = activeFlatTag?.parentId || null
    const overParentId = overFlatTag?.parentId || null
    const overDepth = overFlatTag?.depth || 0

    // Check if they're siblings (same parent)
    const areSiblings = activeParentId === overParentId

    // Determine drop position based on hover position and intent
    // Make center zone much larger to prioritize "into" intent
    const centerThreshold = 20 // Pixels from center - large area for "into" intent
    const edgeThreshold = 25   // Only very close to edges triggers before/after

    // Check if we're close to the center (hovering "on" the tag) vs edges (between tags)
    const isHoveringCenter = Math.abs(delta.y) <= centerThreshold
    const isHoveringTop = delta.y < -edgeThreshold
    const isHoveringBottom = delta.y > edgeThreshold

    // Determine intent based on hover position
    if (isHoveringCenter && overDepth < 2) {
      // Hovering in center of tag = make it a parent (reparent)
      setDropPosition('into')
    } else if (isHoveringTop && areSiblings) {
      // Hovering at top edge of sibling = reorder before
      setDropPosition('before')
    } else if (isHoveringBottom && areSiblings) {
      // Hovering at bottom edge of sibling = reorder after
      setDropPosition('after')
    } else if (overDepth >= 2) {
      // Invalid drop (too deep)
      setDropPosition(null)
    } else {
      // Default to reordering behavior for edge cases
      setDropPosition(delta.y < 0 ? 'before' : 'after')
    }
  }

  // Handle drag end
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event

    setActiveId(null)
    setOverId(null)
    const finalDropPosition = dropPosition
    setDropPosition(null)

    if (!over || active.id === over.id || !finalDropPosition) {
      return
    }

    const activeTag = findTagById(active.id as string)
    const overTag = findTagById(over.id as string)

    if (!activeTag || !overTag) {
      return
    }

    // Get current parent IDs
    const activeFlatTag = flattenedTags.find(t => t.id === active.id)
    const overFlatTag = flattenedTags.find(t => t.id === over.id)

    const activeParentId = activeFlatTag?.parentId || null

    // Handle based on drop position
    if (finalDropPosition === 'root') {
      // Move tag to root level (no parent)
      try {
        await moveTagMutation.mutateAsync({
          tagSlug: activeTag.slug,
          newParentId: null,
          newPosition: hierarchicalTags.length // Add to end of root level
        })

        toast.success(`${activeTag.name} moved to root level`)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Failed to move tag to root')
      }
    } else if (finalDropPosition === 'into') {
      // Validate depth constraints - the over tag's depth + 1 must be <= 2 (max 3 levels: 0, 1, 2)
      const overDepth = overFlatTag?.depth || 0

      if (overDepth >= 2) {
        toast.error('Cannot move tag: Maximum nesting depth is 3 levels')
        return
      }

      // Prevent moving parent into its own child or descendant
      const isMovingToOwnChild = (tagId: string, targetId: string): boolean => {
        const checkChildren = (tag: LightweightHierarchicalTag): boolean => {
          if (tag.id === targetId) return true
          if (tag.children) {
            return tag.children.some(child => checkChildren(child))
          }
          return false
        }
        const sourceTag = findTagById(tagId)
        return sourceTag ? checkChildren(sourceTag) : false
      }

      if (isMovingToOwnChild(active.id as string, over.id as string)) {
        toast.error('Cannot move tag into its own child or descendant')
        return
      }

      // Move tag to become a child of the over tag
      try {
        await moveTagMutation.mutateAsync({
          tagSlug: activeTag.slug,
          newParentId: over.id as string,
          newPosition: 0
        })

        toast.success(`${activeTag.name} is now a child of ${overTag.name}`)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Failed to move tag')
      }
    } else if (finalDropPosition === 'before' || finalDropPosition === 'after') {
      // Reorder siblings (same parent)
      const siblingTags = activeParentId
        ? findTagById(activeParentId)?.children || []
        : hierarchicalTags

      const oldIndex = siblingTags.findIndex(t => t.id === active.id)
      const newIndex = siblingTags.findIndex(t => t.id === over.id)

      if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
        const reorderedTags = arrayMove(siblingTags, oldIndex, newIndex)

        // Create position updates
        const tagOrders = reorderedTags.map((tag, index) => ({
          id: tag.id,
          position: index
        }))

        try {
          await reorderTagsMutation.mutateAsync(tagOrders)

          toast.success('Tag order updated')
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Failed to reorder tags')
        }
      }
    }
  }

  // Handle tag creation success
  const handleTagCreated = (newTag: TagType) => {
    logger.info('Tag created via workspace sidebar', {
      workspaceSlug,
      tagId: newTag.id,
      tagName: newTag.name
    })
    setCreateTagDialogOpen(false)
  }

  // Handle edit tag action
  const handleEditTag = (tag: LightweightHierarchicalTag) => {
    setEditTagDialog({
      open: true,
      tagSlug: tag.slug
    })
  }

  // Handle edit dialog success
  const handleTagEdited = () => {
    logger.info('Tag edited via workspace sidebar', {
      workspaceSlug,
      tagSlug: editTagDialog?.tagSlug
    })
    setEditTagDialog(null)
  }

  // Handle delete tag action
  const handleDeleteTag = (tag: LightweightHierarchicalTag) => {
    setDeleteTagDialog({
      open: true,
      tagSlug: tag.slug,
      tagName: tag.name,
      hasChildren: tag.hasChildren,
      childrenCount: tag.children?.length || 0
    })
  }

  // Handle delete dialog success
  const handleTagDeleted = () => {
    logger.info('Tag deleted via workspace sidebar', {
      workspaceSlug,
      tagSlug: deleteTagDialog?.tagSlug,
      tagName: deleteTagDialog?.tagName
    })
    setDeleteTagDialog(null)
  }

  // Handle tag expansion toggle
  const toggleTagExpansion = (tagId: string) => {
    setExpandedTags(prev => {
      const newSet = new Set(prev)
      if (newSet.has(tagId)) {
        newSet.delete(tagId)
      } else {
        newSet.add(tagId)
      }
      return newSet
    })
  }

  // Build hierarchical path for a tag with parent context
  const buildTagPath = (tagId: string, currentPath?: string[]): string => {
    // If we have the current path from the render context, use it directly
    if (currentPath && currentPath.length > 0) {
      return currentPath.join('/')
    }

    // Fallback: build path by traversing hierarchy (for single-parent tags)
    const buildPath = (id: string, tags: LightweightHierarchicalTag[] = hierarchicalTags, pathSoFar: string[] = []): string[] => {
      for (const tag of tags) {
        if (tag.id === id) {
          return [...pathSoFar, tag.slug]
        }
        if (tag.children && tag.children.length > 0) {
          const childPath = buildPath(id, tag.children, [...pathSoFar, tag.slug])
          if (childPath.length > 0) {
            return childPath
          }
        }
      }
      return []
    }

    const path = buildPath(tagId)
    return path.join('/')
  }

  // Check if a tag is currently active based on the URL with path context
  const isTagActive = (tagId: string, currentPath?: string[]): boolean => {
    const tagPath = buildTagPath(tagId, currentPath)
    const tagUrl = `/workspaces/${workspaceSlug}/tags/${tagPath}`
    return pathname === tagUrl
  }

  // Handle tag navigation with hierarchical path using client-side routing
  const handleTagClick = (tagId: string, currentPath?: string[]) => {
    const tagPath = buildTagPath(tagId, currentPath)
    const tagUrl = `/workspaces/${workspaceSlug}/tags/${tagPath}`
    router.push(tagUrl)
  }

  // Recursive function to render hierarchical tags with drag and drop
  const renderTagHierarchy = (tags: LightweightHierarchicalTag[], depth = 0, parentPath: string[] = []): React.ReactNode => {
    if (tags.length === 0) return null

    const tagIds = tags.map(tag => tag.id)

    return (
      <SortableContext items={tagIds} strategy={verticalListSortingStrategy}>
        {tags.map((tag) => {
          const hasChildren = tag.hasChildren && tag.children.length > 0
          const isExpanded = expandedTags.has(tag.id)
          const currentPath = [...parentPath, tag.slug]

          return (
            <Collapsible key={`${parentPath.join('-')}-${tag.id}`} open={isExpanded}>
              <DraggableTag
                tag={tag}
                depth={depth}
                isExpanded={isExpanded}
                isActive={isTagActive(tag.id, currentPath)}
                canEdit={canEdit}
                isHovered={hoveredTag === tag.id}
                isDropdownOpen={openDropdownTag === tag.id}
                onToggleExpansion={() => hasChildren && toggleTagExpansion(tag.id)}
                onTagClick={() => handleTagClick(tag.id, currentPath)}
                onEditTag={handleEditTag}
                onDeleteTag={handleDeleteTag}
                onHoverChange={(hovered) => {
                  if (hovered) {
                    setHoveredTag(tag.id)
                  } else if (openDropdownTag !== tag.id) {
                    setHoveredTag(null)
                  }
                }}
                onDropdownChange={(open) => {
                  if (open) {
                    setOpenDropdownTag(tag.id)
                  } else {
                    setOpenDropdownTag(null)
                    setHoveredTag(null)
                  }
                }}
                dropPosition={overId === tag.id ? dropPosition : null}
                isValidDrop={overId === tag.id && dropPosition !== null && (() => {
                  // Check if this is a valid drop based on the drop position
                  if (dropPosition === 'into') {
                    // Check depth constraints and cycle prevention
                    const overDepth = depth
                    const activeTag = findTagById(activeId as string)

                    if (overDepth >= 2) return false

                    // Check for cycles
                    const wouldCreateCycle = activeTag && (() => {
                      const checkChildren = (checkTag: LightweightHierarchicalTag): boolean => {
                        if (checkTag.id === tag.id) return true
                        if (checkTag.children) {
                          return checkTag.children.some((child: LightweightHierarchicalTag) => checkChildren(child))
                        }
                        return false
                      }
                      return checkChildren(activeTag)
                    })()

                    return !wouldCreateCycle
                  }

                  // For before/after (reordering), always valid
                  return dropPosition === 'before' || dropPosition === 'after'
                })()}
              >
                {/* Render children in collapsible nested SidebarMenuSub */}
                {hasChildren && (
                  <CollapsibleContent>
                    <SidebarMenuSub isOpen={isExpanded} phaseInEffect={false}>
                      {isExpanded && renderTagHierarchy(tag.children, depth + 1, currentPath)}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                )}
              </DraggableTag>
            </Collapsible>
          )
        })}
      </SortableContext>
    )
  }

  const activeTag = activeId ? findTagById(activeId as string) : null

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        modifiers={[restrictToVerticalAxis, restrictToWindowEdges]}
      >
        {/* Tags List with Skeleton Loading */}
        {tagsLoading ? (
          // Skeleton loading for better UX
          <>
            {[...Array(3)].map((_, i) => (
              <SidebarMenuSubItem key={`skeleton-${i}`}>
                <SidebarMenuSubButton>
                  <div className="flex items-center gap-2 w-full">
                    <div className="size-2 rounded-full bg-muted animate-pulse shrink-0" />
                    <div className="h-3 bg-muted rounded animate-pulse flex-1 max-w-[120px]" />
                  </div>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </>
        ) : tagsError ? (
          <SidebarMenuSubItem>
            <SidebarMenuSubButton>
              <div className="flex items-center gap-2 text-xs text-destructive">
                Failed to load tags
              </div>
            </SidebarMenuSubButton>
          </SidebarMenuSubItem>
        ) : hierarchicalTags.length === 0 ? (
          <SidebarMenuSubItem>
            <SidebarMenuSubButton>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                No tags yet
              </div>
            </SidebarMenuSubButton>
          </SidebarMenuSubItem>
        ) : (
          renderTagHierarchy(showAllTags ? hierarchicalTags : hierarchicalTags.slice(0, 30))
        )}

        {/* View All Tags Toggle */}
        {!tagsLoading && hierarchicalTags.length > 30 && (
          <SidebarMenuSubItem>
            <SidebarMenuSubButton
              onClick={() => setShowAllTags(!showAllTags)}
              className="cursor-pointer"
            >
              <div className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground">
                <span>
                  {showAllTags
                    ? `Showing all ${hierarchicalTags.length} tags`
                    : `View all ${hierarchicalTags.length} tags`
                  }
                </span>
              </div>
            </SidebarMenuSubButton>
          </SidebarMenuSubItem>
        )}

        {/* Root Drop Zone - at bottom to avoid pushing content */}
        <RootDropZone
          isActive={activeId !== null}
          isValidDrop={(() => {
            // Only show as valid when hovering over root drop zone AND dragging a child tag
            if (!activeId || overId !== 'root-drop-zone') return false
            const activeFlatTag = flattenedTags.find(t => t.id === activeId)
            const hasParent = activeFlatTag?.parentId !== null && activeFlatTag?.parentId !== undefined
            return hasParent
          })()}
        />

        {/* Drag Overlay - Portaled to body for correct positioning */}
        {typeof window !== 'undefined' && createPortal(
          <DragOverlay
            dropAnimation={{
              sideEffects: defaultDropAnimationSideEffects({
                styles: {
                  active: {
                    opacity: '0.5',
                  },
                },
              }),
            }}
            modifiers={[restrictToVerticalAxis]}
            style={{
              cursor: 'grabbing',
              zIndex: 1000,
            }}
          >
            {activeTag ? (
              <div className="bg-background border rounded-md p-2 shadow-lg">
                <div className="flex items-center gap-2">
                  <div
                    className="size-2 rounded-full shrink-0"
                    style={{ backgroundColor: activeTag.color }}
                  />
                  <span className="text-sm font-medium">{activeTag.name}</span>
                </div>
              </div>
            ) : null}
          </DragOverlay>,
          document.body
        )}
      </DndContext>

      {/* Create Tag Button - Always at the bottom */}
      {canEdit && (
        <SidebarMenuSubItem>
          <SidebarMenuSubButton
            onClick={() => setCreateTagDialogOpen(true)}
            className="group/create-tag cursor-pointer hover:bg-sidebar-accent"
          >
            <div className="flex items-center gap-2 w-full">
              <Plus className="size-3 group-hover/create-tag:text-foreground" />
              <span className="group-hover/create-tag:text-foreground">
                Create Tag
              </span>
            </div>
          </SidebarMenuSubButton>
        </SidebarMenuSubItem>
      )}

      {/* Create Tag Dialog */}
      {canEdit && (
        <CreateTagDialog
          open={createTagDialogOpen}
          onOpenChange={setCreateTagDialogOpen}
          workspaceSlug={workspaceSlug}
          onSuccess={handleTagCreated}
        />
      )}

      {/* Edit Tag Dialog */}
      {editTagDialog && (
        <EditTagDialog
          open={editTagDialog.open}
          onOpenChange={(open) => {
            if (!open) {
              setEditTagDialog(null)
            }
          }}
          workspaceSlug={workspaceSlug}
          tagSlug={editTagDialog.tagSlug}
          onSuccess={handleTagEdited}
        />
      )}

      {/* Delete Tag Dialog */}
      {deleteTagDialog && (
        <DeleteTagDialog
          open={deleteTagDialog.open}
          onOpenChange={(open) => {
            if (!open) {
              setDeleteTagDialog(null)
            }
          }}
          workspaceSlug={workspaceSlug}
          tagSlug={deleteTagDialog.tagSlug}
          tagName={deleteTagDialog.tagName}
          hasChildren={deleteTagDialog.hasChildren}
          childrenCount={deleteTagDialog.childrenCount}
          onSuccess={handleTagDeleted}
        />
      )}
    </>
  )
}
