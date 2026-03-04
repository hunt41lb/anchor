// @/app/(main)/_components/ui/settings-dropdown.tsx

"use client"

import { useState } from "react"
import { Settings, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { ScrollArea } from "@/components/ui/scroll-area"
import { BookmarkViewSection } from "@/app/(main)/_components/settings-components/bookmark-view-section"
import { GridLayoutSection } from "@/app/(main)/_components/settings-components/grid-layout-section"
import { DisplayOptionsSection } from "@/app/(main)/_components/settings-components/display-options-section"
import { BookmarkGroupingSection } from "@/app/(main)/_components/settings-components/bookmark-grouping-section"
import { useViewPreferences } from "@/hooks/use-view-preferences"
import { cn } from "@/lib/utils"

interface SettingsDropdownProps {
  className?: string
  size?: "sm" | "md" | "lg"
}

export function SettingsDropdown({ className, size = "md" }: SettingsDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const { resetToDefaults } = useViewPreferences()

  const handleResetDefaults = () => {
    resetToDefaults()
    // Optional: Show toast notification
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size={size === "md" ? "default" : size}
          className={cn(
            "transition-colors",
            size === "sm" && "h-8 w-8 p-0",
            size === "md" && "h-9 w-9 p-0",
            size === "lg" && "h-10 w-10 p-0",
            className
          )}
          aria-label="View settings"
        >
          <Settings className={cn(
            size === "sm" && "h-3 w-3",
            size === "md" && "h-4 w-4",
            size === "lg" && "h-5 w-5"
          )} />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        className="w-80"
        align="end"
        sideOffset={8}
      >
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>View Settings</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleResetDefaults}
            className="h-auto p-1 text-xs text-muted-foreground hover:text-foreground"
            title="Reset to defaults"
          >
            <RotateCcw className="h-3 w-3 mr-1" />
            Reset
          </Button>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        <ScrollArea className="h-[500px]">
          <div className="space-y-1 p-1">
            <BookmarkGroupingSection />
            <DropdownMenuSeparator className="my-2" />
            <BookmarkViewSection />
            <DropdownMenuSeparator className="my-2" />
            <GridLayoutSection />
            <DropdownMenuSeparator className="my-2" />
            <DisplayOptionsSection />
          </div>
        </ScrollArea>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
