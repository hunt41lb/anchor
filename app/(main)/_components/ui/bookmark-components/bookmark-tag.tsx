// @/app/(main)/_components/ui/bookmark-components/bookmark-tag.tsx

"use client"

import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { getTagStyles } from "@/utils/ui/tag-styles"
import { X } from "lucide-react"

interface BookmarkTagProps {
  tagId: string
  tagName: string
  tagColor: string
  className?: string
  variant?: "default" | "secondary" | "destructive" | "outline"
  size?: "xs" | "sm" | "default"
  onClick?: () => void
  onRemove?: () => void
  isLoading?: boolean
  maxLength?: number
}

export function BookmarkTag({
  tagId,
  tagName,
  tagColor,
  className,
  variant = "default",
  size = "default",
  onClick,
  onRemove,
  isLoading = false,
  maxLength = 20
}: BookmarkTagProps) {
  // Show skeleton while loading
  if (isLoading) {
    return (
      <Skeleton className="h-6 w-16 rounded-md" />
    )
  }

  // Truncate tag name if needed
  const displayName = tagName.length > maxLength
    ? `${tagName.substring(0, maxLength)}...`
    : tagName

  // Check if dark mode is active
  const isDarkMode = typeof window !== 'undefined' && document.documentElement.classList.contains('dark')
  
  // Get tag styles using the utility function
  const tagStyles = getTagStyles(tagColor, isDarkMode)

  return (
    <Badge
        className={cn(
          "transition-all duration-200 group inline-flex items-center gap-1.5 text-foreground",
          "hover:shadow-sm border flex-shrink-0",
          onClick && "cursor-pointer",
          size === "xs" && "text-xs px-1.5 py-0 h-5",
          size === "sm" && "text-xs px-2 py-0.5 h-5",
          size === "default" && "text-xs px-2.5 py-1",
          className
        )}
        style={tagStyles}
        onMouseEnter={(e) => {
          if (tagColor) {
            e.currentTarget.style.backgroundColor = `${tagColor}60`
          }
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = tagStyles.backgroundColor || ''
        }}
        variant={variant}
        onClick={onClick}
        data-tag-id={tagId}
        data-tag-element
        title={tagName.length > maxLength ? tagName : undefined}
      >
      {/* Colored circle indicator */}
      <div 
        className={cn(
          "w-2.5 h-2.5 rounded-full flex-shrink-0",
          size === "xs" && "w-2 h-2",
          size === "sm" && "w-2 h-2"
        )}
        style={{
          backgroundColor: tagColor || '#6b7280'
        }}
      />
      <span className="truncate">{displayName}</span>
      {onRemove && (
        <button
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          onMouseEnter={(e) => {
            // Reset parent tag background to non-hover state
            const badge = e.currentTarget.closest('[data-tag-id]') as HTMLElement
            if (badge) {
              badge.style.backgroundColor = tagStyles.backgroundColor || ''
            }
          }}
          onMouseLeave={(e) => {
            // Restore hover state if still hovering the tag
            const badge = e.currentTarget.closest('[data-tag-id]') as HTMLElement
            if (badge && badge.matches(':hover')) {
              badge.style.backgroundColor = `${tagColor}60`
            }
          }}
          className="ml-1 rounded-full opacity-70 hover:opacity-100 hover:bg-destructive hover:text-destructive-foreground focus:opacity-100 focus:outline-none transition-all inline-flex items-center justify-center w-5 h-5 p-0"
          aria-label={`Remove ${tagName} tag`}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </Badge>
  )
}
