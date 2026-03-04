// @/app/(main)/dashboard/_components/tag-collections/tag-collection-button.tsx

"use client"

import React from 'react'
import { Settings, Home, Clock, Tag, Folder, Star, Heart, BookOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from '@/lib/utils'
import type { TagCollection } from './tag-collection-selector'
import type { DashboardCollectionListItem } from '@/hooks/core/dashboard-collections'
import { EditCollectionDialog, DeleteCollectionDialog } from '@/app/(main)/_components/dialogs/collections'
import { MotionEffect } from '@/components/animations/motion-effect'
import { getTagStyles } from '@/utils/ui/tag-styles'
import { useTheme } from 'next-themes'

// Icon mapping for collection icons
const getCollectionIcon = (iconName?: string | null, isRecentCollection?: boolean) => {
  if (isRecentCollection) {
    return <Clock className="h-3 w-3" />
  }

  switch (iconName) {
    case 'home': return <Home className="h-3 w-3" />
    case 'clock': return <Clock className="h-3 w-3" />
    case 'tag': return <Tag className="h-3 w-3" />
    case 'folder': return <Folder className="h-3 w-3" />
    case 'star': return <Star className="h-3 w-3" />
    case 'heart': return <Heart className="h-3 w-3" />
    case 'document': return <BookOpen className="h-3 w-3" />
    default: return null
  }
}

interface TagCollectionButtonProps {
  collection: TagCollection
  realCollection?: DashboardCollectionListItem
  isActive: boolean
  onSelect: () => void
  onRemove?: () => void
  onConfigure?: () => void
  onDeleteCollection?: (collectionId: string) => Promise<void>
}

export function TagCollectionButton({
  collection,
  realCollection,
  isActive,
  onSelect,
  onRemove,
  onConfigure,
  onDeleteCollection
}: TagCollectionButtonProps) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const isRecentCollection = collection.name === 'Recently Added' || collection.id === 'recent'
  const showSettings = collection.isDeletable !== false

  // Get tag styles for the collection color (convert undefined to null)
  const tagStyles = getTagStyles(collection.color ?? null, isDark)
  const [isHovered, setIsHovered] = React.useState(false)

  // Determine background color based on state
  const backgroundColor = React.useMemo(() => {
    if (isActive) return tagStyles.backgroundColor
    if (isHovered) return tagStyles.backgroundColor
    return 'transparent'
  }, [isActive, isHovered, tagStyles.backgroundColor])

  return (
    <MotionEffect
      slide={{ direction: 'up', offset: 20 }}
      fade
      zoom={{ initialScale: 0.95, scale: 1 }}
      inView
      transition={{
        type: 'spring',
        stiffness: 400,
        damping: 25
      }}
    >
      <div className="relative group inline-flex items-center">
        <button
          onClick={onSelect}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className={cn(
            "inline-flex items-center gap-2 px-3 h-9 rounded-md text-sm font-medium",
            "border text-foreground transition-all duration-200",
            "hover:scale-105",
            showSettings && "pr-8",
          )}
          style={{
            backgroundColor,
            borderColor: tagStyles.borderColor,
          }}
        >
          {getCollectionIcon(collection.icon, isRecentCollection)}
          <span>{collection.name}</span>
        </button>

        {/* Settings dropdown - show on hover */}
        {showSettings && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "absolute right-1 h-5 w-5 p-0 z-10",
                  "opacity-0 group-hover:opacity-100 transition-all duration-200",
                  "hover:bg-background/80"
                )}
              >
                <Settings className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {!isRecentCollection && realCollection && (
                <EditCollectionDialog collection={realCollection} onSuccess={onConfigure}>
                  <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                    Configure Tag Group
                  </DropdownMenuItem>
                </EditCollectionDialog>
              )}
              {realCollection && (
                <DeleteCollectionDialog
                  collection={realCollection}
                  onSuccess={onRemove}
                  onDelete={onDeleteCollection}
                >
                  <DropdownMenuItem
                    onSelect={(e) => e.preventDefault()}
                    className="text-destructive"
                  >
                    Remove {isRecentCollection ? 'Recently Added' : 'Tag Group'}
                  </DropdownMenuItem>
                </DeleteCollectionDialog>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </MotionEffect>
  )
}
