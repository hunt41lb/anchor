// @/app/(main)/_components/settings-components/bookmark-grouping-section.tsx

"use client"

import { useState } from "react"
import { Check, ChevronDown, ChevronRight, Layers3 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useViewPreferences } from "@/hooks/use-view-preferences"

// Grouping options with descriptions
type GroupingOption = {
  value: 'domain' | 'subdomain' | 'status'
  label: string
  description: string
  disabled?: boolean
}

const GROUPING_OPTIONS: GroupingOption[] = [
  {
    value: 'domain',
    label: 'Domain',
    description: 'Group by website domain (e.g., apple.com, google.com)'
  },
  {
    value: 'subdomain',
    label: 'Subdomain',
    description: 'Group by subdomain (e.g., docs.example.com, api.example.com)'
  },
  {
    value: 'status',
    label: 'Status',
    description: 'Group by reachability status (Active, Unreachable, Unknown)',
    disabled: true
  }
]

type BookmarkGroupingSectionProps = object

export function BookmarkGroupingSection({}: BookmarkGroupingSectionProps) {
  const [isExpanded, setIsExpanded] = useState(false) // Closed by default
  const { preferences, updateGroupingEnabled, updateGroupBy } = useViewPreferences()

  const handleGroupingToggle = (enabled: boolean) => {
    updateGroupingEnabled(enabled)
  }

  const handleGroupByChange = (value: string) => {
    updateGroupBy(value as "domain" | "subdomain" | "status")
  }

  const selectedGroupOption = GROUPING_OPTIONS.find(option => option.value === preferences.groupBy)

  return (
    <div className="space-y-2">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full justify-between p-2 h-auto text-left font-medium"
      >
        <div className="flex items-center gap-2">
          <Layers3 className="h-4 w-4" />
          <span>Bookmark Grouping</span>
        </div>
        {isExpanded ? (
          <ChevronDown className="h-4 w-4" />
        ) : (
          <ChevronRight className="h-4 w-4" />
        )}
      </Button>

      {isExpanded && (
        <div className="space-y-4 px-2 pb-2">
          {/* Enable/Disable Grouping Toggle */}
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-sm font-medium">Enable Grouping</Label>
              <p className="text-xs text-muted-foreground">
                Group bookmarks instead of showing them in a flat list
              </p>
            </div>
            <Switch
              checked={preferences.groupingEnabled}
              onCheckedChange={handleGroupingToggle}
            />
          </div>

          {/* Grouping Options - Only show when grouping is enabled */}
          {preferences.groupingEnabled && (
            <>
              {/* Group By Selection */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Group By</Label>
                <Select value={preferences.groupBy} onValueChange={handleGroupByChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select grouping method">
                      <div className="flex items-center gap-2">
                        <span>{selectedGroupOption?.label}</span>
                      </div>
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {GROUPING_OPTIONS.map((option) => (
                      <SelectItem
                        key={option.value}
                        value={option.value}
                        disabled={option.disabled}
                      >
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <span className={`font-medium ${option.disabled ? 'text-muted-foreground' : ''}`}>
                              {option.label}
                              {option.disabled && ' (Coming Soon)'}
                            </span>
                            {preferences.groupBy === option.value && (
                              <Check className="h-3 w-3 text-primary" />
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {option.description}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedGroupOption && (
                  <p className="text-xs text-muted-foreground">
                    {selectedGroupOption.description}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
