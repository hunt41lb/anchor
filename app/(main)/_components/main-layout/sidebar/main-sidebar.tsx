// @/app/(main)/_components/ui/main-sidebar.tsx

"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { Bookmark } from "lucide-react"

import { SidebarUser } from "./sidebar-components/sidebar-user"
import { SidebarNavigation } from "./sidebar-components/sidebar-navigation"
import { SidebarWorkspaces } from "./sidebar-components/sidebar-workspaces"

export function MainSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const router = useRouter()

  // Handle navigation to dashboard/home
  const handleDashboardNavigation = React.useCallback(() => {
    router.push("/dashboard")
  }, [router])

  return (
    <Sidebar
      variant="inset"
      animated={true}
      collapsible="icon"
      {...props}
    >
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" onClick={handleDashboardNavigation}>
              <div className="bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg">
                <Bookmark className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-bold">Anchor</span>
                <span className="truncate text-xs">Bookmarks</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {/* Main Navigation */}
        <SidebarNavigation />

        {/* Workspaces Section */}
        <SidebarWorkspaces />

      </SidebarContent>
      <SidebarFooter>
        <SidebarUser />
      </SidebarFooter>
    </Sidebar>
  )
}

MainSidebar.displayName = "MainSidebar"
