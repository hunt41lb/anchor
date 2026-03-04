// @/app/(main)/_components/ui/bookmark-components/more-tags-indicator.tsx

"use client"

import { useMemo, useState, useCallback, memo, useEffect } from "react"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"

interface Tag {
  id: string
  name: string
  color: string
}

interface MoreTagsIndicatorProps {
  hiddenTags: Tag[]
  className?: string
  isLoading?: boolean
  expandMode?: "tooltip" | "inline" | "both"
  onExpand?: () => void
  maxTooltipHeight?: number
  indicatorColor?: string
  showHeader?: boolean
  sortBy?: "alphabetical" | "color" | "none"
  tooltipDelay?: number
  enableSearch?: boolean
  searchThreshold?: number
}

export const MoreTagsIndicator = memo(function MoreTagsIndicator({
  hiddenTags,
  className,
  isLoading = false,
  expandMode = "tooltip",
  onExpand,
  maxTooltipHeight = 300,
  indicatorColor = "#6B7280",
  showHeader = true,
  sortBy = "alphabetical",
  tooltipDelay = 200,
  enableSearch = true,
  searchThreshold = 5
}: MoreTagsIndicatorProps) {
  const [isTooltipOpen, setIsTooltipOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [isHovered, setIsHovered] = useState(false)
  const [tooltipTimer, setTooltipTimer] = useState<NodeJS.Timeout | null>(null)

  // Filter and sort hidden tags
  const filteredAndSortedTags = useMemo(() => {
    let filtered = hiddenTags
    
    // Apply search filter if query exists
    if (searchQuery) {
      filtered = hiddenTags.filter(tag => 
        tag.name.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }
    
    if (sortBy === "none") return filtered

    const sorted = [...filtered]
    if (sortBy === "alphabetical") {
      sorted.sort((a, b) => a.name.localeCompare(b.name))
    } else if (sortBy === "color") {
      sorted.sort((a, b) => a.color.localeCompare(b.color))
    }
    return sorted
  }, [hiddenTags, sortBy, searchQuery])

  // Group tags by color for better organization
  const groupedTags = useMemo(() => {
    if (sortBy !== "color") return null

    const groups = new Map<string, Tag[]>()
    filteredAndSortedTags.forEach(tag => {
      const existing = groups.get(tag.color) || []
      groups.set(tag.color, [...existing, tag])
    })
    return groups
  }, [filteredAndSortedTags, sortBy])

  // Handle tooltip open with delay
  const handleMouseEnter = useCallback(() => {
    setIsHovered(true)
    if (expandMode === "tooltip" || expandMode === "both") {
      const timer = setTimeout(() => {
        setIsTooltipOpen(true)
      }, tooltipDelay)
      setTooltipTimer(timer)
    }
  }, [expandMode, tooltipDelay])

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false)
    if (tooltipTimer) {
      clearTimeout(tooltipTimer)
      setTooltipTimer(null)
    }
  }, [tooltipTimer])

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (tooltipTimer) {
        clearTimeout(tooltipTimer)
      }
    }
  }, [tooltipTimer])

  // Handle escape key to close tooltip
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTooltipOpen) {
        setIsTooltipOpen(false)
        setSearchQuery("")
      }
    }

    if (isTooltipOpen) {
      document.addEventListener("keydown", handleEscape)
      return () => document.removeEventListener("keydown", handleEscape)
    }
  }, [isTooltipOpen])

  const handleClick = useCallback((e: React.MouseEvent) => {
    if (expandMode === "inline" || expandMode === "both") {
      e.preventDefault()
      onExpand?.()
    }
  }, [expandMode, onExpand])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      if (expandMode === "tooltip" || expandMode === "both") {
        setIsTooltipOpen(prev => !prev)
      }
      if (expandMode === "inline" || expandMode === "both") {
        onExpand?.()
      }
    } else if (e.key === "Escape") {
      setIsTooltipOpen(false)
      setSearchQuery("")
    }
  }, [expandMode, onExpand])

  if (isLoading) {
    return <Skeleton className="h-6 w-16 rounded-md" />
  }

  if (hiddenTags.length === 0) {
    return null
  }

  const indicatorContent = (
    <Badge
      variant="secondary"
      className={cn(
        "shrink-0 transition-all duration-200 ease-in-out tabular-nums",
        "hover:shadow-sm border flex-shrink-0",
        "text-xs px-2.5 py-1", // Match BookmarkTag default size styling
        "inline-flex items-center relative",
        "focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-primary/50",
        (expandMode === "inline" || expandMode === "both") && "cursor-pointer",
        isHovered && "transform scale-105",
        className
      )}
      style={{
        backgroundColor: isHovered 
          ? hexToRgba(indicatorColor, 0.3)
          : hexToRgba(indicatorColor, 0.15),
        borderColor: isHovered
          ? hexToRgba(indicatorColor, 0.7)
          : hexToRgba(indicatorColor, 0.4),
        transition: "all 0.2s ease-in-out"
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role={expandMode !== "tooltip" ? "button" : undefined}
      aria-label={`Show ${hiddenTags.length} more tags`}
      aria-expanded={expandMode === "tooltip" ? isTooltipOpen : undefined}
      aria-haspopup="true"
    >
      <span className="font-medium relative z-10">
        +{hiddenTags.length}
      </span>
    </Badge>
  )

  if (expandMode !== "tooltip") {
    return indicatorContent
  }

  return (
    <Tooltip 
      open={isTooltipOpen} 
      onOpenChange={(open) => {
        setIsTooltipOpen(open)
        if (!open) setSearchQuery("")
      }}
    >
      <TooltipTrigger asChild>
        {indicatorContent}
      </TooltipTrigger>
      <TooltipContent
        className={cn(
          "max-w-sm p-3 animate-in fade-in-0 zoom-in-95",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
        )}
        style={{ maxHeight: `${maxTooltipHeight}px` }}
        side="top"
        sideOffset={5}
      >
        <div className="space-y-2">
          {showHeader && (
            <div className="text-xs font-medium text-muted-foreground">
              {filteredAndSortedTags.length === hiddenTags.length 
                ? `${hiddenTags.length} hidden tag${hiddenTags.length !== 1 ? 's' : ''}`
                : `${filteredAndSortedTags.length} of ${hiddenTags.length} tags`
              }
            </div>
          )}
          
          {/* Search input for many tags */}
          {enableSearch && hiddenTags.length >= searchThreshold && (
            <div className="relative">
              <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 h-3 w-3 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search tags..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-7 pl-7 pr-2 text-xs"
                autoFocus
              />
            </div>
          )}
          
          <div
            className={cn(
              "flex flex-wrap gap-1.5",
              "overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-gray-700"
            )}
            style={{ 
              maxHeight: `${maxTooltipHeight - (showHeader ? 40 : 20) - (enableSearch && hiddenTags.length >= searchThreshold ? 40 : 0)}px` 
            }}
          >
            {filteredAndSortedTags.length === 0 ? (
              <div className="text-xs text-muted-foreground py-2 text-center w-full">
                No tags found
              </div>
            ) : groupedTags ? (
              // Render grouped tags
              Array.from(groupedTags.entries()).map(([color, tags]) => (
                <div key={color} className="w-full space-y-1">
                  <div className="flex flex-wrap gap-1">
                    {tags.map((tag) => (
                      <TooltipTag key={tag.id} tag={tag} />
                    ))}
                  </div>
                </div>
              ))
            ) : (
              // Render ungrouped tags
              filteredAndSortedTags.map((tag) => (
                <TooltipTag key={tag.id} tag={tag} />
              ))
            )}
          </div>
        </div>
      </TooltipContent>
    </Tooltip>
  )
})

// Sub-component for rendering tags in the tooltip
const TooltipTag = memo(function TooltipTag({ tag }: { tag: Tag }) {
  const [isHovered, setIsHovered] = useState(false)
  
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium text-foreground",
        "transition-all duration-200 cursor-default border",
        "hover:transform hover:scale-105"
      )}
      style={{
        backgroundColor: isHovered 
          ? hexToRgba(tag.color, 0.3)
          : hexToRgba(tag.color, 0.15),
        borderColor: isHovered
          ? hexToRgba(tag.color, 0.8)
          : hexToRgba(tag.color, 0.4)
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title={tag.name}
    >
      {/* Colored circle indicator */}
      <div 
        className="w-2 h-2 rounded-full flex-shrink-0"
        style={{ backgroundColor: tag.color }}
      />
      <span className="truncate max-w-[150px]">{tag.name}</span>
    </span>
  )
})

function hexToRgba(hexColor: string, opacity: number): string {
  const hex = hexColor.replace('#', '')
  const r = parseInt(hex.substring(0, 2), 16)
  const g = parseInt(hex.substring(2, 4), 16)
  const b = parseInt(hex.substring(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${opacity})`
}
