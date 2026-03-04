// @/app/(main)/_components/main-layout/sidebar/sidebar-components/workspaces/workspace-item.tsx

"use client"

import { useState, useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { ChevronRight } from "lucide-react"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMotionWrapper,
} from "@/components/ui/sidebar"
import { IconDisplay } from "@/components/ui/icon-picker"
import { WorkspaceDropdownMenu } from "./workspace-dropdown-menu"
import { DraggableTagList } from "../tags/draggable-tag-list"
import {
  useWorkspaceNavigation,
  useWorkspaceManagement
} from '@/components/providers/workspace-provider'
import type { WorkspaceListItem } from '@/types/workspace-forms'
import { logger } from '@/utils/logging/logger'

interface WorkspaceItemProps {
  workspace: WorkspaceListItem
}

export function WorkspaceItem({ workspace }: WorkspaceItemProps) {
  const [isHovered, setIsHovered] = useState(false)
  const [userCollapsed, setUserCollapsed] = useState(false) // Track if current workspace was manually collapsed
  const [otherWorkspaceOpen, setOtherWorkspaceOpen] = useState(false) // Track expand state for non-current workspaces
  const pathname = usePathname()
  const router = useRouter()

  // Use WorkspaceProvider for navigation and workspace management
  const { switchWorkspace } = useWorkspaceNavigation()
  const { refreshWorkspaces } = useWorkspaceManagement()

  // Check if we're currently in this workspace (root or any sub-page)
  const isInWorkspace = pathname.startsWith(`/workspaces/${workspace.slug}`)

  // Active detection - workspace is active only when user is on the workspace root page
  // Not active when on sub-pages like tags
  const isActive = pathname === `/workspaces/${workspace.slug}`

  // Determine if collapsible should be open
  const isCollapsibleOpen = isInWorkspace
    ? !userCollapsed  // Current workspace: expanded unless user manually collapsed
    : otherWorkspaceOpen  // Other workspaces: use their own state

  // Reset collapse state when switching to a different workspace
  useEffect(() => {
    if (!isInWorkspace && userCollapsed) {
      setUserCollapsed(false)
    }
  }, [isInWorkspace, userCollapsed])

  // Handle manual collapse/expand by user
  const handleCollapsibleToggle = (open: boolean) => {
    if (isInWorkspace) {
      // For the current workspace, track user's manual collapse preference
      setUserCollapsed(!open)
    } else {
      // For other workspaces, use separate state
      setOtherWorkspaceOpen(open)
    }
  }

  // Handle workspace navigation - always go to workspace root
  const handleWorkspaceClick = async () => {
    try {
      // Always navigate to the workspace page when clicking in sidebar
      const targetPath = `/workspaces/${workspace.slug}`

      if (pathname === targetPath) {
        // Already on this exact page, no need to navigate
        return
      }

      // Check if we're navigating from a non-workspace page (like settings)
      const isFromNonWorkspacePage = !pathname.startsWith('/workspaces/')

      if (isFromNonWorkspacePage) {
        // From non-workspace pages (like settings), just navigate directly
        // Don't use switchWorkspace as it might have the same slug cached
        router.push(targetPath)
      } else if (!pathname.startsWith(`/workspaces/${workspace.slug}`)) {
        // From a different workspace - use provider to switch
        await switchWorkspace(workspace.slug)
      } else {
        // Same workspace but on a sub-page - just navigate to root
        router.push(targetPath)
      }

      logger.info('Workspace navigation via sidebar', {
        workspaceSlug: workspace.slug,
        workspaceName: workspace.name,
        from: pathname,
        to: targetPath,
        navigationMethod: isFromNonWorkspacePage ? 'direct' : 'switchWorkspace'
      })
    } catch (error) {
      logger.error('Failed to navigate to workspace via sidebar', {
        workspaceSlug: workspace.slug,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  }

  const handleWorkspaceUpdated = () => {
    refreshWorkspaces()
    logger.info('Workspace updated, refreshing list', {
      workspaceSlug: workspace.slug
    })
  }

  // ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ SIMPLIFIED: Just log deletion
  const handleWorkspaceDeleted = () => {
    logger.info('Workspace deleted via sidebar', {
      workspaceSlug: workspace.slug
    })
  }

  // Check if user can edit (admin role or is creator)
  const canEdit = workspace.userRole === 'ADMIN' || workspace.isCreator

  const handleMouseEnter = () => {
    setIsHovered(true)
  }

  const handleMouseLeave = () => {
    setIsHovered(false)
  }

  return (
    <Collapsible
      key={workspace.id}
      asChild
      open={isCollapsibleOpen}
      onOpenChange={handleCollapsibleToggle}
    >
      <SidebarMenuItem
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {/* Menu Button with built-in animations + icon hover effects */}
        <SidebarMenuButton
          tooltip={workspace.name}
          isActive={isActive}
          onClick={handleWorkspaceClick}
          className="cursor-pointer relative"
          iconHoverEffect="scale"
        >
          <IconDisplay
            name={workspace.icon}
            fallback={
              <div className="h-4 w-4 rounded border" />
            }
          />
          <span className="truncate">{workspace.name}</span>
        </SidebarMenuButton>

        {/* Secondary Action: Workspace Options Dropdown with built-in hover animation */}
        {canEdit && (
          <SidebarMotionWrapper
            hoverEffect="opacity"
            isHovered={isHovered}
          >
            <WorkspaceDropdownMenu
              workspace={workspace}
              onWorkspaceUpdated={handleWorkspaceUpdated}
              onWorkspaceDeleted={handleWorkspaceDeleted}
            />
          </SidebarMotionWrapper>
        )}

        {/* Chevron with built-in rotation animation */}
        <CollapsibleTrigger asChild>
          <SidebarMenuAction isOpen={isCollapsibleOpen}>
            <ChevronRight className="size-4" />
            <span className="sr-only">Toggle {workspace.name} tags</span>
          </SidebarMenuAction>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <SidebarMenuSub isOpen={isCollapsibleOpen} phaseInEffect={true}>
            <DraggableTagList workspaceSlug={workspace.slug} canEdit={canEdit} />
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}
