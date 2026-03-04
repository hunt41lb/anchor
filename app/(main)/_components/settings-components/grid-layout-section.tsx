// @/app/(main)/_components/settings-components/grid-layout-section.tsx

"use client"

import { useState } from "react"
import { ChevronDown, ChevronRight, Grid3X3, List, LayoutGrid, Grid2X2, SquareStack } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { useViewPreferences } from "@/hooks/use-view-preferences"
import type { GridLayout } from "@/utils/view-preferences"

export function GridLayoutSection() {
  const { preferences, updateGridLayout } = useViewPreferences()
  const [isExpanded, setIsExpanded] = useState(false)

  const gridOptions = [
    {
      value: "auto" as const,
      label: "Auto",
      description: "Responsive grid based on card size",
      icon: LayoutGrid
    },
    {
      value: "list" as const,
      label: "List",
      description: "Single column list",
      icon: List
    },
    {
      value: "2-cols" as const,
      label: "2 Columns",
      description: "Fixed 2-column grid",
      icon: Grid2X2
    },
    {
      value: "3-cols" as const,
      label: "3 Columns",
      description: "Fixed 3-column grid",
      icon: Grid3X3
    },
    {
      value: "4-cols" as const,
      label: "4 Columns",
      description: "Fixed 4-column grid",
      icon: SquareStack
    },
    {
      value: "5-cols" as const,
      label: "5 Columns",
      description: "Fixed 5-column grid",
      icon: SquareStack
    }
  ]

  const handleLayoutChange = (value: string) => {
    updateGridLayout(value as GridLayout)
  }

  return (
    <div className="space-y-2">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full justify-between p-2 h-auto text-left font-medium"
      >
        <span>Grid Layout</span>
        {isExpanded ? (
          <ChevronDown className="h-4 w-4" />
        ) : (
          <ChevronRight className="h-4 w-4" />
        )}
      </Button>

      {isExpanded && (
        <div className="space-y-3 px-2 pb-2">
          <RadioGroup
            value={preferences.gridLayout}
            onValueChange={handleLayoutChange}
            className="grid grid-cols-1 gap-2"
          >
            {gridOptions.map((option) => {
              const Icon = option.icon
              return (
                <div key={option.value} className="flex items-center space-x-2">
                  <RadioGroupItem value={option.value} id={`grid-${option.value}`} />
                  <Label
                    htmlFor={`grid-${option.value}`}
                    className="text-sm cursor-pointer flex-1"
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      <div className="space-y-1">
                        <div className="font-medium">{option.label}</div>
                        <div className="text-xs text-muted-foreground">
                          {option.description}
                        </div>
                      </div>
                    </div>
                  </Label>
                </div>
              )
            })}
          </RadioGroup>
        </div>
      )}
    </div>
  )
}
