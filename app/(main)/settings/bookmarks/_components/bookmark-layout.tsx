// @/app/(main)/settings/bookmarks/_components/bookmark-layout.tsx

"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { useViewPreferences } from "@/hooks/use-view-preferences"
import { BookmarkPreview } from "./bookmark-preview"

export function BookmarkLayout() {
  const {
    preferences,
    updateDisplayDensity,
    updateBookmarkSize,
    updateBookmarkLayout,
    updateIconSize,
    updateGridLayout,
    updateSortOrder,
    updateGroupingEnabled,
    updateGroupBy
  } = useViewPreferences()

  const handleDensityChange = (value: string) => {
    updateDisplayDensity(value as "comfortable" | "cozy" | "compact")
  }

  const handleSizeChange = (value: string) => {
    updateBookmarkSize(value as "default" | "expanded")
  }

  const handleLayoutChange = (value: string) => {
    updateBookmarkLayout(value as "horizontal" | "vertical")
  }

  const handleIconSizeChange = (value: string) => {
    updateIconSize(value as "xs" | "sm" | "md" | "lg")
  }

  const handleGridLayoutChange = (value: string) => {
    updateGridLayout(value as "auto" | "grid" | "list" | "2-cols" | "3-cols" | "4-cols" | "5-cols")
  }

  const handleSortOrderChange = (value: string) => {
    updateSortOrder(value as "alphabetical" | "recent" | "oldest")
  }

  const handleGroupingEnabledChange = (checked: boolean) => {
    updateGroupingEnabled(checked)
  }

  const handleGroupByChange = (value: string) => {
    updateGroupBy(value as "domain" | "subdomain" | "status")
  }

  return (
    <div className="flex flex-col lg:flex-row gap-8 max-w-7xl mx-auto px-4">
      {/* Left Side: Settings - Move toward center */}
      <div className="lg:w-1/2 lg:pl-8 space-y-6">
        {/* Display Density Setting */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <h3 className="text-lg font-medium">Display Density</h3>
            <p className="text-sm text-muted-foreground">
              Control the spacing and sizing of your bookmarks
            </p>
          </div>

          <div className="sm:w-64">
            <Select
          value={preferences.displayDensity}
          onValueChange={handleDensityChange}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select density">
              {/* Show only the main title in the trigger */}
              {preferences.displayDensity === 'comfortable' && 'Comfortable'}
              {preferences.displayDensity === 'cozy' && 'Cozy'}
              {preferences.displayDensity === 'compact' && 'Compact'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="comfortable" className="h-12">
              <div className="flex flex-col py-1">
                <span>Comfortable</span>
                <span className="text-xs text-muted-foreground">
                  Spacious layout with large gaps
                </span>
              </div>
            </SelectItem>
            <SelectItem value="cozy" className="h-12">
              <div className="flex flex-col py-1">
                <span>Cozy</span>
                <span className="text-xs text-muted-foreground">
                  Balanced spacing and sizing
                </span>
              </div>
            </SelectItem>
            <SelectItem value="compact" className="h-12">
              <div className="flex flex-col py-1">
                <span>Compact</span>
                <span className="text-xs text-muted-foreground">
                  Dense layout with minimal gaps
                </span>
              </div>
            </SelectItem>
          </SelectContent>
            </Select>
          </div>
        </div>

        {/* Bookmark Size Setting */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <h3 className="text-lg font-medium">Bookmark Size</h3>
            <p className="text-sm text-muted-foreground">
              Choose how much information to display on each bookmark
            </p>
          </div>

          <div className="sm:w-64">
            <Select
              value={preferences.bookmarkSize}
              onValueChange={handleSizeChange}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select size">
                  {preferences.bookmarkSize === 'default' && 'Default'}
                  {preferences.bookmarkSize === 'expanded' && 'Expanded'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="default" className="h-12">
                  <div className="flex flex-col py-1">
                    <span>Default</span>
                    <span className="text-xs text-muted-foreground">
                      Shows title and domain only
                    </span>
                  </div>
                </SelectItem>
                <SelectItem value="expanded" className="h-12">
                  <div className="flex flex-col py-1">
                    <span>Expanded</span>
                    <span className="text-xs text-muted-foreground">
                      Shows title, domain, and description
                    </span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Bookmark Layout Setting */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <h3 className="text-lg font-medium">Bookmark Layout</h3>
            <p className="text-sm text-muted-foreground">
              Choose how content is arranged within each bookmark
            </p>
          </div>

          <div className="sm:w-64">
            <Select
              value={preferences.bookmarkLayout}
              onValueChange={handleLayoutChange}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select layout">
                  {preferences.bookmarkLayout === 'horizontal' && 'Horizontal'}
                  {preferences.bookmarkLayout === 'vertical' && 'Vertical'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="horizontal" className="h-12">
                  <div className="flex flex-col py-1">
                    <span>Horizontal</span>
                    <span className="text-xs text-muted-foreground">
                      Icon and text side by side
                    </span>
                  </div>
                </SelectItem>
                <SelectItem value="vertical" className="h-12">
                  <div className="flex flex-col py-1">
                    <span>Vertical</span>
                    <span className="text-xs text-muted-foreground">
                      Icon above text content
                    </span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Icon Size Setting */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <h3 className="text-lg font-medium">Icon Size</h3>
            <p className="text-sm text-muted-foreground">
              Choose the size of bookmark icons
            </p>
          </div>

          <div className="sm:w-64">
            <Select
              value={preferences.iconSize}
              onValueChange={handleIconSizeChange}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select icon size">
                  {preferences.iconSize === 'xs' && 'Extra Small'}
                  {preferences.iconSize === 'sm' && 'Small'}
                  {preferences.iconSize === 'md' && 'Medium'}
                  {preferences.iconSize === 'lg' && 'Large'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="xs" className="h-12">
                  <div className="flex flex-col py-1">
                    <span>Extra Small</span>
                    <span className="text-xs text-muted-foreground">
                      Compact icon size for maximum density
                    </span>
                  </div>
                </SelectItem>
                <SelectItem value="sm" className="h-12">
                  <div className="flex flex-col py-1">
                    <span>Small</span>
                    <span className="text-xs text-muted-foreground">
                      Smaller icons for more content
                    </span>
                  </div>
                </SelectItem>
                <SelectItem value="md" className="h-12">
                  <div className="flex flex-col py-1">
                    <span>Medium</span>
                    <span className="text-xs text-muted-foreground">
                      Default icon size with good visibility
                    </span>
                  </div>
                </SelectItem>
                <SelectItem value="lg" className="h-12">
                  <div className="flex flex-col py-1">
                    <span>Large</span>
                    <span className="text-xs text-muted-foreground">
                      Larger icons for better visibility
                    </span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Grid Layout Setting */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <h3 className="text-lg font-medium">Grid Layout</h3>
            <p className="text-sm text-muted-foreground">
              Choose how bookmarks are arranged in the grid
            </p>
          </div>

          <div className="sm:w-64">
            <Select
              value={preferences.gridLayout}
              onValueChange={handleGridLayoutChange}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select grid layout">
                  {preferences.gridLayout === 'auto' && 'Smart Auto'}
                  {preferences.gridLayout === 'list' && 'List'}
                  {preferences.gridLayout === '2-cols' && '2 Columns'}
                  {preferences.gridLayout === '3-cols' && '3 Columns'}
                  {preferences.gridLayout === '4-cols' && '4 Columns'}
                  {preferences.gridLayout === '5-cols' && '5 Columns'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto" className="h-12">
                  <div className="flex flex-col py-1">
                    <span>Smart Auto</span>
                    <span className="text-xs text-muted-foreground">
                      Adapts to screen size intelligently
                    </span>
                  </div>
                </SelectItem>
                <SelectItem value="list" className="h-10">
                  <div className="flex flex-col py-1">
                    <span>List</span>
                    <span className="text-xs text-muted-foreground">
                      Single column layout
                    </span>
                  </div>
                </SelectItem>
                <SelectItem value="2-cols" className="h-10">
                  <span>2 Columns</span>
                </SelectItem>
                <SelectItem value="3-cols" className="h-10">
                  <span>3 Columns</span>
                </SelectItem>
                <SelectItem value="4-cols" className="h-10">
                  <span>4 Columns</span>
                </SelectItem>
                <SelectItem value="5-cols" className="h-10">
                  <span>5 Columns</span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Sort Order Setting */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <h3 className="text-lg font-medium">Default Sort Order</h3>
            <p className="text-sm text-muted-foreground">
              How bookmarks are ordered by default
            </p>
          </div>

          <div className="sm:w-64">
            <Select
              value={preferences.sortOrder}
              onValueChange={handleSortOrderChange}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select sort order">
                  {preferences.sortOrder === 'alphabetical' && 'Alphabetical'}
                  {preferences.sortOrder === 'recent' && 'Recent First'}
                  {preferences.sortOrder === 'oldest' && 'Oldest First'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="alphabetical" className="h-12">
                  <div className="flex flex-col py-1">
                    <span>Alphabetical</span>
                    <span className="text-xs text-muted-foreground">
                      Sort by title A to Z
                    </span>
                  </div>
                </SelectItem>
                <SelectItem value="recent" className="h-12">
                  <div className="flex flex-col py-1">
                    <span>Recent First</span>
                    <span className="text-xs text-muted-foreground">
                      Newest bookmarks first
                    </span>
                  </div>
                </SelectItem>
                <SelectItem value="oldest" className="h-12">
                  <div className="flex flex-col py-1">
                    <span>Oldest First</span>
                    <span className="text-xs text-muted-foreground">
                      Oldest bookmarks first
                    </span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Grouping Enabled Setting */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <h3 className="text-lg font-medium">Enable Grouping</h3>
            <p className="text-sm text-muted-foreground">
              Group similar bookmarks together
            </p>
          </div>

          <div className="sm:w-64">
            <Switch
              checked={preferences.groupingEnabled}
              onCheckedChange={handleGroupingEnabledChange}
            />
          </div>
        </div>

        {/* Group By Setting - Only show if grouping is enabled */}
        {preferences.groupingEnabled && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <h3 className="text-lg font-medium">Group By</h3>
              <p className="text-sm text-muted-foreground">
                How to group bookmarks together
              </p>
            </div>

            <div className="sm:w-64">
              <Select
                value={preferences.groupBy}
                onValueChange={handleGroupByChange}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select grouping">
                    {preferences.groupBy === 'domain' && 'Domain'}
                    {preferences.groupBy === 'subdomain' && 'Subdomain'}
                    {preferences.groupBy === 'status' && 'Status'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="domain" className="h-12">
                    <div className="flex flex-col py-1">
                      <span>Domain</span>
                      <span className="text-xs text-muted-foreground">
                        Group by website domain
                      </span>
                    </div>
                  </SelectItem>
                  <SelectItem value="subdomain" className="h-12">
                    <div className="flex flex-col py-1">
                      <span>Subdomain</span>
                      <span className="text-xs text-muted-foreground">
                        Group by subdomain level
                      </span>
                    </div>
                  </SelectItem>
                  <SelectItem value="status" className="h-12">
                    <div className="flex flex-col py-1">
                      <span>Status</span>
                      <span className="text-xs text-muted-foreground">
                        Group by bookmark status
                      </span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>

      {/* Right Side: Preview - Move toward center */}
      <div className="lg:w-1/2 lg:pr-8 lg:sticky lg:top-0 lg:h-fit">
        <BookmarkPreview
          density={preferences.displayDensity}
          size={preferences.bookmarkSize}
          layout={preferences.bookmarkLayout}
          iconSize={preferences.iconSize}
          gridLayout={preferences.gridLayout}
          sortOrder={preferences.sortOrder}
          groupingEnabled={preferences.groupingEnabled}
          groupBy={preferences.groupBy}
          className="w-full"
        />
      </div>
    </div>
  )
}
