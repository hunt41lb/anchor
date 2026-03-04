// @/app/(main)/_components/ui/bookmark-components/bookmark-stack.tsx

"use client"

import { useState } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'
import type { Bookmark } from '@/hooks/core/bookmarks'
import type { ViewPreferences } from '@/utils/view-preferences'
import { MainBookmark } from '../main-bookmark'

// Helper function to get favicon URL from a custom URL
function getFaviconFromCustomUrl(customUrl: string | null | undefined): string | null {
  if (!customUrl) return null

  try {
    const url = customUrl.startsWith('http') ? customUrl : `https://${customUrl}`
    const urlObj = new URL(url)
    const domain = urlObj.hostname
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=128`
  } catch {
    // If URL parsing fails, return null to fallback to default icon
    return null
  }
}

// Sort bookmarks for optimal stacking - main domain first, then by creation date
function sortBookmarksForStack(bookmarks: Bookmark[]) {
  return [...bookmarks].sort((a, b) => {
    // Check if either bookmark has no subdomain (is the main domain)
    const aIsMain = !a.subdomain || a.subdomain === null
    const bIsMain = !b.subdomain || b.subdomain === null

    // If one is main domain and other isn't, main domain comes first
    if (aIsMain && !bIsMain) return -1
    if (!aIsMain && bIsMain) return 1

    // If both are main domains or both have subdomains, sort by creation date (newest first)
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  })
}

interface BookmarkStackProps {
  bookmarks: Bookmark[]
  preferences: ViewPreferences
  workspaceSlug: string
}

// Custom bookmark stack component that matches MainBookmark sizing
export function BookmarkStack({
  bookmarks,
  preferences,
  workspaceSlug
}: BookmarkStackProps) {
  const STACK_OFFSET = 4; // Smaller offset for tighter stacking
  const SCALE_FACTOR = 0.04; // Smaller scale factor for subtle effect
  const CASCADE_OFFSET = 140; // Vertical offset between cards when expanded

  const [isHovered, setIsHovered] = useState(false)
  const [isFanned, setIsFanned] = useState(false)

  // Sort bookmarks with main domain on top
  const sortedBookmarks = sortBookmarksForStack(bookmarks)

  const handleMouseEnter = () => {
    setIsHovered(true)
  }

  const handleMouseLeave = () => {
    // Small delay before showing background cards again to prevent flashing
    // This also helps prevent NS_BINDING_ABORTED errors from rapid state changes
    setTimeout(() => {
      setIsHovered(false)
    }, 150)
  }

  const toggleFan = () => {
    setIsFanned(!isFanned)
  }

  return (
    <div
      className={cn(
        "relative transition-all duration-200",
        isFanned && "z-50" // Ensure fanned stack is above other elements
      )}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => {
        if (!isFanned) { // Only hide on hover if not fanned
          handleMouseLeave()
        }
      }}
    >
      {sortedBookmarks.map((bookmark, index) => {
        // Limit visual stack to maximum 2 cards when not fanned
        const visualIndex = isFanned ? index : Math.min(index, 1)

        // Skip rendering cards beyond the second one when not fanned
        if (!isFanned && index > 1) {
          return null
        }

        // Simple vertical cascade when expanded
        const yPosition = isFanned
          ? index * CASCADE_OFFSET
          : visualIndex * -STACK_OFFSET
        const xPosition = isFanned
          ? index * 10 // Slight horizontal offset for depth
          : visualIndex * (STACK_OFFSET / 2)
        const scale = isFanned ? 1 : 1 - visualIndex * SCALE_FACTOR

        return (
          <motion.div
            key={bookmark.id}
            className={cn(
              "absolute inset-0",
              isFanned && "cursor-pointer",
              // Remove the backdrop-blur from here - we'll add it as a child
              !isFanned && isHovered && index > 0 && "hover:backdrop-blur-md"
            )}
            style={{
              transformOrigin: isFanned ? "center center" : "top center",
              pointerEvents: (isFanned || index === 0) ? 'auto' : 'none',
              zIndex: sortedBookmarks.length - index,
            }}
            animate={{
              y: yPosition,
              x: xPosition,
              scale: scale,
            }}
            whileHover={isFanned ? {
              x: xPosition + 5,
              transition: { duration: 0.2 }
            } : {}}
            transition={{
              type: "spring",
              stiffness: 300,
              damping: 30,
            }}
            onClick={(e) => {
              if (isFanned) {
                e.stopPropagation()
                if (bookmark.url) {
                  window.open(bookmark.url, '_blank')
                }
              }
            }}
          >
            {/* Add backdrop blur as a background layer when fanned */}
            {isFanned && (
              <div
                className="absolute inset-0 rounded-lg pointer-events-none"
                aria-hidden="true"
              />
            )}

            {/* MainBookmark sits on top */}
            <MainBookmark
              size={preferences.bookmarkSize}
              layout={preferences.bookmarkLayout}
              title={bookmark.title}
              description={bookmark.description || undefined}
              url={bookmark.url}
              fullDomain={bookmark.fullDomain}
              iconType="link"
              faviconUrl={
                bookmark.isCustomIcon && bookmark.customFaviconUrl
                  ? getFaviconFromCustomUrl(bookmark.customFaviconUrl)
                  : bookmark.favicon
              }
              tags={bookmark.tags?.map(bt => ({
                id: bt.tag.id,
                name: bt.tag.name,
                color: bt.tag.color
              }))}
              stackCount={index === 0 ? sortedBookmarks.length : undefined}
              isExpanded={index === 0 ? isFanned : undefined}
              onToggleExpand={index === 0 ? toggleFan : undefined}
              isBackgroundCard={!isFanned && visualIndex > 0 && isHovered}
              workspaceSlug={workspaceSlug}
              bookmarkId={bookmark.id}
              className="shadow-lg relative z-10"
            />
          </motion.div>
        )
      })}

      {/* Invisible spacer to maintain proper grid spacing */}
      <div className="invisible">
        <MainBookmark
          size={preferences.bookmarkSize}
          layout={preferences.bookmarkLayout}
          title="Spacer"
          description=""
          fullDomain=""
          iconType="link"
        />
      </div>
    </div>
  )
}
