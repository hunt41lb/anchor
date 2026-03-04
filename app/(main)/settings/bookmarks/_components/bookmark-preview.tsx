// @/app/(main)/settings/bookmarks/_components/bookmark-preview.tsx

"use client"

import { cn } from "@/lib/utils"
import { Card, CardHeader, CardFooter } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

// Reusable bookmark card component for the preview
function BookmarkCard({
  density,
  size,
  layout,
  iconSize
}: {
  density: "comfortable" | "cozy" | "compact"
  size: "default" | "expanded"
  layout: "horizontal" | "vertical"
  iconSize: "xs" | "sm" | "md" | "lg"
}) {
  return (
    <Card className="overflow-hidden">
      {layout === 'vertical' ? (
        // Vertical Layout
        <>
          <CardHeader className={cn(
            "space-y-2",
            density === 'compact' && "pb-2 pt-4 px-3",
            density === 'cozy' && "pb-2.5",
            density === 'comfortable' && "pb-3"
          )}>
            <div className="flex items-center justify-between">
              {/* Settings icon skeleton (3 dots) */}
              <div></div>
              <Skeleton className="h-6 w-6 rounded-md flex-shrink-0 opacity-50" />
            </div>

            {/* Icon/Favicon skeleton - centered */}
            <div className="flex justify-center">
              <Skeleton className={cn(
                "rounded-md",
                iconSize === 'xs' && "h-6 w-6",
                iconSize === 'sm' && "h-8 w-8",
                iconSize === 'md' && "h-10 w-10",
                iconSize === 'lg' && "h-12 w-12"
              )} />
            </div>

            {/* Text content - centered */}
            <div className="space-y-1 text-center">
              {/* Title skeleton */}
              <Skeleton className={cn(
                "rounded mx-auto",
                size === 'default' && "h-4 w-3/4",
                size === 'expanded' && "h-5 w-3/4"
              )} />
              {/* Domain skeleton */}
              <Skeleton className={cn(
                "rounded mx-auto",
                size === 'default' && "h-3 w-1/2",
                size === 'expanded' && "h-3.5 w-1/2"
              )} />
              {/* Description skeleton - only shown in expanded mode */}
              {size === 'expanded' && (
                <Skeleton className="h-3 w-5/6 rounded mt-1 mx-auto" />
              )}
            </div>
          </CardHeader>
        </>
      ) : (
        // Horizontal Layout (default)
        <CardHeader className={cn(
          "flex flex-row items-start justify-between space-y-0 gap-2",
          density === 'compact' && "pb-2 pt-4 px-3",
          density === 'cozy' && "pb-2.5",
          density === 'comfortable' && "pb-3"
        )}>
          <div className="flex items-start gap-2 flex-1 min-w-0">
            {/* Icon/Favicon skeleton */}
            <Skeleton className={cn(
              "rounded-md flex-shrink-0",
              iconSize === 'xs' && "h-6 w-6",
              iconSize === 'sm' && "h-7 w-7",
              iconSize === 'md' && "h-9 w-9",
              iconSize === 'lg' && "h-11 w-11"
            )} />

            <div className="space-y-1 flex-1 min-w-0">
              {/* Title skeleton */}
              <Skeleton className={cn(
                "rounded",
                size === 'default' && "h-4 w-3/4",
                size === 'expanded' && "h-5 w-3/4"
              )} />
              {/* Domain skeleton */}
              <Skeleton className={cn(
                "rounded",
                size === 'default' && "h-3 w-1/2",
                size === 'expanded' && "h-3.5 w-1/2"
              )} />
              {/* Description skeleton - only shown in expanded mode */}
              {size === 'expanded' && (
                <Skeleton className="h-3 w-5/6 rounded mt-1" />
              )}
            </div>
          </div>

          {/* Settings icon skeleton (3 dots) */}
          <Skeleton className="h-6 w-6 rounded-md flex-shrink-0 opacity-50" />
        </CardHeader>
      )}

      <CardFooter className={cn(
        "flex flex-wrap gap-1",
        layout === 'vertical' && "justify-center",
        density === 'compact' && "pt-2 pb-3 px-3",
        density === 'cozy' && "pt-2.5 pb-3.5",
        density === 'comfortable' && "pt-3 pb-4"
      )}>
        {/* Tag skeletons */}
        <Skeleton className="h-5 w-14 rounded-md" />
        <Skeleton className="h-5 w-16 rounded-md" />
        <Skeleton className="h-5 w-12 rounded-md" />
      </CardFooter>
    </Card>
  )
}

interface BookmarkPreviewProps {
  density: "comfortable" | "cozy" | "compact"
  size: "default" | "expanded"
  layout: "horizontal" | "vertical"
  iconSize: "xs" | "sm" | "md" | "lg"
  gridLayout: string
  sortOrder: "alphabetical" | "recent" | "oldest"
  groupingEnabled: boolean
  groupBy: "domain" | "subdomain" | "status"
  className?: string
}

export function BookmarkPreview({ density, size, layout, iconSize, gridLayout, sortOrder, groupingEnabled, groupBy, className }: BookmarkPreviewProps) {

  return (
    <div className={cn("w-full", className)}>
      {/* Preview Header */}
      <div className="mb-4">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          Preview
        </p>
        <p className="text-sm text-muted-foreground">
          Live preview • {sortOrder === 'alphabetical' ? 'A-Z' : sortOrder === 'recent' ? 'Recent first' : 'Oldest first'}
          {groupingEnabled && ` • Grouped by ${groupBy}`}
        </p>
      </div>

      {/* Preview Container - Larger now with more space */}
      <div
        className={cn(
          "border rounded-lg p-4 bg-muted/10",
          "overflow-hidden"
        )}
      >
        {groupingEnabled ? (
          // Grouped Layout
          <div className="space-y-4">
            {/* Group 1 */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="h-2 w-2 rounded-full bg-primary/60"></div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {groupBy === 'domain' ? 'github.com' : groupBy === 'subdomain' ? 'docs.github.com' : 'Active'}
                </p>
              </div>
              <div
                className={cn(
                  "grid",
                  gridLayout === 'list' && "grid-cols-1",
                  (gridLayout === 'auto' || !gridLayout) && "grid-cols-2",
                  gridLayout !== 'list' && gridLayout !== 'auto' && "grid-cols-2",
                  density === 'comfortable' && "gap-3",
                  density === 'cozy' && "gap-2.5",
                  density === 'compact' && "gap-2"
                )}
              >
                {Array.from({ length: 2 }).map((_, i) => (
                  <BookmarkCard key={`group1-${i}`} density={density} size={size} layout={layout} iconSize={iconSize} />
                ))}
              </div>
            </div>

            {/* Group 2 */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="h-2 w-2 rounded-full bg-secondary/60"></div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {groupBy === 'domain' ? 'google.com' : groupBy === 'subdomain' ? 'mail.google.com' : 'Archived'}
                </p>
              </div>
              <div
                className={cn(
                  "grid",
                  gridLayout === 'list' && "grid-cols-1",
                  (gridLayout === 'auto' || !gridLayout) && "grid-cols-2",
                  gridLayout !== 'list' && gridLayout !== 'auto' && "grid-cols-2",
                  density === 'comfortable' && "gap-3",
                  density === 'cozy' && "gap-2.5",
                  density === 'compact' && "gap-2"
                )}
              >
                {Array.from({ length: 2 }).map((_, i) => (
                  <BookmarkCard key={`group2-${i}`} density={density} size={size} layout={layout} iconSize={iconSize} />
                ))}
              </div>
            </div>
          </div>
        ) : (
          // Normal Grid Layout
          <div
            className={cn(
              "grid",
              // Grid layout classes
              gridLayout === 'list' && "grid-cols-1",
              gridLayout === '2-cols' && "grid-cols-1 min-[400px]:grid-cols-2",
              gridLayout === '3-cols' && "grid-cols-2",
              gridLayout === '4-cols' && "grid-cols-2",
              gridLayout === '5-cols' && "grid-cols-2",
              (gridLayout === 'auto' || !gridLayout) && "grid-cols-2",
              // Gap classes based on density
              density === 'comfortable' && "gap-4",
              density === 'cozy' && "gap-3",
              density === 'compact' && "gap-2"
            )}
          >
            {/* Show 4 bookmark preview cards */}
            {Array.from({ length: 4 }).map((_, i) => (
              <BookmarkCard key={i} density={density} size={size} layout={layout} iconSize={iconSize} />
            ))}
          </div>
        )}
      </div>

      {/* Preview Footer */}
      <div className="mt-2">
        <p className="text-xs text-muted-foreground text-center">
          {density.charAt(0).toUpperCase() + density.slice(1)} density
        </p>
      </div>
    </div>
  )
}
