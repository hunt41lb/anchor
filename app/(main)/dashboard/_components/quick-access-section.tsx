// @/app/(main)/dashboard/_components/quick-access-section.tsx

"use client"

import React, { useState } from 'react'
import { Plus, Zap, GripVertical } from 'lucide-react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
} from '@dnd-kit/sortable'
import {
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { MainBookmark } from '@/app/(main)/_components/ui/main-bookmark'
import { MotionEffect } from '@/components/animations/motion-effect'
import { AddToQuickAccessDialog } from './add-to-quick-access-dialog'
import { useQuickAccess, type QuickAccessBookmark } from '@/hooks/core/bookmarks'
import { cn } from '@/lib/utils'

// Sortable bookmark item component
function SortableBookmarkItem({
  bookmark,
  onRemove
}: {
  bookmark: QuickAccessBookmark
  onRemove: (id: string) => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: bookmark.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group relative",
        "transition-all duration-200 hover:scale-105",
        isDragging && "z-50 scale-105 shadow-lg"
      )}
      {...attributes}
    >
      {/* Drag Handle - shows on hover */}
      <div
        {...listeners}
        className={cn(
          "absolute -top-1 -left-1 z-10",
          "opacity-0 group-hover:opacity-100 transition-opacity",
          "cursor-grab active:cursor-grabbing",
          "bg-background border rounded-md p-1 shadow-sm"
        )}
      >
        <GripVertical className="h-3 w-3 text-muted-foreground hover:text-foreground" />
      </div>

      <MainBookmark
        size="default"
        layout="vertical"
        title={bookmark.title}
        url={bookmark.url}
        fullDomain={bookmark.fullDomain}
        iconType="link"
        faviconUrl={bookmark.favicon}
        showTags={false}
        workspaceSlug={bookmark.workspace.slug}
        bookmarkId={bookmark.id}
        className={cn(
          "border-2 border-border/50 hover:border-primary/50",
          isDragging && "opacity-50"
        )}
      />

      {/* Remove button - shows on hover */}
      <Button
        variant="ghost"
        size="sm"
        className={cn(
          "absolute -top-2 -right-2 h-6 w-6 p-0 rounded-full",
          "bg-background border shadow-sm",
          "opacity-0 group-hover:opacity-100 transition-opacity"
        )}
        onClick={() => onRemove(bookmark.id)}
      >
        <Plus className="h-3 w-3 rotate-45" />
      </Button>
    </div>
  )
}

export function QuickAccessSection() {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  // Use the quick access hook
  const {
    bookmarks: quickAccessBookmarks,
    removeFromQuickAccess,
    updateQuickAccessOrder,
    refetch
  } = useQuickAccess()

  // Configure sensors for drag and drop
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const handleAddQuickAccess = () => {
    setDialogOpen(true)
  }

  const handleAddBookmarks = () => {
    // The hook handles the persistence via cache invalidation
    // Refresh the quick access data to get the latest bookmarks
    refetch()
  }

  const handleRemoveFromQuickAccess = async (bookmarkId: string) => {
    try {
      const bookmark = quickAccessBookmarks.find(b => b.id === bookmarkId)
      if (!bookmark) return

      await removeFromQuickAccess({
        bookmarkId,
        workspaceSlug: bookmark.workspace.slug
      })
    } catch (error) {
      console.error('Failed to remove from quick access:', error)
      // Error handling is done in the hook via toast
    }
  }

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string)
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event

    if (active.id !== over?.id) {
      const oldIndex = quickAccessBookmarks.findIndex((bookmark) => bookmark.id === active.id)
      const newIndex = quickAccessBookmarks.findIndex((bookmark) => bookmark.id === over?.id)

      if (oldIndex !== -1 && newIndex !== -1) {
        const reorderedBookmarks = arrayMove(quickAccessBookmarks, oldIndex, newIndex)

        console.log('Bookmarks reordered:', reorderedBookmarks.map(b => b.title))

        // Save the new order to the database via API
        const orderMap = reorderedBookmarks.map(b => b.id)

        try {
          await updateQuickAccessOrder(orderMap)
          // The hook will automatically refetch and apply the new order
        } catch (error) {
          console.error('Failed to save quick access order:', error)
          // Error toast is handled by the hook
        }
      }
    }

    setActiveId(null)
  }

  // Get the active bookmark for drag overlay
  const activeBookmark = quickAccessBookmarks.find(bookmark => bookmark.id === activeId)

  return (
    <>
      <MotionEffect
        slide={{ direction: 'up', offset: 20 }}
        fade={{ initialOpacity: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 100, damping: 15 }}
      >
        <Card className="bg-background border-background py-2 gap-2">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" />
              <CardTitle className="text-xl">Quick Access</CardTitle>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleAddQuickAccess}
              className="h-8"
            >
              <Plus className="h-4 w-4 rounded-full" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
        {quickAccessBookmarks.length === 0 ? (
          <MotionEffect
            fade={{ initialOpacity: 0, opacity: 1 }}
            zoom={{ initialScale: 0.9, scale: 1 }}
            delay={0.1}
            transition={{ type: 'spring', stiffness: 100, damping: 15 }}
          >
            <div className="text-center py-2 text-muted-foreground">
              <Zap className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p className="font-medium">No quick access bookmarks</p>
              <p className="text-sm mt-1">Pin your most used bookmarks here for instant access</p>
            </div>
          </MotionEffect>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={quickAccessBookmarks.map(bookmark => bookmark.id)}
              strategy={rectSortingStrategy}
            >
              <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {quickAccessBookmarks.map((bookmark, index) => (
                  <MotionEffect
                    key={bookmark.id}
                    slide={{ direction: 'up', offset: 15 }}
                    fade={{ initialOpacity: 0, opacity: 1 }}
                    zoom={{ initialScale: 0.95, scale: 1 }}
                    delay={index * 0.05}
                    transition={{ type: 'spring', stiffness: 150, damping: 20 }}
                  >
                    <SortableBookmarkItem
                      bookmark={bookmark}
                      onRemove={handleRemoveFromQuickAccess}
                    />
                  </MotionEffect>
                ))}
              </div>
            </SortableContext>

            {/* Drag Overlay */}
            <DragOverlay>
              {activeId && activeBookmark ? (
                <div className="transform rotate-3 scale-105 shadow-xl">
                  <MainBookmark
                    size="default"
                    layout="vertical"
                    title={activeBookmark.title}
                    url={activeBookmark.url}
                    fullDomain={activeBookmark.fullDomain}
                    iconType="link"
                    faviconUrl={activeBookmark.favicon}
                    showTags={false}
                    workspaceSlug={activeBookmark.workspace.slug}
                    bookmarkId={activeBookmark.id}
                    className="border-2 border-primary shadow-lg opacity-95"
                  />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        )}
      </CardContent>
    </Card>
    </MotionEffect>

    {/* Add to Quick Access Dialog */}
    <AddToQuickAccessDialog
      open={dialogOpen}
      onOpenChange={setDialogOpen}
      currentQuickAccessIds={quickAccessBookmarks.map(b => b.id)}
      onAddBookmarks={handleAddBookmarks}
    />
    </>
  )
}
