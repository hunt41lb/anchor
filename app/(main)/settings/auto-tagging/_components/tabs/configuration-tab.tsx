// @/app/(main)/settings/auto-tagging/_components/tabs/configuration-tab.tsx

"use client"

import React, { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import {
  Settings2,
  Globe,
  Network,
  GitBranch,
  Share2,
  Info,
  Sparkles,
  Save,
  RotateCcw,
  Loader2,
  AlertCircle,
  Hash,
  Link2
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface ConfigurationTabProps {
  settings?: {
    enabled: boolean
    autoCreateDomainTags: boolean
    autoCreateSubdomainTags: boolean
    enableAutoHierarchy: boolean
    enableCrossTagHierarchy: boolean
  }
  isDefault: boolean
  isLoading: boolean
  onCreateSettings: () => Promise<void>
  onUpdateSettings: (updates: Partial<NonNullable<ConfigurationTabProps['settings']>>) => Promise<void>
  onResetToDefaults: () => Promise<void>
  createPending: boolean
  updatePending: boolean
  deletePending: boolean
}

export function ConfigurationTab({
  settings,
  isDefault,
  isLoading,
  onCreateSettings,
  onUpdateSettings,
  onResetToDefaults,
  createPending,
  updatePending,
  deletePending
}: ConfigurationTabProps) {
  const [localSettings, setLocalSettings] = useState(settings)
  const [hasChanges, setHasChanges] = useState(false)

  React.useEffect(() => {
    setLocalSettings(settings)
    setHasChanges(false)
  }, [settings])

  if (isLoading) {
    return <ConfigurationTabSkeleton />
  }

  const handleSettingChange = (key: keyof NonNullable<typeof settings>, value: boolean) => {
    if (!localSettings) return

    const newSettings = { ...localSettings, [key]: value }
    setLocalSettings(newSettings)
    setHasChanges(true)
  }

  const handleSave = async () => {
    if (!localSettings) return
    await onUpdateSettings(localSettings)
    setHasChanges(false)
  }

  const handleCancel = () => {
    setLocalSettings(settings)
    setHasChanges(false)
  }

  if (isDefault && !settings) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-12">
          <div className="text-center space-y-4">
            <div className="flex justify-center">
              <div className="rounded-full bg-primary/10 p-3">
                <Sparkles className="h-6 w-6 text-primary" />
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-semibold">Enable Custom Configuration</h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Create custom auto-tagging settings for this workspace. You can always reset to defaults later.
              </p>
            </div>
            <Button onClick={onCreateSettings} disabled={createPending}>
              {createPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <Settings2 className="mr-2 h-4 w-4" />
              Create Custom Settings
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Master Toggle */}
      <Card className={cn(
        "border-2 transition-colors",
        localSettings?.enabled ? "border-primary/20 bg-primary/5" : ""
      )}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle>Auto-Tagging Engine</CardTitle>
              <CardDescription>
                Enable automatic tag creation for new bookmarks
              </CardDescription>
            </div>
            <Switch
              checked={localSettings?.enabled || false}
              onCheckedChange={(checked) => handleSettingChange('enabled', checked)}
              className="scale-125"
            />
          </div>
        </CardHeader>
      </Card>

      {/* Tag Creation Rules */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Hash className="h-5 w-5" />
            Tag Creation Rules
          </CardTitle>
          <CardDescription>
            Configure how tags are automatically generated from URLs
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <SettingItem
            icon={<Globe className="h-4 w-4" />}
            title="Domain Tags"
            description="Create tags from main domains (e.g., github.com → #github)"
            example="https://github.com/user/repo → #github"
            checked={localSettings?.autoCreateDomainTags || false}
            onCheckedChange={(checked) => handleSettingChange('autoCreateDomainTags', checked)}
            disabled={!localSettings?.enabled}
          />

          <Separator />

          <SettingItem
            icon={<Network className="h-4 w-4" />}
            title="Subdomain Tags"
            description="Create tags from subdomains (e.g., docs.github.com → #docs)"
            example="https://docs.github.com → #docs, #github"
            checked={localSettings?.autoCreateSubdomainTags || false}
            onCheckedChange={(checked) => handleSettingChange('autoCreateSubdomainTags', checked)}
            disabled={!localSettings?.enabled}
          />
        </CardContent>
      </Card>

      {/* Hierarchy Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitBranch className="h-5 w-5" />
            Tag Hierarchy
          </CardTitle>
          <CardDescription>
            Control how tags are organized in parent-child relationships
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <SettingItem
            icon={<Link2 className="h-4 w-4" />}
            title="Auto Hierarchy"
            description="Automatically create parent-child relationships between related tags"
            example="docs.github.com → #docs (child of #github)"
            checked={localSettings?.enableAutoHierarchy || false}
            onCheckedChange={(checked) => handleSettingChange('enableAutoHierarchy', checked)}
            disabled={!localSettings?.enabled}
          />

          <Separator />

          <SettingItem
            icon={<Share2 className="h-4 w-4" />}
            title="Cross-Tag Hierarchy"
            description="Allow relationships between different tag types (experimental)"
            example="Can link domain tags with category tags"
            checked={localSettings?.enableCrossTagHierarchy ?? true}
            onCheckedChange={(checked) => handleSettingChange('enableCrossTagHierarchy', checked)}
            disabled={!localSettings?.enabled}
            beta
          />
        </CardContent>
      </Card>

      {/* Info Alert */}
      {localSettings?.enabled && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            These settings apply to new bookmarks only. To apply these rules to existing bookmarks, use the &quot;Retag All&quot; feature in the Admin Tools tab.
          </AlertDescription>
        </Alert>
      )}

      {/* Action Buttons */}
      {hasChanges && (
        <Card className="border-primary">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <AlertCircle className="h-4 w-4" />
                You have unsaved changes
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={updatePending}>
                  {updatePending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Save className="mr-2 h-4 w-4" />
                  Save Changes
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Reset to Defaults */}
      {!isDefault && (
        <Card className="border-dashed">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-sm font-medium">Reset Configuration</p>
                <p className="text-xs text-muted-foreground">
                  Remove custom settings and use workspace defaults
                </p>
              </div>
              <Button
                variant="outline"
                onClick={onResetToDefaults}
                disabled={deletePending}
              >
                {deletePending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <RotateCcw className="mr-2 h-4 w-4" />
                Reset to Defaults
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function SettingItem({
  icon,
  title,
  description,
  example,
  checked,
  onCheckedChange,
  disabled,
  beta
}: {
  icon: React.ReactNode
  title: string
  description: string
  example?: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  beta?: boolean
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-2">
            {icon}
            <Label className="text-base font-medium">
              {title}
            </Label>
            {beta && (
              <Badge variant="outline" className="text-xs">
                Beta
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {description}
          </p>
          {example && (
            <div className="mt-2 flex items-center gap-1">
              <Badge variant="secondary" className="text-xs font-mono">
                Example:
              </Badge>
              <span className="text-xs text-muted-foreground font-mono">
                {example}
              </span>
            </div>
          )}
        </div>
        <Switch
          checked={checked}
          onCheckedChange={onCheckedChange}
          disabled={disabled}
        />
      </div>
    </div>
  )
}

function ConfigurationTabSkeleton() {
  return (
    <div className="space-y-6">
      {[...Array(3)].map((_, i) => (
        <Card key={i}>
          <CardHeader>
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-64 mt-2" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
