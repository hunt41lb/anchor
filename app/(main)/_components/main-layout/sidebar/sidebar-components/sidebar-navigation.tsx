// @/app/(main)/_components/main-layout/sidebar/sidebar-components/sidebar-navigation.tsx

"use client"

import { useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { ChevronRight, House, Settings, Workflow, Bookmark, type LucideIcon } from "lucide-react"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"

// TypeScript interfaces for navigation structure
interface NavigationSubItem {
  title: string
  url: string
  icon: LucideIcon
}

interface NavigationItem {
  title: string
  url: string
  icon: LucideIcon
  isActive?: boolean
  items?: NavigationSubItem[]
}

// Enhanced navigation data structure with more items to see the stagger effect
const navigationItems: NavigationItem[] = [
  {
    title: "Dashboard",
    url: "/dashboard",
    icon: House,
  },
  {
    title: "Settings",
    url: "/settings",
    icon: Settings,
    items: [
      {
        title: "Auto Tagging",
        url: "/settings/auto-tagging",
        icon: Workflow,
      },
      {
        title: "Bookmarks",
        url: "/settings/bookmarks",
        icon: Bookmark,
      },
    ],
  },
]

export function SidebarNavigation() {
  const pathname = usePathname()
  const router = useRouter()
  const [collapsibleStates, setCollapsibleStates] = useState<Record<string, boolean>>({})

  // Helper function to check if item is active
  const isItemActive = (url: string) => {
    return pathname === url || pathname.startsWith(url + "/")
  }

  // Helper function to check if any sub-item is active
  const hasActiveSubItem = (items?: NavigationSubItem[]) => {
    return items?.some(item => isItemActive(item.url)) || false
  }

  // Handle navigation - preserve workspace context for settings pages
  const handleNavigation = (url: string) => {
    // Check if navigating to a settings page that supports workspace context
    const isSettingsPage = url.startsWith('/settings/auto-tagging') || url.startsWith('/settings/bookmarks')

    if (isSettingsPage) {
      // Check if we're currently in a workspace
      const workspaceMatch = pathname.match(/^\/workspaces\/([^\/]+)/)
      if (workspaceMatch) {
        // Preserve the workspace context by adding it as a query parameter
        const workspaceSlug = workspaceMatch[1]
        router.push(`${url}?workspace=${workspaceSlug}`)
        return
      }
    }

    // Default navigation for other pages
    router.push(url)
  }

  // Track collapsible state for animation
  const handleCollapsibleChange = (itemTitle: string, isOpen: boolean) => {
    setCollapsibleStates(prev => ({
      ...prev,
      [itemTitle]: isOpen
    }))
  }

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Navigation</SidebarGroupLabel>
      <SidebarMenu>
        {navigationItems.map((item) => {
          const itemIsActive = isItemActive(item.url)
          const hasActiveChild = hasActiveSubItem(item.items)
          const shouldBeOpen = itemIsActive || hasActiveChild
          const isCollapsibleOpen = collapsibleStates[item.title] ?? shouldBeOpen

          return (
            <Collapsible
              key={item.title}
              asChild
              defaultOpen={shouldBeOpen}
              onOpenChange={(open) => handleCollapsibleChange(item.title, open)}
            >
              <SidebarMenuItem>
                {/* Main Navigation Button with built-in animations + icon hover effects */}
                <SidebarMenuButton
                  tooltip={item.title}
                  isActive={itemIsActive}
                  onClick={() => handleNavigation(item.url)}
                  className="cursor-pointer relative"
                  iconHoverEffect={item.icon === House ? "wiggle" : "scale"}
                >
                  <item.icon className="size-4" />
                  <span>{item.title}</span>
                </SidebarMenuButton>

                {/* Collapsible Navigation with built-in chevron rotation */}
                {item.items?.length ? (
                  <>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuAction isOpen={isCollapsibleOpen}>
                        <ChevronRight className="size-4"/>
                        <span className="sr-only">Toggle {item.title}</span>
                      </SidebarMenuAction>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                      {/* FIXED: Don't pass isOpen to SidebarMenuSub when inside CollapsibleContent */}
                      {/* CollapsibleContent handles the show/hide, SidebarMenuSub just animates on mount */}
                      <SidebarMenuSub phaseInEffect={true}>
                        {item.items.map((subItem) => (
                          <SidebarMenuSubItem key={subItem.title} phaseInEffect={true}>
                            <SidebarMenuSubButton
                              isActive={isItemActive(subItem.url)}
                              onClick={() => handleNavigation(subItem.url)}
                              className="cursor-pointer"
                            >
                              <subItem.icon className="size-4" />
                              <span>{subItem.title}</span>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </>
                ) : null}
              </SidebarMenuItem>
            </Collapsible>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}
