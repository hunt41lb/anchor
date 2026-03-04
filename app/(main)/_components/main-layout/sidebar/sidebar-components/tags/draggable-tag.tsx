// @/app/(main)/_components/main-layout/sidebar/sidebar-components/tags/draggable-tag.tsx

"use client"

import React from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronRight, MoreHorizontal } from 'lucide-react'
import {
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarMenuAction,
  SidebarMenuActionSecondary,
} from '@/components/ui/sidebar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Edit3, Trash2 } from 'lucide-react'
import { type LightweightHierarchicalTag } from '@/hooks/core/tags'
import { cn } from '@/lib/utils'

interface DraggableTagProps {
  tag: LightweightHierarchicalTag
  depth: number
  isExpanded: boolean
  isActive?: boolean
  canEdit: boolean
  isHovered: boolean
  isDropdownOpen: boolean
  onToggleExpansion: () => void
  onTagClick: () => void
  onEditTag: (tag: LightweightHierarchicalTag) => void
  onDeleteTag: (tag: LightweightHierarchicalTag) => void
  onHoverChange: (hovered: boolean) => void
  onDropdownChange: (open: boolean) => void
  children?: React.ReactNode
  // Drop state props
  dropPosition?: 'before' | 'after' | 'into' | 'root' | null
  isValidDrop?: boolean
}

export function DraggableTag({
  tag,
  depth,
  isExpanded,
  isActive = false,
  canEdit,
  isHovered,
  isDropdownOpen,
  onToggleExpansion,
  onTagClick,
  onEditTag,
  onDeleteTag,
  onHoverChange,
  onDropdownChange,
  children,
  dropPosition = null,
  isValidDrop = false
}: DraggableTagProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({
    id: tag.id,
    data: {
      type: 'tag',
      tag,
      depth
    }
  })

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  }

  const hasChildren = tag.hasChildren && tag.children.length > 0

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="relative"
    >
      {/* Drop indicators */}
      {isValidDrop && dropPosition === 'before' && (
        <div className="absolute -top-0.5 left-4 right-4 h-0.5 bg-primary rounded-full z-10" />
      )}
      {isValidDrop && dropPosition === 'after' && (
        <div className="absolute -bottom-0.5 left-4 right-4 h-0.5 bg-primary rounded-full z-10" />
      )}
      {isValidDrop && dropPosition === 'into' && (
        <div className="absolute inset-0 ring-2 ring-primary ring-offset-2 rounded-md pointer-events-none" />
      )}
      {!isValidDrop && dropPosition === 'into' && (
        <div className="absolute inset-0 ring-2 ring-red-500 ring-offset-2 rounded-md pointer-events-none" />
      )}
      <SidebarMenuSubItem
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => {
          if (!isDropdownOpen) {
            onHoverChange(false)
          }
        }}
      >
        <SidebarMenuSubButton
          onClick={onTagClick}
          isActive={isActive}
          className={cn(
            'group/tag cursor-pointer',
            isDragging && 'cursor-grabbing'
          )}
          {...(canEdit ? attributes : {})}
          {...(canEdit ? listeners : {})}
        >
          <div className="flex items-center gap-2 w-full">
            <div
              className="size-2.5 rounded-full shrink-0"
              style={{ backgroundColor: tag.color }}
            />
            <span className="truncate">{tag.name}</span>
          </div>
        </SidebarMenuSubButton>

        {/* Menu button for tag actions */}
        {canEdit && (isHovered || isDropdownOpen) && (
          <DropdownMenu onOpenChange={onDropdownChange}>
            <DropdownMenuTrigger asChild>
              <SidebarMenuActionSecondary
                onClick={(e) => {
                  e.stopPropagation()
                }}
              >
                <MoreHorizontal className="size-4" />
                <span className="sr-only">Tag options for {tag.name}</span>
              </SidebarMenuActionSecondary>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="start" className="min-w-[160px]">
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation()
                  onEditTag(tag)
                }}
              >
                <Edit3 className="size-4 mr-2" />
                Edit Tag
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation()
                  onDeleteTag(tag)
                }}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="size-4 mr-2" />
                Delete Tag
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {/* Chevron button for parent tags */}
        {hasChildren && (
          <SidebarMenuAction
            isOpen={isExpanded}
            showOnHover
            onClick={onToggleExpansion}
          >
            <ChevronRight className="size-4" />
            <span className="sr-only">Toggle {tag.name} children</span>
          </SidebarMenuAction>
        )}
      </SidebarMenuSubItem>

      {/* Render children if provided */}
      {children}
    </div>
  )
}
