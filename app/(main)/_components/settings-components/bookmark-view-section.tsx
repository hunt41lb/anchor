// @/app/(main)/_components/settings-components/bookmark-view-section.tsx

"use client"

import { useState } from "react"
import { ChevronDown, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { useViewPreferences } from "@/hooks/use-view-preferences"
import type { BookmarkSize, BookmarkLayout } from "@/utils/view-preferences"

export function BookmarkViewSection() {
  const { preferences, updateBookmarkSize, updateBookmarkLayout } = useViewPreferences()
  const [isExpanded, setIsExpanded] = useState(false)

  return (
    <div className="space-y-2">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full justify-between p-2 h-auto text-left font-medium"
      >
        <span>Bookmark Display</span>
        {isExpanded ? (
          <ChevronDown className="h-4 w-4" />
        ) : (
          <ChevronRight className="h-4 w-4" />
        )}
      </Button>

      {isExpanded && (
        <div className="space-y-4 px-2 pb-2">
          {/* Size Selection */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Size</Label>
            <RadioGroup
              value={preferences.bookmarkSize}
              onValueChange={(value: string) => updateBookmarkSize(value as BookmarkSize)}
              className="grid grid-cols-1 gap-2"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="default" id="size-default" />
                <Label htmlFor="size-default" className="text-sm cursor-pointer">
                  <div className="space-y-1">
                    <div className="font-medium">Default</div>
                    <div className="text-xs text-muted-foreground">
                      Standard sizing and spacing
                    </div>
                  </div>
                </Label>
              </div>

              <div className="flex items-center space-x-2">
                <RadioGroupItem value="expanded" id="size-expanded" />
                <Label htmlFor="size-expanded" className="text-sm cursor-pointer">
                  <div className="space-y-1">
                    <div className="font-medium">Expanded</div>
                    <div className="text-xs text-muted-foreground">
                      Larger text, more details
                    </div>
                  </div>
                </Label>
              </div>
            </RadioGroup>
          </div>

          <Separator />

          {/* Layout Selection */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Layout</Label>
            <RadioGroup
              value={preferences.bookmarkLayout}
              onValueChange={(value: string) => updateBookmarkLayout(value as BookmarkLayout)}
              className="grid grid-cols-1 gap-2"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="horizontal" id="layout-horizontal" />
                <Label htmlFor="layout-horizontal" className="text-sm cursor-pointer">
                  <div className="space-y-1">
                    <div className="font-medium">Horizontal</div>
                    <div className="text-xs text-muted-foreground">
                      Tags in a row with overflow
                    </div>
                  </div>
                </Label>
              </div>

              <div className="flex items-center space-x-2">
                <RadioGroupItem value="vertical" id="layout-vertical" />
                <Label htmlFor="layout-vertical" className="text-sm cursor-pointer">
                  <div className="space-y-1">
                    <div className="font-medium">Vertical</div>
                    <div className="text-xs text-muted-foreground">
                      All tags visible, wrapped
                    </div>
                  </div>
                </Label>
              </div>
            </RadioGroup>
          </div>
        </div>
      )}
    </div>
  )
}
