// @/app/(main)/_components/ui/bookmark-components/bookmark-skeleton.tsx

"use client"

import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardHeader, CardFooter } from "@/components/ui/card"
import { cn } from "@/lib/utils"

interface BookmarkSkeletonProps {
  variant?: "full" | "tag" | "icon" | "more-indicator"
  size?: "default" | "expanded"
  className?: string
  count?: number
  animate?: boolean
}

export function BookmarkSkeleton({
  variant = "full",
  size = "default",
  className,
  count = 1,
  animate = true
}: BookmarkSkeletonProps) {

  // Tag skeleton variant
  if (variant === "tag") {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        {Array.from({ length: count }).map((_, i) => (
          <Skeleton
            key={i}
            className={cn(
              "rounded-md",
              size === "default" && "h-6 w-16",
              size === "expanded" && "h-7 w-20",
              animate && "animate-pulse"
            )}
          />
        ))}
      </div>
    )
  }

  // Icon skeleton variant
  if (variant === "icon") {
    return (
      <Skeleton
        className={cn(
          size === "default" && "rounded-md h-9 w-9",
          size === "expanded" && "rounded-md h-10 w-10",
          animate && "animate-pulse",
          className
        )}
      />
    )
  }

  // More indicator skeleton variant
  if (variant === "more-indicator") {
    return (
      <Skeleton
        className={cn(
          "rounded-md",
          size === "default" && "h-6 w-16",
          size === "expanded" && "h-7 w-20",
          animate && "animate-pulse",
          className
        )}
      />
    )
  }

  // Full bookmark skeleton (default)

  return (
    <Card className={cn(
      "w-full",
      className
    )}>
      <CardHeader className={cn(
        "flex flex-row items-start justify-between space-y-0",
        size === "default" && "pb-2",
        size === "expanded" && "pb-3"
      )}>
        <div className="space-y-2 flex-1">
          {/* Title skeleton */}
          <Skeleton
            className={cn(
              "rounded",
              size === "default" && "h-5 w-3/4",
              size === "expanded" && "h-6 w-3/4",
              animate && "animate-pulse"
            )}
          />
          {/* Description skeleton */}
          <Skeleton
            className={cn(
              "rounded",
              size === "default" && "h-3 w-1/2",
              size === "expanded" && "h-4 w-2/3",
              animate && "animate-pulse"
            )}
          />
        </div>
        {/* Icon skeleton */}
        <BookmarkSkeleton
          variant="icon"
          size={size}
          animate={animate}
        />
      </CardHeader>

      <CardFooter className={cn(
        size === "default" && "pt-2 pb-3",
        size === "expanded" && "pt-3 pb-4"
      )}>
        <div className="flex items-center gap-2 w-full">
          {/* Tag skeletons */}
          <div className="flex items-center gap-2 flex-1">
            <BookmarkSkeleton
              variant="tag"
              size={size}
              count={size === "expanded" ? 4 : 3}
              animate={animate}
            />
          </div>
          {/* More indicator skeleton */}
          <BookmarkSkeleton
            variant="more-indicator"
            size={size}
            animate={animate}
          />
        </div>
      </CardFooter>
    </Card>
  )
}

// Progressive loading animation component
export function BookmarkSkeletonGroup({
  count = 3,
  size = "default",
  staggerDelay = 100,
  className
}: {
  count?: number
  size?: "default" | "expanded"
  staggerDelay?: number
  className?: string
}) {
  return (
    <div className={cn("space-y-3", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          style={{
            animationDelay: `${i * staggerDelay}ms`
          }}
          className="animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-both"
        >
          <BookmarkSkeleton size={size} />
        </div>
      ))}
    </div>
  )
}
