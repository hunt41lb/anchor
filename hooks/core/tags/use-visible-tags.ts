// @/hooks/core/tags/use-visible-tags.ts

"use client"

import { useState, useEffect, useRef, useMemo, useCallback } from "react"

export interface Tag {
  id: string
  name: string
  color: string
}

export interface UseVisibleTagsOptions {
  tags: Tag[]
  gap?: number // Gap between individual tags
  moreButtonGap?: number // Gap between last tag and +more button
  safetyMargin?: number
  measureButtonWidth?: boolean
  maxVisible?: number // Optional max number of visible tags (for compact mode)
}

export interface UseVisibleTagsReturn {
  visibleTags: Tag[]
  hiddenTags: Tag[]
  visibleTagCount: number
  hasHiddenTags: boolean
  containerRef: React.RefObject<HTMLDivElement | null>
  measureRef: React.RefObject<HTMLDivElement | null>
  recalculate: () => void
}

export function useVisibleTags({
  tags,
  gap = 8,
  moreButtonGap = 8,
  safetyMargin = 2,
  measureButtonWidth = false,
  maxVisible
}: UseVisibleTagsOptions): UseVisibleTagsReturn {
  const [visibleTagCount, setVisibleTagCount] = useState(tags.length)
  const containerRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)

  const calculateVisibleTags = useCallback(() => {
    if (!containerRef.current || !measureRef.current) return

    const containerRect = containerRef.current.getBoundingClientRect()
    const containerWidth = containerRect.width
    const tagElements = measureRef.current.querySelectorAll('[data-tag-element]')

    let totalWidth = 0
    let count = 0

    // Calculate how much space the "more" button needs if we need to show it
    let moreButtonWidth = 0
    if (measureButtonWidth) {
      const moreButton = measureRef.current.querySelector('[data-more-button]')
      if (moreButton) {
        moreButtonWidth = (moreButton as HTMLElement).getBoundingClientRect().width
      }
    }

    // Single pass to calculate how many tags fit
    for (let i = 0; i < tagElements.length; i++) {
      const tagRect = (tagElements[i] as HTMLElement).getBoundingClientRect()
      const tagWidth = tagRect.width
      const widthNeeded = totalWidth > 0 ? totalWidth + gap + tagWidth : tagWidth

      // Check if we need to reserve space for the more button
      const availableWidth = i < tagElements.length - 1 && moreButtonWidth > 0
        ? containerWidth - moreButtonWidth - moreButtonGap - safetyMargin
        : containerWidth - safetyMargin

      // Stop if adding this tag would exceed available width
      if (widthNeeded > availableWidth) {
        break
      }

      totalWidth = widthNeeded
      count++
    }

    // Ensure at least one tag is visible if there are any tags
    if (count === 0 && tags.length > 0) {
      count = 1
    }

    // Apply maxVisible limit if specified
    if (maxVisible && count > maxVisible) {
      count = maxVisible
    }

    setVisibleTagCount(count)
  }, [tags.length, gap, moreButtonGap, safetyMargin, measureButtonWidth, maxVisible])

  // Set up ResizeObserver for responsive updates
  useEffect(() => {
    const resizeObserver = new ResizeObserver(() => {
      calculateVisibleTags()
    })

    if (containerRef.current) {
      resizeObserver.observe(containerRef.current)
      // Initial calculation with a small delay to ensure proper rendering
      const timeoutId = setTimeout(calculateVisibleTags, 50)

      return () => {
        clearTimeout(timeoutId)
        resizeObserver.disconnect()
      }
    }

    return () => {
      resizeObserver.disconnect()
    }
  }, [calculateVisibleTags])

  // Recalculate when tags change
  useEffect(() => {
    calculateVisibleTags()
  }, [tags, calculateVisibleTags])

  // Memoized values
  const visibleTags = useMemo(() =>
    tags.slice(0, visibleTagCount),
    [tags, visibleTagCount]
  )

  const hiddenTags = useMemo(() =>
    tags.slice(visibleTagCount),
    [tags, visibleTagCount]
  )

  const hasHiddenTags = hiddenTags.length > 0

  return {
    visibleTags,
    hiddenTags,
    visibleTagCount,
    hasHiddenTags,
    containerRef,
    measureRef,
    recalculate: calculateVisibleTags
  }
}
