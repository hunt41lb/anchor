// @/components/ui/color-picker.tsx

"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

interface ColorPickerProps {
  value?: string
  onChange?: (color: string) => void
  className?: string
}

const predefinedColors = [
  "#64748b",// Slate 500
  "#6b7280",// Gray 500
  "#71717a",// Zinc 500
  "#737373",// Neutral 500
  "#78716c",// Stone 500
  "#ef4444",// Red 500
  "#f97316",// Orange 500
  "#f59e0b",// Amber 500
  "#eab308",// Yellow 500
  "#84cc16",// Lime 500
  "#22c55e",// Green 500
  "#10b981",// Emerald 500
  "#14b8a6",// Teal 500
  "#06b6d4",// Cyan 500
  "#0ea5e9",// Sky 500
  "#0284c7",// Sky 600
  "#3b82f6",// Blue 500
  "#6366f1",// Indigo 500
  "#4f46e5",// Indigo 600
  "#8b5cf6",// Violet 500
  "#a855f7",// Purple 500
  "#d946ef",// Fuchsia 500
  "#ec4899",// Pink 500
  "#f43f5e",// Rose 500
]

export function ColorPicker({ value = "#000000", onChange, className }: ColorPickerProps) {
  const [customColor, setCustomColor] = useState(value)
  const [isOpen, setIsOpen] = useState(false)

  const handleColorSelect = (color: string) => {
    setCustomColor(color)
    onChange?.(color)
    setIsOpen(false)
  }

  const handleCustomColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newColor = e.target.value
    setCustomColor(newColor)

    // Validate hex color format
    if (/^#[0-9A-F]{6}$/i.test(newColor)) {
      onChange?.(newColor)
    }
  }

  const handleCustomColorSubmit = () => {
    if (/^#[0-9A-F]{6}$/i.test(customColor)) {
      onChange?.(customColor)
      setIsOpen(false)
    }
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className={cn("w-[200px] justify-start text-left font-normal", className)}>
          <div className="w-4 h-4 rounded border mr-2" style={{ backgroundColor: value }} />
          {value}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3">
        <div className="space-y-3">
          <div>
            <Label className="text-sm font-medium">Preset Colors</Label>
            <div className="grid grid-cols-6 gap-2 mt-2">
              {predefinedColors.map((color) => (
                <button
                  key={color}
                  className={cn(
                    "w-8 h-8 rounded-full border-2 transition-all hover:scale-110",
                    value === color ? "border-ring" : "border-border",
                  )}
                  style={{ backgroundColor: color }}
                  onClick={() => handleColorSelect(color)}
                  title={color}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="custom-color" className="text-sm font-medium">
              Custom Hex Color
            </Label>
            <div className="flex gap-2">
              <Input
                id="custom-color"
                value={customColor}
                onChange={handleCustomColorChange}
                placeholder="#000000"
                className="font-mono text-sm"
                maxLength={7}
              />
              <Button size="sm" onClick={handleCustomColorSubmit} disabled={!/^#[0-9A-F]{6}$/i.test(customColor)}>
                Apply
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Enter a valid hex color (e.g., #ff0000)</p>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
