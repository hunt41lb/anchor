// @/app/(main)/_components/ui/main-bookmark.tsx

"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ChevronDown, ChevronUp } from "lucide-react"
import { BookmarkTag } from "@/app/(main)/_components/ui/bookmark-components/bookmark-tag"
import { BookmarkIcon } from "@/app/(main)/_components/ui/bookmark-components/bookmark-icon"
import { MoreTagsIndicator } from "@/app/(main)/_components/ui/bookmark-components/more-tags-indicator"
import { BookmarkSkeleton } from "@/app/(main)/_components/ui/bookmark-components/bookmark-skeleton"
import { BookmarkSettings } from "@/app/(main)/_components/ui/bookmark-components/bookmark-settings"
import { useVisibleTags } from "@/hooks/core/tags"
import { useViewPreferences } from "@/hooks/use-view-preferences"
import { cn } from "@/lib/utils"

interface MainBookmarkProps {
  size?: "default" | "expanded"
  layout?: "horizontal" | "vertical"
  className?: string
  title?: string
  description?: string
  url?: string // URL to open when card is clicked
  fullDomain?: string
  iconType?: "link" | "document" | "video" | "image" | "audio" | "code" | "database" | "folder"
  initialLoading?: boolean
  faviconUrl?: string | null
  tags?: Array<{ id: string; name: string; color: string }>
  showTags?: boolean // Whether to show tags (default: true)
  stackCount?: number // Number of bookmarks in stack (only show badge if > 1)
  isExpanded?: boolean // Whether the stack is expanded
  onToggleExpand?: () => void // Callback to toggle expansion
  isBackgroundCard?: boolean // Whether this card is a background card in a stack
  workspaceSlug?: string // Required for BookmarkSettings
  bookmarkId?: string // Required for BookmarkSettings
  onBookmarkUpdate?: () => void // Callback when bookmark is updated/deleted
}

export function MainBookmark({
  size = "default",
  layout = "horizontal",
  className,
  title = "Card Title",
  description = "Card Description",
  url,
  fullDomain = "example.com",
  iconType = "link",
  initialLoading = false,
  faviconUrl,
  tags: propTags = [],
  showTags = true,
  stackCount,
  isExpanded,
  onToggleExpand,
  isBackgroundCard = false,
  workspaceSlug,
  bookmarkId,
  onBookmarkUpdate
}: MainBookmarkProps) {
  // Use provided tags or fallback to example tags
  const [tags, setTags] = useState(propTags.length > 0 ? propTags : [
    { id: "tag-1", name: "Important", color: "#FF5733" },
    { id: "tag-2", name: "Work", color: "#3498DB" },
    { id: "tag-3", name: "Personal Project Development", color: "#2ECC71" },
    { id: "tag-4", name: "Very Long Tag Name That Should Be Truncated", color: "#9B59B6" },
    { id: "tag-5", name: "Documentation", color: "#E74C3C" },
    { id: "tag-6", name: "Review", color: "#F39C12" },
    { id: "tag-7", name: "Testing", color: "#8E44AD" }
  ])

  // Loading state
  const [isLoading] = useState(initialLoading)

  // Get icon size from preferences
  const { preferences } = useViewPreferences()

  // Use the custom hook for tag visibility calculation
  const {
    visibleTags,
    hiddenTags,
    hasHiddenTags,
    containerRef,
    measureRef
  } = useVisibleTags({
    tags,
    gap: 4, // gap between individual tags (gap-1 = 4px)
    moreButtonGap: 0, // no gap between last tag and +more button (gap-0 = 0px)
    measureButtonWidth: true
  })

  const handleRemoveTag = (tagId: string) => {
    setTags(tags.filter(tag => tag.id !== tagId))
    console.log(`Removed tag: ${tagId}`)
  }

  const handleCardClick = () => {
    if (url) {
      window.open(url, '_blank')
    }
  }

  // Show skeleton while loading
  if (isLoading) {
    return <BookmarkSkeleton size={size} className={className} />
  }


  // Vertical layout variant
  if (layout === "vertical") {
    return (
      <Card
        className={cn(
          "group transition-all duration-300 transform-gpu",
          !isBackgroundCard && "hover:bg-card/50 hover:border-card-foreground/50 hover:shadow-lg hover:backdrop-blur-md hover:-translate-y-1 hover:scale-[1.01]",
          url && "cursor-pointer",
          className
        )}
        onClick={handleCardClick}
      >
        <CardHeader className={cn(
          "space-y-1",
          size === "default" && "pb-2",
          size === "expanded" && "pb-3"
        )}>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 flex-1 min-w-0">
              <BookmarkIcon
                type={iconType}
                size={preferences.iconSize}
                faviconUrl={faviconUrl}
                stackCount={stackCount}
              />
              <div className="flex-1 min-w-0">
                <CardTitle className={cn(
                  "truncate group-hover:text-primary transition-colors duration-300",
                  size === "expanded" && "text-lg"
                )}>
                  {title}
                </CardTitle>
                <CardDescription className={cn(
                  size === "expanded" && "text-sm"
                )}>
                  <span className="block truncate">{fullDomain}</span>
                  {size === "expanded" && description && (
                    <span className="block mt-1 text-muted-foreground truncate">{description}</span>
                  )}
                </CardDescription>
              </div>
            </div>
            <div className="flex-shrink-0 flex items-center gap-1">
              {stackCount && stackCount > 1 && onToggleExpand && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation()
                    onToggleExpand()
                  }}
                  className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                >
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </Button>
              )}
              <BookmarkSettings
                size="md"
                workspaceSlug={workspaceSlug || ''}
                bookmarkId={bookmarkId || ''}
                bookmarkTitle={title}
                bookmarkUrl={url}
                onSuccess={onBookmarkUpdate}
              />
            </div>
          </div>
        </CardHeader>
        {showTags && (
          <CardFooter className={cn(
            "flex flex-col items-start gap-2",
            size === "expanded" && "pt-3"
          )}>
            <div className="flex flex-wrap gap-1.5 w-full">
              {tags.map((tag) => (
                <BookmarkTag
                  key={tag.id}
                  tagId={tag.id}
                  tagName={tag.name}
                  tagColor={tag.color}
                  onClick={() => console.log(`Clicked tag: ${tag.name}`)}
                  onRemove={() => handleRemoveTag(tag.id)}
                  maxLength={20}
                />
              ))}
            </div>
          </CardFooter>
        )}
      </Card>
    )
  }

  // Horizontal layout (default)
  return (
    <motion.div
      whileHover={{
        scale: 1.02,
        transition: {
          type: "spring",
          stiffness: 400,
          damping: 25
        }
      }}
      whileTap={{
        scale: 0.98,
        transition: {
          type: "spring",
          stiffness: 400,
          damping: 25
        }
      }}
    >
      <Card
        className={cn(
          "group transition-all duration-300 transform-gpu",
          !isBackgroundCard && "hover:bg-card/50 hover:border-card-foreground/50 hover:shadow-lg hover:backdrop-blur-md hover:-translate-y-1 hover:scale-[1.01]",
          url && "cursor-pointer",
          className
        )}
        onClick={handleCardClick}
      >
        <CardHeader className={cn(
          "flex flex-row items-start justify-between space-y-0 gap-2",
          size === "default" && "pb-2",
          size === "expanded" && "pb-3"
        )}>
          <div className="flex items-start gap-2 flex-1 min-w-0">
            <BookmarkIcon
              type={iconType}
              size={preferences.iconSize}
              faviconUrl={faviconUrl}
              stackCount={stackCount}
            />
            <div className="space-y-1 flex-1 min-w-0">
              <CardTitle className={cn(
                "truncate",
                size === "expanded" && "text-lg"
              )}>
                {title}
              </CardTitle>
              <CardDescription className={cn(
                size === "expanded" && "text-sm"
              )}>
                <span className="block truncate">{fullDomain}</span>
                {size === "expanded" && description && (
                  <span className="block mt-1 text-muted-foreground truncate">{description}</span>
                )}
              </CardDescription>
            </div>
          </div>
          <div className="flex-shrink-0 flex items-center gap-1">
            {stackCount && stackCount > 1 && onToggleExpand && (
              <Button
                size="sm"
                variant="ghost"
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleExpand()
                }}
                className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
              >
                {isExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </Button>
            )}
            <BookmarkSettings
              size="md"
              workspaceSlug={workspaceSlug || ''}
              bookmarkId={bookmarkId || ''}
              bookmarkTitle={title}
              bookmarkUrl={url}
              onSuccess={onBookmarkUpdate}
            />
          </div>
        </CardHeader>
      {showTags && (
        <CardFooter className={cn(
          size === "expanded" && "pt-3 pb-4"
        )}>
          {/* Hidden div to measure tag widths */}
          <div ref={measureRef} className="absolute invisible flex items-center gap-2">
            {tags.map((tag) => (
              <div key={tag.id} data-tag-element>
                <BookmarkTag
                  tagId={tag.id}
                  tagName={tag.name}
                  tagColor={tag.color}
                />
              </div>
            ))}
            {/* Measure the more button width */}
            <Badge
              data-more-button
              variant="secondary"
              className="shrink-0"
            >
              +{tags.length} more
            </Badge>
          </div>

          {/* Visible container */}
          <div className="flex items-center gap-0 w-full">
            <div ref={containerRef} className="flex items-center gap-1 overflow-hidden flex-1 min-w-0">
              {/* Show visible tags */}
              {visibleTags.map((tag) => (
                <BookmarkTag
                  key={tag.id}
                  tagId={tag.id}
                  tagName={tag.name}
                  tagColor={tag.color}
                  onClick={() => console.log(`Clicked tag: ${tag.name}`)}
                  onRemove={() => handleRemoveTag(tag.id)}
                  maxLength={20}
                />
              ))}
            </div>

            {/* Show +X more indicator - outside the overflow container */}
            {hasHiddenTags && (
              <MoreTagsIndicator
                hiddenTags={hiddenTags}
                expandMode="tooltip"
                showHeader={size === "expanded"}
                sortBy="alphabetical"
                className=""
              />
            )}
          </div>
        </CardFooter>
      )}
      </Card>
    </motion.div>
  )
}
