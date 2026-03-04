// @/app/(main)/_components/main-layout/sidebar/sidebar-components/workspaces/workspace-list.tsx

"use client"

import { SidebarMenu } from "@/components/ui/sidebar"
import { WorkspaceItem } from './workspace-item'
import { WorkspaceSkeleton } from './workspace-skeleton'
import type { WorkspaceListItem } from '@/types/workspace-forms'

interface WorkspaceListProps {
  workspaces: WorkspaceListItem[]
  isLoading: boolean
  error: Error | null
}

export function WorkspaceList({ workspaces, isLoading, error }: WorkspaceListProps) {
  // Loading state
  if (isLoading) {
    return <WorkspaceSkeleton />
  }

  // Error state with built-in shake animation
  if (error) {
    return (
      <SidebarMenu errorState="Failed to load workspaces" />
    )
  }

  // Empty state with built-in fade-in animation
  if (!workspaces || workspaces.length === 0) {
    return (
      <SidebarMenu emptyState={null} />
    )
  }

  // Populated state - all animations handled by base SidebarMenu and SidebarMenuItem
  return (
    <SidebarMenu>
      {workspaces.map((workspace) => (
        <WorkspaceItem key={workspace.id} workspace={workspace} />
      ))}
    </SidebarMenu>
  )
}
