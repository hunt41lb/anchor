// @/app/(main)/_components/dialogs/settings/sections/appearance-section.tsx

import { useUserMode, useUserColorScheme } from '@/components/providers/user-preferences-provider'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent } from '@/components/ui/card'
import { THEME_OPTIONS, isValidThemeId, ThemeId, getTheme } from '@/lib/theme.config'
import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react'

export function AppearanceSection() {
  // ✅ NEW: Use UserPreferencesProvider hooks
  const { mode, setMode, mounted } = useUserMode()
  const { colorScheme, setColorScheme } = useUserColorScheme()

  const handleColorSchemeChange = (value: string) => {
    if (isValidThemeId(value)) {
      setColorScheme(value as ThemeId)
    }
  }

  // ✅ NEW: Handle mode changes with database sync
  const handleModeChange = async (newMode: 'light' | 'dark' | 'system') => {
    await setMode(newMode)
  }

  // Prevent hydration mismatch
  if (!mounted) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-4 bg-muted rounded w-1/3 mb-2"></div>
          <div className="h-10 bg-muted rounded"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Theme Mode Section */}
      <div className="space-y-4">
        <div>
          <h3 className="text-lg font-medium">Theme Mode</h3>
          <p className="text-sm text-muted-foreground">
            Choose how Anchor appears to you. Select a single theme, or sync with your system settings.
          </p>
        </div>

        {/* Mode Selection Cards */}
        <div className="grid grid-cols-3 gap-3">
          <Card
            className={`cursor-pointer transition-all hover:border-primary ${
              mode === 'light' ? 'border-primary ring-1 ring-primary' : ''
            }`}
            onClick={() => handleModeChange('light')}
          >
            <CardContent className="flex flex-col items-center p-4">
              <SunIcon className="h-6 w-6 mb-2" />
              <span className="text-sm font-medium">Light</span>
            </CardContent>
          </Card>

          <Card
            className={`cursor-pointer transition-all hover:border-primary ${
              mode === 'dark' ? 'border-primary ring-1 ring-primary' : ''
            }`}
            onClick={() => handleModeChange('dark')}
          >
            <CardContent className="flex flex-col items-center p-4">
              <MoonIcon className="h-6 w-6 mb-2" />
              <span className="text-sm font-medium">Dark</span>
            </CardContent>
          </Card>

          <Card
            className={`cursor-pointer transition-all hover:border-primary ${
              mode === 'system' ? 'border-primary ring-1 ring-primary' : ''
            }`}
            onClick={() => handleModeChange('system')}
          >
            <CardContent className="flex flex-col items-center p-4">
              <MonitorIcon className="h-6 w-6 mb-2" />
              <span className="text-sm font-medium">System</span>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Color Theme Section */}
      <div className="space-y-4">
        <div>
          <h3 className="text-lg font-medium">Color Theme</h3>
          <p className="text-sm text-muted-foreground">
            Select a color theme to personalize your experience.
          </p>
        </div>

        <div className="space-y-3">
          <Label>Theme</Label>
          <Select value={colorScheme} onValueChange={handleColorSchemeChange}>
            <SelectTrigger>
              <SelectValue placeholder="Select a theme" />
            </SelectTrigger>
            <SelectContent>
              {THEME_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  <div className="flex items-center space-x-2">
                    {/* Color Preview */}
                    <div
                      className="w-4 h-4 rounded-full border border-border"
                      style={{
                        backgroundColor: getTheme(option.value as ThemeId).preview.primary
                      }}
                    />
                    <div>
                      <div className="font-medium">{option.label}</div>
                      <div className="text-xs text-muted-foreground">
                        {option.description}
                      </div>
                    </div>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Theme Preview Card */}
        <Card>
          <CardContent className="p-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Preview</span>
                <span className="text-xs text-muted-foreground">
                  {getTheme(colorScheme).name}
                </span>
              </div>
              <div className="flex space-x-1">
                <div
                  className="w-8 h-8 rounded border"
                  style={{ backgroundColor: getTheme(colorScheme).preview.primary }}
                  title="Primary Color"
                />
                <div
                  className="w-8 h-8 rounded border"
                  style={{ backgroundColor: getTheme(colorScheme).preview.background }}
                  title="Background Color"
                />
                <div
                  className="w-8 h-8 rounded border"
                  style={{ backgroundColor: getTheme(colorScheme).preview.accent }}
                  title="Accent Color"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {getTheme(colorScheme).description}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
