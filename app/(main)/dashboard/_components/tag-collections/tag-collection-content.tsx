// @/app/(main)/dashboard/_components/tag-collections/tag-collection-content.tsx

"use client"

import React from 'react'
import { Home, Clock, Tag, Star, Heart, BookOpen, Folder } from 'lucide-react'
import type { TagCollection } from './tag-collection-selector'
import type { DashboardCollectionListItem } from '@/hooks/core/dashboard-collections'
import { useBookmarks } from '@/hooks/core/bookmarks'
import { MainBookmark } from '@/app/(main)/_components/ui/main-bookmark'
import { useViewPreferences } from '@/hooks/use-view-preferences'
import { getSortParams } from '@/utils/view-preferences'
import { MotionEffect } from '@/components/animations/motion-effect'

interface TagCollectionContentProps {
  collection: TagCollection
  realCollection?: DashboardCollectionListItem
}

// Icon mapping for collection icons
const getCollectionIcon = (iconName?: string | null, isRecentCollection?: boolean) => {
  if (isRecentCollection) {
    return <Clock className="h-5 w-5" />
  }

  switch (iconName) {
    case 'home': return <Home className="h-5 w-5" />
    case 'clock': return <Clock className="h-5 w-5" />
    case 'tag': return <Tag className="h-5 w-5" />
    case 'folder': return <Folder className="h-5 w-5" />
    case 'star': return <Star className="h-5 w-5" />
    case 'heart': return <Heart className="h-5 w-5" />
    case 'document': return <BookOpen className="h-5 w-5" />
    default: return <Tag className="h-5 w-5" />
  }
}

export function TagCollectionContent({ collection, realCollection }: TagCollectionContentProps) {
  const isRecentCollection = collection.name === 'Recently Added' || realCollection?.name === 'Recently Added'

  if (isRecentCollection) {
    return <RecentlyAddedContent realCollection={realCollection} />
  }

  return (
    <FilteredContent
      collection={collection}
      realCollection={realCollection}
    />
  )
}

// Component to show recently added bookmarks from all workspaces
function RecentlyAddedContent({ realCollection }: { realCollection?: DashboardCollectionListItem }) {
  // TODO: Implement recently added bookmarks from all workspaces
  // This will show bookmarks sorted by creation date, limited to last 30 days or 50 bookmarks
  return (
    <MotionEffect
      fade
      slide={{ direction: 'up', offset: 20 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      inView
      className="space-y-4"
    >
      <MotionEffect
        slide={{ direction: 'up', offset: 15 }}
        fade
        delay={0.1}
        inView
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              {getCollectionIcon(realCollection?.icon, true)}
              {realCollection?.name || 'Recently Added'}
            </h2>
            <p className="text-muted-foreground">
              Your bookmarks from the last 30 days across all workspaces
            </p>
          </div>
        </div>
      </MotionEffect>

      <MotionEffect
        slide={{ direction: 'up', offset: 30 }}
        fade
        zoom={{ initialScale: 0.95, scale: 1 }}
        delay={0.2}
        inView
      >
        <div className="border rounded-lg p-8 text-center text-muted-foreground">
          <Clock className="h-12 w-12 mx-auto mb-3 opacity-20" />
          <p className="font-medium">Recently Added Bookmarks</p>
          <p className="text-sm mt-1">
            This will show your recently added bookmarks from all workspaces
          </p>
        </div>
      </MotionEffect>
    </MotionEffect>
  )
}

// Component to show bookmarks filtered by tags
function FilteredContent({
  collection,
  realCollection
}: {
  collection: TagCollection
  realCollection?: DashboardCollectionListItem
}) {
  const hasNoTags = !realCollection?.tags || realCollection.tags.length === 0

  if (hasNoTags) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              {getCollectionIcon(realCollection?.icon)}
              {realCollection?.name || collection.name}
            </h2>
            <p className="text-muted-foreground">
              No tags configured for this collection
            </p>
          </div>
        </div>

        <div className="border rounded-lg p-8 text-center text-muted-foreground">
          <Tag className="h-12 w-12 mx-auto mb-3 opacity-20" />
          <p className="font-medium">No tags configured</p>
          <p className="text-sm mt-1">Configure this collection to show bookmarks</p>
        </div>
      </div>
    )
  }

  // Group tags by workspace for better display
  const tagsByWorkspace = realCollection.tags?.reduce((acc, tag) => {
    const workspaceSlug = tag.workspace.slug
    if (!acc[workspaceSlug]) {
      acc[workspaceSlug] = {
        workspace: tag.workspace,
        tags: []
      }
    }
    acc[workspaceSlug].tags.push(tag)
    return acc
  }, {} as Record<string, { workspace: typeof realCollection.tags[0]['workspace'], tags: typeof realCollection.tags }>) || {}

  return (
    <MotionEffect
      fade
      slide={{ direction: 'up', offset: 20 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      inView
      className="space-y-4"
    >
      {/* Display bookmarks by workspace */}
      <div className="space-y-8">
        {Object.entries(tagsByWorkspace).map(([workspaceSlug, { workspace, tags }], index) => (
          <MotionEffect
            key={workspaceSlug}
            slide={{ direction: 'up', offset: 30 }}
            fade
            zoom={{ initialScale: 0.98, scale: 1 }}
            delay={0.1 + index * 0.1}
            inView
          >
            <WorkspaceBookmarks
              workspaceSlug={workspaceSlug}
              workspaceName={workspace.name}
              tagIds={tags.map(tag => tag.tagId)}
            />
          </MotionEffect>
        ))}
      </div>
    </MotionEffect>
  )
}

// Component to display bookmarks for a specific workspace and set of tags
function WorkspaceBookmarks({
  workspaceSlug,
  workspaceName,
  tagIds
}: {
  workspaceSlug: string
  workspaceName: string
  tagIds: string[]
}) {
  const { preferences } = useViewPreferences()
  const sortParams = getSortParams(preferences.sortOrder)

  // Fetch bookmarks filtered by the tag IDs
  const { bookmarks, isLoading, error } = useBookmarks({
    workspaceSlug,
    filters: { tagIds },
    sortBy: sortParams.sortBy as 'createdAt' | 'updatedAt' | 'title' | 'domain',
    sortOrder: sortParams.sortOrder,
    page: 1,
    limit: 20 // Limit for dashboard display
  })

  // Helper function to get favicon URL from a custom URL
  function getFaviconFromCustomUrl(customUrl: string | null | undefined): string | null {
    if (!customUrl) return null
    try {
      const url = customUrl.startsWith('http') ? customUrl : `https://${customUrl}`
      const urlObj = new URL(url)
      const domain = urlObj.hostname
      return `https://www.google.com/s2/favicons?domain=${domain}&sz=128`
    } catch {
      return null
    }
  }

  if (isLoading) {
    return (
      <MotionEffect
        fade
        slide={{ direction: 'up', offset: 15 }}
        inView
        className="space-y-3"
      >
        <h3 className="text-lg font-semibold text-muted-foreground">{workspaceName}</h3>
        <div className="grid grid-cols-1 min-[500px]:grid-cols-2 min-[900px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <MotionEffect
              key={i}
              fade
              zoom={{ initialScale: 0.95, scale: 1 }}
              delay={i * 0.05}
              inView
            >
              <div className="h-32 w-full rounded-lg bg-muted animate-pulse" />
            </MotionEffect>
          ))}
        </div>
      </MotionEffect>
    )
  }

  if (error) {
    return (
      <MotionEffect
        fade
        slide={{ direction: 'up', offset: 15 }}
        zoom={{ initialScale: 0.95, scale: 1 }}
        inView
        className="space-y-3"
      >
        <h3 className="text-lg font-semibold text-muted-foreground">{workspaceName}</h3>
        <div className="border rounded-lg p-6 text-center text-muted-foreground">
          <Tag className="h-8 w-8 mx-auto mb-2 opacity-20" />
          <p className="text-sm">Failed to load bookmarks from {workspaceName}</p>
          <p className="text-xs mt-1 opacity-75">{error.message}</p>
        </div>
      </MotionEffect>
    )
  }

  if (bookmarks.length === 0) {
    return (
      <MotionEffect
        fade
        slide={{ direction: 'up', offset: 15 }}
        zoom={{ initialScale: 0.95, scale: 1 }}
        inView
        className="space-y-3"
      >
        <h3 className="text-lg font-semibold text-muted-foreground">{workspaceName}</h3>
        <div className="border rounded-lg p-6 text-center text-muted-foreground">
          <Tag className="h-8 w-8 mx-auto mb-2 opacity-20" />
          <p className="text-sm">No bookmarks with these tags in {workspaceName}</p>
        </div>
      </MotionEffect>
    )
  }

  return (
    <MotionEffect
      fade
      slide={{ direction: 'up', offset: 20 }}
      inView
      className="space-y-3"
    >
      <MotionEffect
        slide={{ direction: 'up', offset: 10 }}
        fade
        delay={0.1}
        inView
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">{workspaceName}</h3>
          <span className="text-sm text-muted-foreground">
            {bookmarks.length} bookmark{bookmarks.length === 1 ? '' : 's'}
          </span>
        </div>
      </MotionEffect>
      
      <div className="grid grid-cols-1 min-[500px]:grid-cols-2 min-[900px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-3">
        {bookmarks.map((bookmark, index) => (
          <MotionEffect
            key={bookmark.id}
            slide={{ direction: 'up', offset: 30 }}
            fade
            zoom={{ initialScale: 0.95, scale: 1 }}
            delay={0.2 + index * 0.05}
            inView
            transition={{
              type: 'spring',
              stiffness: 300,
              damping: 25
            }}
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
      </div>
    </MotionEffect>
  )
}
