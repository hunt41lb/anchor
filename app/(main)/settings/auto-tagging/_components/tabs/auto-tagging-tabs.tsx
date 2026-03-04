// @/app/(main)/settings/auto-tagging/_components/tabs/auto-tagging-tabs.tsx

"use client"

import React from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Settings2,
  Filter,
  ShieldAlert,
  Activity,
  Zap
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface AutoTaggingTabsProps {
  defaultTab?: string
  isAdmin: boolean
  isDefault: boolean
  statsCount?: {
    totalAutoTags: number
    ignoredDomains: number
    ignoredSubdomains: number
    totalRules?: number
  }
  children: {
    overview: React.ReactNode
    configuration: React.ReactNode
    filters: React.ReactNode
    rules: React.ReactNode
    admin?: React.ReactNode
  }
}

export function AutoTaggingTabs({
  defaultTab = "overview",
  isAdmin,
  isDefault,
  statsCount,
  children
}: AutoTaggingTabsProps) {
  return (
    <Tabs defaultValue={defaultTab} className="space-y-6">
      <TabsList className="grid w-full max-w-2xl grid-cols-5 h-auto">
        <TabsTrigger
          value="overview"
          className="flex items-center gap-2"
        >
          <Activity className="h-4 w-4" />
          <span className="hidden sm:inline">Overview</span>
          <span className="sm:hidden">Stats</span>
        </TabsTrigger>

        <TabsTrigger
          value="configuration"
          className="flex items-center gap-2"
        >
          <Settings2 className="h-4 w-4" />
          <span className="hidden sm:inline">Configuration</span>
          <span className="sm:hidden">Config</span>
          {isDefault && (
            <Badge variant="secondary" className="ml-1 h-5 text-xs">
              Default
            </Badge>
          )}
        </TabsTrigger>

        <TabsTrigger
          value="filters"
          disabled={isDefault}
          className={cn(
            "flex items-center gap-2",
            isDefault && "opacity-50 cursor-not-allowed"
          )}
        >
          <Filter className="h-4 w-4" />
          <span className="hidden sm:inline">Filters</span>
          <span className="sm:hidden">Filter</span>
          {statsCount && (statsCount.ignoredDomains > 0 || statsCount.ignoredSubdomains > 0) && (
            <Badge variant="outline" className="ml-1 h-5 text-xs">
              {statsCount.ignoredDomains + statsCount.ignoredSubdomains}
            </Badge>
          )}
        </TabsTrigger>

        <TabsTrigger
          value="rules"
          className="flex items-center gap-2"
        >
          <Zap className="h-4 w-4" />
          <span className="hidden sm:inline">Rules</span>
          <span className="sm:hidden">Rules</span>
          {statsCount?.totalRules && statsCount.totalRules > 0 && (
            <Badge variant="outline" className="ml-1 h-5 text-xs">
              {statsCount.totalRules}
            </Badge>
          )}
        </TabsTrigger>

        {isAdmin && (
          <TabsTrigger
            value="admin"
            disabled={isDefault}
            className={cn(
              "flex items-center gap-2",
              isDefault && "opacity-50 cursor-not-allowed"
            )}
          >
            <ShieldAlert className="h-4 w-4" />
            <span className="hidden sm:inline">Admin Tools</span>
            <span className="sm:hidden">Admin</span>
          </TabsTrigger>
        )}
      </TabsList>

      <TabsContent value="overview" className="mt-6">
        {children.overview}
      </TabsContent>

      <TabsContent value="configuration" className="mt-6">
        {children.configuration}
      </TabsContent>

      <TabsContent value="filters" className="mt-6">
        {children.filters}
      </TabsContent>

      <TabsContent value="rules" className="mt-6">
        {children.rules}
      </TabsContent>

      {isAdmin && (
        <TabsContent value="admin" className="mt-6">
          {children.admin}
        </TabsContent>
      )}
    </Tabs>
  )
}
