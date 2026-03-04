// @/app/(main)/settings/auto-tagging/page.tsx

"use client"

import React, { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { Card, CardContent } from "@/components/ui/card"
import { Loader2, Workflow } from "lucide-react"
import { toast } from 'sonner'

import { useCurrentWorkspace, useWorkspaceNavigation } from '@/components/providers/workspace-provider'
import {
  useAutoTagSettingsWithStats,
  useCreateAutoTagSettings,
  useUpdateAutoTagSettings,
  useDeleteAutoTagSettings
} from '@/hooks/core/auto-tags/use-auto-tag-settings'
import {
  useIgnoredItems,
  useAddIgnoredItem,
  useRemoveIgnoredItem
} from '@/hooks/core/auto-tags/use-ignored-items'
import {
  useRetagAllBookmarks,
  useRemoveAllAutoTags
} from '@/hooks/core/auto-tags/use-auto-tag-bulk'
import { useAutoTagRuleStats } from '@/hooks/core/auto-tags/rules'

import { NoWorkspaceSelected } from './_components/no-workspace-selected'
import { AutoTaggingTabs } from './_components/tabs/auto-tagging-tabs'
import { OverviewTab } from './_components/tabs/overview-tab'
import { ConfigurationTab } from './_components/tabs/configuration-tab'
import { FiltersTab } from './_components/tabs/filters-tab'
import { RulesTab } from './_components/tabs/rules-tab'
import { AdminToolsTab } from './_components/tabs/admin-tools-tab'
import { WorkspaceSelector } from '@/app/(main)/settings/_components/workspace-selector'
import { PageHeader } from '@/app/(main)/_components/ui/page-header'

function AutoTaggingPageContent() {
  const searchParams = useSearchParams()
  const { currentWorkspace: workspace } = useCurrentWorkspace()
  const { availableWorkspaces } = useWorkspaceNavigation()

  // Use workspace from URL parameter if present, otherwise fall back to current workspace
  const urlWorkspaceSlug = searchParams.get('workspace')
  const workspaceSlug = urlWorkspaceSlug || workspace?.slug

  // Get the selected workspace details
  const selectedWorkspace = urlWorkspaceSlug
    ? availableWorkspaces.find(w => w.slug === urlWorkspaceSlug)
    : workspace

  // Auto-tag settings
  const { data: settingsData, isLoading: settingsLoading } = useAutoTagSettingsWithStats(workspaceSlug!)
  const createSettings = useCreateAutoTagSettings(workspaceSlug!)
  const updateSettings = useUpdateAutoTagSettings(workspaceSlug!)
  const deleteSettings = useDeleteAutoTagSettings(workspaceSlug!)

  // Ignored items
  const { data: ignoredItems, isLoading: ignoredLoading } = useIgnoredItems(workspaceSlug!)
  const addIgnoredItem = useAddIgnoredItem(workspaceSlug!)
  const removeIgnoredItem = useRemoveIgnoredItem(workspaceSlug!)

  // Bulk operations (admin only)
  const retagAllBookmarks = useRetagAllBookmarks(workspaceSlug!)
  const removeAllAutoTags = useRemoveAllAutoTags(workspaceSlug!)

  // Auto-tag rules stats
  const ruleStats = useAutoTagRuleStats(workspaceSlug!)

  const settings = settingsData?.settings
  const stats = settingsData?.stats
  const isDefault = settingsData?.isDefault ?? true
  const isAdmin = selectedWorkspace?.userRole === 'ADMIN'

  if (!workspaceSlug) {
    return <NoWorkspaceSelected />
  }

  const handleCreateSettings = async () => {
    try {
      await createSettings.mutateAsync({
        enabled: true,
        autoCreateDomainTags: true,
        autoCreateSubdomainTags: true,
        enableAutoHierarchy: true,
        enableCrossTagHierarchy: true,
        ignoredDomains: [],
        ignoredSubdomains: []
      })
    } catch (error) {
      console.error('Failed to create settings:', error)
    }
  }

  const handleUpdateSettings = async (updates: Partial<NonNullable<typeof settings>>) => {
    if (!settings) return

    try {
      await updateSettings.mutateAsync({
        enabled: updates.enabled ?? settings.enabled,
        autoCreateDomainTags: updates.autoCreateDomainTags ?? settings.autoCreateDomainTags,
        autoCreateSubdomainTags: updates.autoCreateSubdomainTags ?? settings.autoCreateSubdomainTags,
        enableAutoHierarchy: updates.enableAutoHierarchy ?? settings.enableAutoHierarchy,
        enableCrossTagHierarchy: updates.enableCrossTagHierarchy ?? settings.enableCrossTagHierarchy,
      })
    } catch (error) {
      console.error('Failed to update settings:', error)
    }
  }

  const handleResetToDefaults = async () => {
    try {
      await deleteSettings.mutateAsync()
      toast.success('Settings reset to defaults')
    } catch (error) {
      console.error('Failed to reset settings:', error)
    }
  }

  const handleAddDomain = async (domain: string) => {
    try {
      await addIgnoredItem.mutateAsync({ type: 'domain', value: domain })
    } catch (error) {
      console.error('Failed to add domain:', error)
    }
  }

  const handleAddSubdomain = async (subdomain: string) => {
    try {
      await addIgnoredItem.mutateAsync({ type: 'subdomain', value: subdomain })
    } catch (error) {
      console.error('Failed to add subdomain:', error)
    }
  }

  const handleRemoveDomain = async (domain: string) => {
    try {
      await removeIgnoredItem.mutateAsync({ type: 'domain', value: domain })
    } catch (error) {
      console.error('Failed to remove domain:', error)
    }
  }

  const handleRemoveSubdomain = async (subdomain: string) => {
    try {
      await removeIgnoredItem.mutateAsync({ type: 'subdomain', value: subdomain })
    } catch (error) {
      console.error('Failed to remove subdomain:', error)
    }
  }

  const handleRetagAll = async () => {
    try {
      await retagAllBookmarks.mutateAsync()
      toast.success('Successfully retagged all bookmarks')
    } catch (error) {
      console.error('Failed to retag all bookmarks:', error)
      toast.error('Failed to retag bookmarks')
    }
  }

  const handleRemoveAllAutoTags = async () => {
    if (!confirm('This will permanently remove ALL auto-created tags from this workspace. This action cannot be undone. Continue?')) {
      return
    }

    try {
      await removeAllAutoTags.mutateAsync()
    } catch (error) {
      console.error('Failed to remove all auto-tags:', error)
    }
  }

  const handleEnableAutoTagging = async () => {
    if (!settings) {
      await handleCreateSettings()
    } else if (!settings.enabled) {
      await handleUpdateSettings({ enabled: true })
    }
  }

  return (
    <div className="p-2">
      <div className="space-y-6">
        <PageHeader
          pageType="auto-tagging"
          title="Auto-Tagging"
          subtitle="Automatically organize bookmarks with intelligent tagging rules"
          actions={<WorkspaceSelector className="mt-1" />}
        />

      {/* Tab Navigation */}
      <AutoTaggingTabs
        isAdmin={isAdmin}
        isDefault={isDefault}
        statsCount={{
          totalAutoTags: stats?.totalAutoCreatedTags || 0,
          ignoredDomains: ignoredItems?.ignoredDomains?.length || 0,
          ignoredSubdomains: ignoredItems?.ignoredSubdomains?.length || 0,
          totalRules: ruleStats?.total || 0
        }}
      >
        {{
          overview: (
            <OverviewTab
              stats={stats ? {
                totalBookmarks: stats.totalBookmarks || 0,
                totalAutoTaggedBookmarks: stats.totalAutoTaggedBookmarks || 0,
                totalAutoCreatedTags: stats.totalAutoCreatedTags || 0,
                lastAutoTaggedAt: stats.lastAutoTaggedAt
                  ? stats.lastAutoTaggedAt instanceof Date
                    ? stats.lastAutoTaggedAt.toISOString()
                    : stats.lastAutoTaggedAt
                  : undefined
              } : undefined}
              settings={settings ?? undefined}
              isDefault={isDefault}
              isLoading={settingsLoading}
              onEnableAutoTagging={handleEnableAutoTagging}
            />
          ),
          configuration: (
            <ConfigurationTab
              settings={settings ?? undefined}
              isDefault={isDefault}
              isLoading={settingsLoading}
              onCreateSettings={handleCreateSettings}
              onUpdateSettings={handleUpdateSettings}
              onResetToDefaults={handleResetToDefaults}
              createPending={createSettings.isPending}
              updatePending={updateSettings.isPending}
              deletePending={deleteSettings.isPending}
            />
          ),
          filters: (
            <FiltersTab
              ignoredDomains={ignoredItems?.ignoredDomains}
              ignoredSubdomains={ignoredItems?.ignoredSubdomains}
              isLoading={ignoredLoading}
              onAddDomain={handleAddDomain}
              onRemoveDomain={handleRemoveDomain}
              onAddSubdomain={handleAddSubdomain}
              onRemoveSubdomain={handleRemoveSubdomain}
              addPending={addIgnoredItem.isPending}
              removePending={removeIgnoredItem.isPending}
            />
          ),
          rules: (
            <RulesTab
              workspaceSlug={workspaceSlug!}
            />
          ),
          admin: isAdmin ? (
            <AdminToolsTab
              isAdmin={isAdmin}
              onRetagAll={handleRetagAll}
              onRemoveAllAutoTags={handleRemoveAllAutoTags}
              retagPending={retagAllBookmarks.isPending}
              removePending={removeAllAutoTags.isPending}
              stats={{
                totalBookmarks: stats?.totalBookmarks,
                totalAutoTaggedBookmarks: stats?.totalAutoTaggedBookmarks,
                totalAutoCreatedTags: stats?.totalAutoCreatedTags,
                lastAutoTaggedAt: stats?.lastAutoTaggedAt
                  ? stats.lastAutoTaggedAt instanceof Date
                    ? stats.lastAutoTaggedAt.toISOString()
                    : stats.lastAutoTaggedAt
                  : undefined
              }}
            />
          ) : undefined
        }}
      </AutoTaggingTabs>
      </div>
    </div>
  )
}

export default function AutoTaggingPage() {
  return (
    <Suspense fallback={
      <div className="space-y-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Workflow className="h-8 w-8" />
              Auto-Tagging Settings
            </h1>
            <p className="text-muted-foreground mt-2">
              Configure automatic tag generation based on bookmark URLs and domains.
            </p>
          </div>
        </div>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading...</span>
            </div>
          </CardContent>
        </Card>
      </div>
    }>
      <AutoTaggingPageContent />
    </Suspense>
  )
}
