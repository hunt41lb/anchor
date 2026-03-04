// @/app/(main)/workspaces/[workspaceSlug]/_components/bookmark-grid.tsx

"use client"

import { ReactNode, useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { BookmarkGridWrapper, type GridLayout } from './grid-components/bookmark-grid-wrapper'
import type { ResponsiveGridLayout } from './grid-components/responsive-grid'
import { SettingsDropdown } from '@/app/(main)/_components/ui/settings-dropdown'
import { MainBookmark } from '@/app/(main)/_components/ui/main-bookmark'
import { BookmarkStack } from '@/app/(main)/_components/ui/bookmark-components/bookmark-stack'
import { PageHeader } from '@/app/(main)/_components/ui/page-header'
import { useViewPreferences } from '@/hooks/use-view-preferences'
import { useBookmarks } from '@/hooks/core/bookmarks'
import { groupBookmarks } from '@/schemas/bookmark'
import { getSortParams } from '@/utils/view-preferences'
import type { GridLayout as ViewGridLayout } from '@/utils/view-preferences'
import { MotionEffect } from '@/components/animations/motion-effect'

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

// Combined type that supports both old and new layouts
type CombinedGridLayout = GridLayout | ViewGridLayout | ResponsiveGridLayout

// Props for the full featured bookmark grid with data fetching
interface BookmarkGridWithDataProps {
  className?: string
  layout?: CombinedGridLayout
  isCompact?: boolean
  title: string
  subtitle?: string
  tagId?: string
  tagIds?: string[]
  showSettings?: boolean
  headerExtra?: ReactNode
  workspaceLoading?: boolean
  disableGrouping?: boolean
}

// Component with data fetching (used when title is provided)
function BookmarkGridWithData({
  className,
  layout,
  isCompact = false,
  title,
  subtitle,
  tagId,
  tagIds,
  showSettings = true,
  headerExtra,
  workspaceLoading = false,
  disableGrouping = false
}: BookmarkGridWithDataProps) {
  const { preferences } = useViewPreferences()
  const params = useParams()
  const workspaceSlug = params.workspaceSlug as string

  // State to control skeleton visibility with delay
  const [showSkeleton, setShowSkeleton] = useState(false)

  // Get sorting parameters based on user preferences
  const sortParams = getSortParams(preferences.sortOrder)

  // Determine which tag IDs to use for filtering
  const effectiveTagIds = tagIds || (tagId ? [tagId] : undefined)

  // Fetch bookmarks
  const { bookmarks, isLoading, error } = useBookmarks({
    workspaceSlug,
    filters: effectiveTagIds ? { tagIds: effectiveTagIds } : undefined,
    sortBy: sortParams.sortBy as 'createdAt' | 'updatedAt' | 'title' | 'domain',
    sortOrder: sortParams.sortOrder,
    page: 1,
    limit: 50 // Adjust limit as needed
  })

  // Combined loading state - show skeleton if either workspace or bookmarks are loading
  const isAnyLoading = workspaceLoading || isLoading

  // Delay showing skeleton to allow transitions to complete
  useEffect(() => {
    let timer: NodeJS.Timeout

    if (isAnyLoading) {
      // Delay skeleton appearance to allow page transition to complete
      timer = setTimeout(() => {
        setShowSkeleton(true)
      }, 600) // Wait for transitions to complete (500ms + buffer)
    } else {
      // Hide skeleton immediately when loading completes
      setShowSkeleton(false)
    }

    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [isAnyLoading])

  // Use the provided layout or fall back to user preferences
  const effectiveLayout = layout || preferences.gridLayout

  console.log('ðŸŽ¯ BookmarkGrid (WithData) Layout Resolution:', {
    propsLayout: layout,
    preferencesGridLayout: preferences.gridLayout,
    effectiveLayout,
    tagIds: effectiveTagIds,
    bookmarkCount: bookmarks.length
  })

  // Determine page type based on tag IDs
  const pageType = effectiveTagIds ? 'tag' : 'workspace'

  return (
    <div className="flex flex-col flex-1 p-2 overflow-visible">
      <PageHeader
        pageType={pageType}
        title={title}
        subtitle={subtitle}
        actions={
          <>
            {showSettings && <SettingsDropdown size="md" />}
            {headerExtra}
          </>
        }
      />

      {/* Content area that grows to fill remaining space */}
      <div className="flex-1 overflow-visible min-h-0">
        {/* Show skeleton only after delay to prevent flash during transitions */}
        {isAnyLoading && showSkeleton && (
          <MotionEffect
          fade
          slide={{
            direction: 'up',
            offset: 20,
          }}
          transition={{
            duration: 0.3,
            ease: 'easeOut',
          }}
          inView
        >
          <div className="grid grid-cols-1 min-[500px]:grid-cols-2 min-[900px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-3">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div
                key={i}
                className="h-32 w-full rounded-lg bg-muted animate-pulse"
              />
            ))}
          </div>
        </MotionEffect>
      )}

      {/* Error State */}
      {!isAnyLoading && error && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">Failed to load bookmarks</p>
          <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
        </div>
      )}

      {/* Empty State */}
      {!isAnyLoading && !error && bookmarks.length === 0 && (
        <div className="text-center py-12">
          <p className="text-lg font-medium">No bookmarks yet</p>
          <p className="text-muted-foreground mt-2">Create your first bookmark to get started</p>
        </div>
      )}

      {/* Bookmarks Grid */}
      {!isAnyLoading && !error && bookmarks.length > 0 && (
        (() => {
          // Disable grouping if explicitly disabled or user preference is off
          const shouldGroup = !disableGrouping && preferences.groupingEnabled && bookmarks.length > 0

          if (shouldGroup) {
            // Transform bookmarks to match groupBookmarks expected type
            const transformedBookmarks = bookmarks.map(bookmark => ({
              ...bookmark,
              createdAt: new Date(bookmark.createdAt)
            }))
            // Group bookmarks and create card stacks
            const bookmarkGroups = groupBookmarks(transformedBookmarks, preferences.groupBy)
            const stackItems = Array.from(bookmarkGroups.entries()).map(([groupName, groupBookmarks], index) => {
              // Find original bookmarks from the transformed group
              const originalBookmarks = groupBookmarks.map(transformed =>
                bookmarks.find(original => original.id === transformed.id)!
              )

              // Only create stack if group has more than 1 bookmark
              if (originalBookmarks.length > 1) {
                return (
                  <MotionEffect
                    key={groupName}
                    slide={{
                      direction: 'up',
                      offset: 30,
                    }}
                    fade
                    zoom
                    inView
                    delay={0.5 + index * 0.1}
                  >
                    <BookmarkStack
                      bookmarks={originalBookmarks}
                      preferences={preferences}
                      workspaceSlug={workspaceSlug}
                    />
                  </MotionEffect>
                )
              } else {
                // Single bookmark - render normally
                const bookmark = originalBookmarks[0]
                return (
                  <MotionEffect
                    key={bookmark.id}
                    slide={{
                      direction: 'up',
                      offset: 30,
                    }}
                    fade
                    zoom
                    inView
                    delay={0.5 + index * 0.1}
                  >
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
                      workspaceSlug={workspaceSlug}
                      bookmarkId={bookmark.id}
                    />
                  </MotionEffect>
                )
              }
            })

            return (
              <BookmarkGridWrapper
                layout={effectiveLayout}
                minCardWidth={280}
                gap="responsive"
                className={className}
                isCompact={isCompact}
              >
                {stackItems}
              </BookmarkGridWrapper>
            )
          } else {
            // Normal grid layout when grouping is disabled
            return (
              <BookmarkGridWrapper
                layout={effectiveLayout}
                minCardWidth={280}
                gap="responsive"
                className={className}
                isCompact={isCompact}
              >
                {bookmarks.map((bookmark, index) => (
                  <MotionEffect
                    key={bookmark.id}
                    slide={{
                      direction: 'up',
                      offset: 30,
                    }}
                    fade
                    zoom
                    inView
                    delay={0.5 + index * 0.1}
                  >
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
                      workspaceSlug={workspaceSlug}
                      bookmarkId={bookmark.id}
                    />
                  </MotionEffect>
                ))}
              </BookmarkGridWrapper>
            )
          }
        })()
      )}
      </div>
    </div>
  )
}

// Main props interface combining both use cases
interface BookmarkGridProps {
  children?: ReactNode
  className?: string
  layout?: CombinedGridLayout
  isCompact?: boolean
  title?: string
  subtitle?: string
  tagId?: string
  tagIds?: string[]
  showSettings?: boolean
  headerExtra?: ReactNode
  workspaceLoading?: boolean
  disableGrouping?: boolean
}

// Main exported component that conditionally renders the appropriate version
export function BookmarkGrid({
  children,
  className,
  layout,
  isCompact = false,
  title,
  subtitle,
  tagId,
  tagIds,
  showSettings = true,
  headerExtra,
  workspaceLoading = false,
  disableGrouping = false
}: BookmarkGridProps) {
  // Always call hooks at the top level
  const { preferences } = useViewPreferences()
  const effectiveLayout = layout || preferences.gridLayout

  console.log('ðŸŽ¨ BookmarkGrid Main Layout:', {
    propsLayout: layout,
    preferencesGridLayout: preferences.gridLayout,
    effectiveLayout,
    hasTitle: !!title,
    hasChildren: !!children
  })

  // If title is provided, use the version with data fetching
  if (title) {
    return (
      <BookmarkGridWithData
        className={className}
        layout={effectiveLayout}
        isCompact={isCompact}
        title={title}
        subtitle={subtitle}
        tagId={tagId}
        tagIds={tagIds}
        showSettings={showSettings}
        headerExtra={headerExtra}
        workspaceLoading={workspaceLoading}
        disableGrouping={disableGrouping}
      />
    )
  }

  // Otherwise, render simple wrapper mode
  return (
    <BookmarkGridWrapper
      layout={effectiveLayout}
      minCardWidth={280}
      gap="responsive"
      className={className}
      isCompact={isCompact}
    >
      {children}
    </BookmarkGridWrapper>
  )
}
