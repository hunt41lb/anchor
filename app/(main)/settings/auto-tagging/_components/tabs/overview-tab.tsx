// @/app/(main)/settings/auto-tagging/_components/tabs/overview-tab.tsx

"use client"

import React from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import Image from 'next/image'
import {
  Tag,
  Clock,
  TrendingUp,
  Sparkles,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Bookmark,
  Hash,
  Settings2
} from 'lucide-react'
import { cn } from '@/lib/utils'
import robotWorkspaceImg from '@/public/robot-workspace.png'

// Helper function to format time in a concise way
function formatTimeAgo(date: string | Date): string {
  try {
    const dateObj = typeof date === 'string' ? new Date(date) : date
    const now = new Date()
    const diffInMs = now.getTime() - dateObj.getTime()
    const diffInSeconds = Math.floor(diffInMs / 1000)
    const diffInMinutes = Math.floor(diffInSeconds / 60)
    const diffInHours = Math.floor(diffInMinutes / 60)
    const diffInDays = Math.floor(diffInHours / 24)
    const diffInWeeks = Math.floor(diffInDays / 7)
    const diffInMonths = Math.floor(diffInDays / 30)

    if (diffInSeconds < 60) {
      return 'Just now'
    } else if (diffInMinutes < 60) {
      return `${diffInMinutes}m ago`
    } else if (diffInHours < 24) {
      return `${diffInHours}h ago`
    } else if (diffInDays < 7) {
      return `${diffInDays}d ago`
    } else if (diffInWeeks < 4) {
      return `${diffInWeeks}w ago`
    } else if (diffInMonths < 12) {
      return `${diffInMonths}mo ago`
    } else {
      const diffInYears = Math.floor(diffInDays / 365)
      return `${diffInYears}y ago`
    }
  } catch {
    return 'Never'
  }
}

interface OverviewTabProps {
  stats?: {
    totalBookmarks: number
    totalAutoTaggedBookmarks: number
    totalAutoCreatedTags: number
    lastAutoTaggedAt?: string
  }
  settings?: {
    enabled: boolean
    autoCreateDomainTags: boolean
    autoCreateSubdomainTags: boolean
    enableAutoHierarchy: boolean
    enableCrossTagHierarchy: boolean
  }
  isDefault: boolean
  isLoading: boolean
  onEnableAutoTagging?: () => void
  onGoToConfiguration?: () => void
}

export function OverviewTab({
  stats,
  settings,
  isLoading,
  onEnableAutoTagging,
  onGoToConfiguration
}: OverviewTabProps) {
  const coveragePercentage = stats && stats.totalBookmarks > 0
    ? Math.round((stats.totalAutoTaggedBookmarks / stats.totalBookmarks) * 100)
    : 0

  if (isLoading) {
    return <OverviewTabSkeleton />
  }

  const isEnabled = settings?.enabled || false

  return (
    <div className="space-y-6">
      {/* Status Card */}
      <Card className={cn(
        "border-2 transition-colors",
        isEnabled ? "border-success/30 bg-success/5" : "border-muted"
      )}>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                {isEnabled ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-success" />
                    Auto-Tagging Active
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5 text-muted-foreground" />
                    Auto-Tagging Inactive
                  </>
                )}
              </CardTitle>
              <CardDescription>
                {isEnabled
                  ? "New bookmarks will be automatically tagged based on your rules"
                  : "Enable auto-tagging to automatically organize your bookmarks"}
              </CardDescription>
            </div>
            <Badge variant={isEnabled ? "default" : "secondary"} className="text-xs">
              {isEnabled ? "Enabled" : "Disabled"}
            </Badge>
          </div>
        </CardHeader>
        {!isEnabled && (
          <CardContent>
            <Button onClick={onEnableAutoTagging} className="w-full sm:w-auto">
              <Sparkles className="mr-2 h-4 w-4" />
              Enable Auto-Tagging
            </Button>
          </CardContent>
        )}
      </Card>

      {/* Statistics Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Total Bookmarks"
          value={stats?.totalBookmarks || 0}
          icon={<Bookmark className="h-4 w-4" />}
          description="In this workspace"
        />
        <StatsCard
          title="Auto-Tagged"
          value={stats?.totalAutoTaggedBookmarks || 0}
          icon={<Tag className="h-4 w-4" />}
          description={`${coveragePercentage}% coverage`}
          trend={coveragePercentage > 0 ? "up" : undefined}
        />
        <StatsCard
          title="Auto-Created Tags"
          value={stats?.totalAutoCreatedTags || 0}
          icon={<Hash className="h-4 w-4" />}
          description="Generated automatically"
        />
        <StatsCard
          title="Last Tagged"
          value={stats?.lastAutoTaggedAt ? formatTimeAgo(stats.lastAutoTaggedAt) : "Never"}
          icon={<Clock className="h-4 w-4" />}
          description="Most recent activity"
          valueClassName="text-lg"
        />
      </div>

      {/* Quick Settings Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings2 className="h-5 w-5" />
            Current Configuration
          </CardTitle>
          <CardDescription>
            Your active auto-tagging rules
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <SettingRow
              label="Domain Tags"
              enabled={settings?.autoCreateDomainTags}
              description="Create tags from website domains (e.g., github.com â†’ #github)"
            />
            <SettingRow
              label="Subdomain Tags"
              enabled={settings?.autoCreateSubdomainTags}
              description="Create tags from subdomains (e.g., docs.github.com â†’ #docs)"
            />
            <SettingRow
              label="Auto Hierarchy"
              enabled={settings?.enableAutoHierarchy}
              description="Automatically organize tags in parent-child relationships"
            />
            <SettingRow
              label="Cross-Tag Hierarchy"
              enabled={settings?.enableCrossTagHierarchy}
              description="Create relationships between different tag types"
            />
          </div>
          {onGoToConfiguration && (
            <Button
              variant="outline"
              onClick={onGoToConfiguration}
              className="mt-4 w-full sm:w-auto"
            >
              View Full Configuration
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Empty State */}
      {stats && stats.totalBookmarks === 0 && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Image
              src={robotWorkspaceImg}
              alt="No bookmarks"
              width={150}
              height={150}
              className="mb-4 opacity-50"
            />
            <h3 className="text-lg font-semibold mb-2">No Bookmarks Yet</h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              Start adding bookmarks to see auto-tagging in action. Your tags will be created automatically based on your configuration.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function StatsCard({
  title,
  value,
  icon,
  description,
  trend,
  valueClassName
}: {
  title: string
  value: string | number
  icon: React.ReactNode
  description: string
  trend?: "up" | "down"
  valueClassName?: string
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className={cn("text-2xl font-bold", valueClassName)}>
          {value}
          {trend === "up" && (
            <TrendingUp className="inline-block ml-2 h-4 w-4 text-success" />
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {description}
        </p>
      </CardContent>
    </Card>
  )
}

function SettingRow({
  label,
  enabled,
  description
}: {
  label: string
  enabled?: boolean
  description: string
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5">
        {enabled ? (
          <CheckCircle2 className="h-4 w-4 text-success" />
        ) : (
          <XCircle className="h-4 w-4 text-muted-foreground" />
        )}
      </div>
      <div className="flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{label}</span>
          <Badge variant={enabled ? "default" : "secondary"} className="text-xs">
            {enabled ? "Enabled" : "Disabled"}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
    </div>
  )
}

function OverviewTabSkeleton() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64 mt-2" />
        </CardHeader>
      </Card>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-32 mt-2" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
