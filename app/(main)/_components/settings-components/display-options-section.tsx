// @/app/(main)/_components/settings-components/display-options-section.tsx

"use client"

import { useState } from "react"
import { ChevronDown, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { useViewPreferences } from "@/hooks/use-view-preferences"

export function DisplayOptionsSection() {
  const { preferences, updateSortOrder } = useViewPreferences()
  const [isExpanded, setIsExpanded] = useState(false)

  return (
    <div className="space-y-2">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full justify-between p-2 h-auto text-left font-medium"
      >
        <span>Display Options</span>
        {isExpanded ? (
          <ChevronDown className="h-4 w-4" />
        ) : (
          <ChevronRight className="h-4 w-4" />
        )}
      </Button>

      {isExpanded && (
        <div className="space-y-4 px-2 pb-2">
          {/* Bookmark Sort Order */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Sort Bookmarks By</Label>
            <RadioGroup
              value={preferences.sortOrder}
              onValueChange={(value: string) => updateSortOrder(value as "alphabetical" | "recent" | "oldest")}
              className="grid grid-cols-1 gap-2"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="alphabetical" id="sort-alphabetical" />
                <Label htmlFor="sort-alphabetical" className="text-sm cursor-pointer">
                  <div className="space-y-1">
                    <div className="font-medium">Alphabetical</div>
                    <div className="text-xs text-muted-foreground">
                      Sort by bookmark title (A-Z)
                    </div>
                  </div>
                </Label>
              </div>

              <div className="flex items-center space-x-2">
                <RadioGroupItem value="recent" id="sort-recent" />
                <Label htmlFor="sort-recent" className="text-sm cursor-pointer">
                  <div className="space-y-1">
                    <div className="font-medium">Recently Added</div>
                    <div className="text-xs text-muted-foreground">
                      Show newest bookmarks first
                    </div>
                  </div>
                </Label>
              </div>

              <div className="flex items-center space-x-2">
                <RadioGroupItem value="oldest" id="sort-oldest" />
                <Label htmlFor="sort-oldest" className="text-sm cursor-pointer">
                  <div className="space-y-1">
                    <div className="font-medium">Oldest First</div>
                    <div className="text-xs text-muted-foreground">
                      Show oldest bookmarks first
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
