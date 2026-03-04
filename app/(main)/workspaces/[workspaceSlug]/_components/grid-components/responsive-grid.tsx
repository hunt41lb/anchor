// @/app/(main)/workspaces/[workspaceSlug]/_components/grid-components/responsive-grid.tsx

"use client"

import React, { ReactNode, useMemo, useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import type { GridLayout as ViewGridLayout } from '@/utils/view-preferences'
import { useViewPreferences } from '@/hooks/use-view-preferences'

// Responsive grid layout types with new intelligent options
export type ResponsiveGridLayout = 
  | 'smart-auto'      // Intelligent auto-sizing based on content
  | 'container-aware' // Uses container queries
  | 'density-adaptive' // Adapts to display density preference
  | ViewGridLayout    // Legacy layouts for backward compatibility

interface ResponsiveGridProps {
  children: ReactNode
  className?: string
  layout?: ResponsiveGridLayout
  
  // Sizing options
  minCardWidth?: number
  maxCardWidth?: number
  idealCardWidth?: number
  
  // Spacing
  gap?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'responsive'
  padding?: 'none' | 'sm' | 'md' | 'lg'
  
  // Responsive behavior
  enableContainerQueries?: boolean
}

// Smart breakpoint calculator based on content
function calculateOptimalColumns(containerWidth: number, cardWidth: number, gap: number): number {
  // Account for gaps between items
  const availableWidth = containerWidth - gap
  const widthPerItem = cardWidth + gap
  const columns = Math.floor(availableWidth / widthPerItem)
  return Math.max(1, Math.min(columns, 6)) // Cap between 1-6 columns
}

// Responsive gap system that scales with container and density
function getResponsiveGapClasses(gap: ResponsiveGridProps['gap'], density: string) {
  const baseGaps = {
    xs: { comfortable: 'gap-1', cozy: 'gap-0.5', compact: 'gap-0.5' },
    sm: { comfortable: 'gap-2', cozy: 'gap-1.5', compact: 'gap-1' },
    md: { comfortable: 'gap-4', cozy: 'gap-3', compact: 'gap-2' },
    lg: { comfortable: 'gap-6', cozy: 'gap-4', compact: 'gap-3' },
    xl: { comfortable: 'gap-8', cozy: 'gap-6', compact: 'gap-4' },
    responsive: { 
      comfortable: 'gap-2 sm:gap-3 md:gap-4 lg:gap-5', 
      cozy: 'gap-1.5 sm:gap-2 md:gap-3 lg:gap-4', 
      compact: 'gap-1 sm:gap-1.5 md:gap-2 lg:gap-3' 
    }
  }
  
  return baseGaps[gap || 'md'][density as keyof typeof baseGaps.md] || baseGaps.md.comfortable
}

// Hook for container size detection
function useContainerSize(ref: React.RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  
  useEffect(() => {
    if (!ref.current) return
    
    // Get initial size immediately
    const rect = ref.current.getBoundingClientRect()
    setSize({
      width: rect.width,
      height: rect.height
    })
    
    const observer = new ResizeObserver(entries => {
      const entry = entries[0]
      if (entry) {
        setSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height
        })
      }
    })
    
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref])
  
  return size
}

export function ResponsiveGrid({
  children,
  className,
  layout,
  minCardWidth = 280,
  maxCardWidth = 400,
  idealCardWidth = 320,
  gap = 'responsive',
  padding = 'md',
  enableContainerQueries = true
}: ResponsiveGridProps) {
  const { preferences } = useViewPreferences()
  const containerRef = React.useRef<HTMLDivElement>(null)
  const containerSize = useContainerSize(containerRef)
  
  // Use user preferences if layout not specified
  const effectiveLayout = layout || preferences.gridLayout
  
  // Debug logging
  useEffect(() => {
    console.log('🔧 ResponsiveGrid Debug:', {
      layout: layout,
      effectiveLayout: effectiveLayout,
      preferences_gridLayout: preferences.gridLayout,
      containerWidth: containerSize.width,
      minCardWidth,
      maxCardWidth,
      gap,
      className
    })
  }, [layout, effectiveLayout, preferences.gridLayout, containerSize.width, minCardWidth, maxCardWidth, gap, className])
  
  // Calculate optimal grid configuration
  const gridConfig = useMemo(() => {
    // Use a reasonable default width if container isn't measured yet
    const effectiveWidth = containerSize.width || (typeof window !== 'undefined' ? window.innerWidth : 1200)
    
    console.log('📐 Grid Config Calculation:', {
      effectiveLayout,
      effectiveWidth,
      containerSize_width: containerSize.width,
      windowWidth: typeof window !== 'undefined' ? window.innerWidth : 'SSR'
    })
    
    if (!effectiveWidth) return { columns: 'auto', gridTemplate: `repeat(auto-fill, minmax(${minCardWidth}px, 1fr))` }
    
    switch (effectiveLayout) {
      case 'smart-auto': {
        // Intelligent auto-sizing based on available space
        const gapSize = gap === 'responsive' ? 16 : 16 // Approximate gap in px
        const optimalColumns = calculateOptimalColumns(effectiveWidth, idealCardWidth, gapSize)
        
        // Ensure cards don't get too small or too large
        const actualCardWidth = Math.max(
          minCardWidth, 
          Math.min(maxCardWidth, (effectiveWidth - (optimalColumns + 1) * gapSize) / optimalColumns)
        )
        
        return {
          columns: optimalColumns,
          gridTemplate: `repeat(${optimalColumns}, minmax(${minCardWidth}px, ${actualCardWidth}px))`,
          justifyContent: optimalColumns * actualCardWidth < effectiveWidth ? 'center' : 'stretch'
        }
      }
      
      case 'container-aware': {
        // Uses CSS container queries for better responsiveness
        return {
          columns: 'auto',
          gridTemplate: `repeat(auto-fill, minmax(min(${minCardWidth}px, 100%), 1fr))`,
          containerQuery: true
        }
      }
      
      case 'density-adaptive': {
        // Adapts grid based on display density preference
        const densityMultiplier = {
          compact: 0.8,
          cozy: 0.9,
          comfortable: 1.0
        }[preferences.displayDensity]
        
        const adaptedCardWidth = idealCardWidth * densityMultiplier
        const gapSize = 16 * densityMultiplier
        const columns = calculateOptimalColumns(effectiveWidth, adaptedCardWidth, gapSize)
        
        return {
          columns,
          gridTemplate: `repeat(${columns}, minmax(${minCardWidth * densityMultiplier}px, 1fr))`
        }
      }
      
      // Fixed column layouts with equal width columns
      case 'list': {
        console.log('📊 Using list layout');
        return { columns: 1, gridTemplate: '1fr' }
      }
      case '2-cols': {
        console.log('📊 Using 2-cols layout');
        return { columns: 2, gridTemplate: 'repeat(2, 1fr)' }
      }
      case '3-cols': {
        console.log('📊 Using 3-cols layout');
        return { columns: 3, gridTemplate: 'repeat(3, 1fr)' }
      }
      case '4-cols': {
        console.log('📊 Using 4-cols layout');
        return { columns: 4, gridTemplate: 'repeat(4, 1fr)' }
      }
      case '5-cols': {
        console.log('📊 Using 5-cols layout');
        return { columns: 5, gridTemplate: 'repeat(5, 1fr)' }
      }
      
      // Handle 'grid' and 'auto' layouts from preferences
      case 'grid':
      case 'auto':
        // These should map to smart-auto behavior
        return {
          columns: 'auto',
          gridTemplate: `repeat(auto-fill, minmax(${minCardWidth}px, 1fr))`
        }

      default: {
        // Fallback to original auto behavior
        return {
          columns: 'auto',
          gridTemplate: `repeat(auto-fill, minmax(${minCardWidth}px, 1fr))`
        }
      }
    }
  }, [effectiveLayout, containerSize.width, preferences.displayDensity, minCardWidth, maxCardWidth, idealCardWidth, gap])
  
  // Responsive gap classes based on density
  const gapClasses = getResponsiveGapClasses(gap, preferences.displayDensity)
  
  // Padding classes
  const paddingClasses = {
    none: '',
    sm: 'p-2',
    md: 'p-4', 
    lg: 'p-6'
  }[padding]
  
  // Main grid styles - memoized to prevent unnecessary re-renders
  const gridStyles = useMemo(() => {
    // Container query styles for modern browsers
    const containerStyles = enableContainerQueries && gridConfig.containerQuery ? {
      containerType: 'inline-size' as const,
    } : undefined
    
    return {
      display: 'grid',
      gridTemplateColumns: gridConfig.gridTemplate,
      justifyContent: gridConfig.justifyContent || 'stretch',
      width: '100%',
      maxWidth: '100%',
      ...containerStyles
    }
  }, [gridConfig.gridTemplate, gridConfig.justifyContent, gridConfig.containerQuery, enableContainerQueries])
  
  // Log the final computed styles
  useEffect(() => {
    console.log('🎨 Final Grid Styles:', {
      gridTemplate: gridConfig.gridTemplate,
      columns: gridConfig.columns,
      justifyContent: gridConfig.justifyContent,
      gapClasses,
      paddingClasses,
      computedStyles: gridStyles
    })
  }, [gridConfig, gapClasses, paddingClasses, gridStyles])
  
  return (
    <div
      ref={containerRef}
      style={gridStyles}
      className={cn(
        gapClasses,
        paddingClasses,
        // Don't add 'grid' class since we're setting display:grid via style prop
        'w-full max-w-full',
        // Force grid items to respect their cell boundaries
        '[&>*]:min-w-0 [&>*]:w-full',
        // Smooth transitions for layout changes
        'transition-all duration-300 ease-in-out',
        // Container query support detection
        enableContainerQueries && '@container/grid',
        className
      )}
      // Add data attributes for CSS container queries
      data-columns={gridConfig.columns}
      data-layout={effectiveLayout}
      onMouseEnter={() => {
        // Log actual computed styles when hovering
        if (containerRef.current) {
          const computed = window.getComputedStyle(containerRef.current);
          const childElements = containerRef.current.children;
          const firstChildComputed = childElements[0] ? window.getComputedStyle(childElements[0] as HTMLElement) : null;
          
          console.log('🖱️ Hover - Actual Computed Styles:', {
            display: computed.display,
            gridTemplateColumns: computed.gridTemplateColumns,
            gap: computed.gap,
            width: computed.width,
            padding: computed.padding,
            childrenCount: React.Children.count(children),
            actualChildrenInDOM: childElements.length,
            firstChildWidth: firstChildComputed?.width,
            firstChildDisplay: firstChildComputed?.display,
            className: containerRef.current.className,
            inlineStyles: containerRef.current.getAttribute('style')
          });
          
          // Log each child's width
          if (childElements.length > 0) {
            const childWidths = Array.from(childElements).slice(0, 5).map((child, i) => ({
              index: i,
              width: window.getComputedStyle(child as HTMLElement).width,
              marginLeft: window.getComputedStyle(child as HTMLElement).marginLeft,
              marginRight: window.getComputedStyle(child as HTMLElement).marginRight
            }));
            console.log('📏 Child element widths:', childWidths);
          }
        }
      }}
    >
      {children}
    </div>
  )
}

// Wrapper component with backward compatibility
export function BookmarkGrid({
  children,
  useResponsiveGrid = true,
  ...props
}: ResponsiveGridProps & { useResponsiveGrid?: boolean }) {
  // Feature flag to gradually roll out responsive grid
  if (!useResponsiveGrid) {
    // Fallback to basic grid
    return (
      <div className={cn('grid gap-4', props.className)}>
        {children}
      </div>
    )
  }
  
  return (
    <ResponsiveGrid {...props}>
      {children}
    </ResponsiveGrid>
  )
}

export default ResponsiveGrid
