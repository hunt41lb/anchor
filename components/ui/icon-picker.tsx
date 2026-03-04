// @/components/ui/icon-picker.tsx

"use client"

import type React from "react"
import { useState } from "react"
import { Search, X } from 'lucide-react'
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

// Import a curated set of popular icons from lucide-react
import * as Icons from "lucide-react"

// Define the icon type
type IconComponent = React.ComponentType<React.SVGProps<SVGSVGElement>>

// Curated list of popular workspace/business icons (no duplicates, verified to exist in lucide-react)
const WORKSPACE_ICONS = [
  // General workspace icons
  'Layers', 'Folder', 'FolderOpen', 'Archive', 'Briefcase', 'Building', 'Building2',
  // Business & work
  'User', 'Users', 'UserCheck', 'UserCog', 'Crown', 'Target', 'Zap', 'Star', 'Award',
  // Tech & development
  'Code', 'Terminal', 'Database', 'Server', 'Cpu', 'HardDrive', 'Monitor', 'Laptop',
  // Creative & design
  'Palette', 'Brush', 'Pen', 'PenTool', 'Image', 'Camera', 'Video', 'Music',
  // Communication
  'MessageSquare', 'Mail', 'Phone', 'Megaphone', 'Radio', 'Wifi', 'Globe',
  // Tools & utilities
  'Settings', 'Wrench', 'Hammer', 'Cog', 'DraftingCompass', 'Gauge', 'Activity', 'BarChart3',
  // Transportation & logistics
  'Truck', 'Car', 'Plane', 'Ship', 'Package', 'ShoppingCart', 'Store',
  // Education & learning
  'GraduationCap', 'BookOpen', 'Library', 'ChartArea', 'Calculator', 'Microscope',
  // Health & medical
  'Heart', 'Stethoscope', 'Pill', 'Cross', 'Shield',
  // Finance & money
  'DollarSign', 'CreditCard', 'Wallet', 'PiggyBank', 'TrendingUp', 'BarChart',
  // Home & lifestyle
  'Home', 'Coffee', 'Utensils', 'ShoppingBag', 'Gift', 'Calendar', 'Clock',
  // Nature & environment
  'TreePine', 'Leaf', 'Sun', 'Moon', 'Cloud', 'Mountain', 'Waves',
  // Shapes & symbols
  'Circle', 'Square', 'Triangle', 'Diamond', 'Hexagon'
];

interface IconPickerProps {
  value?: string
  onChange: (iconName: string) => void
  placeholder?: string
  className?: string
}

export function IconPicker({ value, onChange, placeholder = "Select an icon", className }: IconPickerProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")

  // Get the selected icon component
  const SelectedIcon = value ? (Icons[value as keyof typeof Icons] as IconComponent) : null

  // Filter icons based on search
  const filteredIcons = WORKSPACE_ICONS.filter((iconName) => iconName.toLowerCase().includes(search.toLowerCase()))

  const handleIconSelect = (iconName: string) => {
    onChange(iconName)
    setOpen(false)
    setSearch("")
  }

  const clearSelection = (e: React.MouseEvent) => {
    e.stopPropagation()
    onChange("")
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("w-full justify-start text-left font-normal", !value && "text-muted-foreground", className)}
        >
          <div className="flex items-center gap-2 flex-1">
            {SelectedIcon ? (
              <>
                <SelectedIcon className="w-4 h-4" />
                <span className="flex-1">{value}</span>
                <div
                  className="h-4 w-4 p-0 hover:bg-muted rounded-sm flex items-center justify-center cursor-pointer"
                  onClick={clearSelection}
                >
                  <X className="w-3 h-3" />
                </div>
              </>
            ) : (
              <span className="flex-1">{placeholder}</span>
            )}
          </div>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-80 p-0"
        align="start"
        side="bottom"
        sideOffset={4}
        avoidCollisions={true}
        collisionPadding={8}
        sticky="always"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className="flex flex-col">
          {/* Search Header */}
          <div className="p-3 border-b">
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search icons..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
                autoFocus={false}
              />
            </div>
          </div>

          {/* Icons Grid - Enhanced scrolling with better event handling */}
          <div
            className="h-64 overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-muted-foreground scrollbar-track-muted"
            style={{
              scrollbarWidth: 'thin',
              scrollbarColor: "hsl(var(--muted-foreground)) hsl(var(--muted))",
            }}
            onWheel={(e) => {
              // Ensure wheel events are handled properly
              e.stopPropagation()
            }}
          >
            <div className="p-3">
              {filteredIcons.length > 0 ? (
                <div className="grid grid-cols-6 gap-1">
                  {filteredIcons.map((iconName) => {
                    const IconComponent = Icons[iconName as keyof typeof Icons] as IconComponent
                    const isSelected = value === iconName

                    // Skip if icon doesn't exist in Lucide React
                    if (!IconComponent) {
                      console.warn(`Icon "${iconName}" not found in Lucide React`)
                      return null
                    }

                    return (
                      <Button
                        key={iconName}
                        variant={isSelected ? "default" : "ghost"}
                        size="sm"
                        className={cn(
                          "h-12 w-12 p-0 flex flex-col items-center justify-center hover:bg-accent hover:text-accent-foreground",
                          isSelected && "bg-primary text-primary-foreground",
                        )}
                        onClick={() => handleIconSelect(iconName)}
                        title={iconName}
                        type="button"
                      >
                        <IconComponent className="w-5 h-5" />
                      </Button>
                    )
                  })}
                </div>
              ) : (
                <div className="text-center py-6 text-muted-foreground">
                  <Search className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No icons found</p>
                  <p className="text-xs">Try a different search term</p>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="p-3 border-t bg-muted/50">
            <p className="text-xs text-muted-foreground text-center">
              {filteredIcons.length} of {WORKSPACE_ICONS.length} icons
            </p>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

// IconDisplay component - for displaying selected icons elsewhere
export interface IconDisplayProps {
  name?: string | null
  size?: number
  className?: string
  fallback?: React.ReactNode
}

export function IconDisplay({ name, size = 16, className, fallback }: IconDisplayProps) {
  // If no icon name provided, show fallback
  if (!name) {
    return fallback || <div className={cn("bg-muted rounded", className)} style={{ width: size, height: size }} />
  }

  // Get the icon component
  const IconComponent = Icons[name as keyof typeof Icons] as IconComponent

  // If icon doesn't exist, show fallback
  if (!IconComponent) {
    return fallback || <div className={cn("bg-muted rounded", className)} style={{ width: size, height: size }} />
  }

  // Render the icon
  return <IconComponent className={cn("", className)} width={size} height={size} />
}
