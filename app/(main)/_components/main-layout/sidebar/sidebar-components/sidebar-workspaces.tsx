// @/app/(main)/_components/main-layout/sidebar/sidebar-components/sidebar-workspaces.tsx

"use client"

import { useWorkspaces } from '@/hooks/core/workspaces'
import {
  SidebarGroup,
  SidebarGroupLabel,
} from "@/components/ui/sidebar"
import { WorkspaceActions } from './workspaces/workspace-actions'
import { WorkspaceList } from './workspaces/workspace-list'
import { RefreshCw } from 'lucide-react'

export function SidebarWorkspaces() {
  const {
    workspaces,
    isInitialLoading, // Only shows skeleton on very first load
    isBackgroundRefreshing, // Shows spinner when updating in background
    hasStaleData, // Shows indicator when data might be outdated
    error
  } = useWorkspaces()

  return (
    <SidebarGroup>
      <div className="flex items-center justify-between">
        <SidebarGroupLabel className="flex items-center gap-2">
          Workspaces

          {/* Show spinning indicator during background refresh */}
          {isBackgroundRefreshing && (
            <RefreshCw className="h-3 w-3 animate-spin text-muted-foreground" />
          )}

          {/* Show subtle indicator when data is stale */}
          {hasStaleData && !isBackgroundRefreshing && (
            <div
              className="h-2 w-2 rounded-full bg-warning opacity-60"
              title="Data may be outdated"
            />
          )}
        </SidebarGroupLabel>
        <WorkspaceActions />
      </div>

      <WorkspaceList
        workspaces={workspaces}
        isLoading={isInitialLoading} // Only shows skeleton on initial load
        error={error}
      />
    </SidebarGroup>
  )
}
