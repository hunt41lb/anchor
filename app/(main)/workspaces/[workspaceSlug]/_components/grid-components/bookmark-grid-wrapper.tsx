// @/app/(main)/workspaces/[workspaceSlug]/_components/grid-components/bookmark-grid-wrapper.tsx

"use client"

import React, { ReactNode } from 'react'
import type { GridLayout as ViewGridLayout } from '@/utils/view-preferences'
import { ResponsiveGrid, type ResponsiveGridLayout } from './responsive-grid'

// Legacy grid layout type for backward compatibility (matching view-preferences.ts)
export type GridLayout = 'auto' | 'grid' | 'list' | '2-cols' | '3-cols' | '4-cols' | '5-cols'
// Combined type that supports both old and new layouts
type CombinedGridLayout = GridLayout | ViewGridLayout | ResponsiveGridLayout

interface BookmarkGridWrapperProps {
  children: ReactNode
  className?: string
  layout?: CombinedGridLayout
  minCardWidth?: number
  maxCardWidth?: number
  idealCardWidth?: number
  gap?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'responsive'
  isCompact?: boolean
}

export function BookmarkGridWrapper({
  children,
  className,
  layout, // Don't provide a default - let it come from props
  minCardWidth = 280,
  maxCardWidth = 400,
  idealCardWidth = 320,
  gap = 'responsive', // Default to responsive gap
  isCompact = false
}: BookmarkGridWrapperProps) {
  // Map legacy layouts to ResponsiveGrid layouts
  const getResponsiveLayout = (layout: CombinedGridLayout | undefined): ResponsiveGridLayout => {
    console.log('🔄 BookmarkGridWrapper - Mapping layout:', {
      inputLayout: layout,
      isUndefined: layout === undefined,
      layoutType: typeof layout
    });
    
    // If no layout provided, default to auto (which will become smart-auto)
    if (!layout) {
      console.log('📌 No layout provided, defaulting to smart-auto');
      return 'smart-auto'
    }
    
    // If it's already a ResponsiveGridLayout, return as-is
    if (['smart-auto', 'container-aware', 'density-adaptive'].includes(layout as string)) {
      console.log('✅ Already a ResponsiveGridLayout:', layout);
      return layout as ResponsiveGridLayout
    }
    
    // Map legacy layouts
    switch (layout) {
      case 'auto':
      case 'grid':
        console.log('🔀 Mapping auto/grid to smart-auto');
        return 'smart-auto' // Upgrade auto/grid to smart-auto
      default:
        console.log('📋 Passing through layout:', layout);
        return layout as ResponsiveGridLayout // Pass through list, 2-cols, etc.
    }
  }

  const responsiveLayout = getResponsiveLayout(layout)
  
  console.log('📦 BookmarkGridWrapper Final:', {
    layout,
    responsiveLayout,
    isCompact,
    childrenCount: React.Children.count(children)
  })
  
  // Adjust card widths for compact mode
  const effectiveMinWidth = isCompact ? 60 : minCardWidth
  const effectiveMaxWidth = isCompact ? 80 : maxCardWidth
  const effectiveIdealWidth = isCompact ? 70 : idealCardWidth

  return (
    <ResponsiveGrid
      layout={responsiveLayout}
      minCardWidth={effectiveMinWidth}
      maxCardWidth={effectiveMaxWidth}
      idealCardWidth={effectiveIdealWidth}
      gap={gap}
      className={className}
      enableContainerQueries={true}
    >
      {children}
    </ResponsiveGrid>
  )
}