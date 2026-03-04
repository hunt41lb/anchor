// @/app/(main)/_components/main-layout/header/header-components/header-breadcrumb.tsx

"use client"

import { usePathname, useRouter } from "next/navigation"
import { ChevronDownIcon, House, Settings, Workflow, Tag } from "lucide-react"
import Link from "next/link"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { useWorkspace } from "@/hooks/core/workspaces"
import { useTagByPath } from "@/hooks/core/tags"
import { Skeleton } from "@/components/ui/skeleton"
import { IconDisplay } from "@/components/ui/icon-picker"

// TypeScript interface for breadcrumb routes
interface BreadcrumbRoute {
  title: string
  icon: React.ComponentType<{ className?: string }>
  parent?: "settings" | string
}

// Static breadcrumb data structure
const staticRoutes: Record<string, BreadcrumbRoute> = {
  "/dashboard": {
    title: "Dashboard",
    icon: House,
  },
  "/settings": {
    title: "Settings",
    icon: Settings,
  },
  "/settings/auto-tagging": {
    title: "Auto Tagging",
    icon: Workflow,
    parent: "settings"
  },
  "/settings/team": {
    title: "Team Management",
    icon: Settings,
    parent: "settings"
  },
  "/settings/reports": {
    title: "Reports",
    icon: Settings,
    parent: "settings"
  },
  "/settings/docs": {
    title: "Documentation",
    icon: Settings,
    parent: "settings"
  },
}

const settingsPages = [
  {
    title: "Auto Tagging",
    url: "/settings/auto-tagging",
    icon: Workflow,
  },
  {
    title: "Team Management",
    url: "/settings/team",
    icon: Settings,
  },
  {
    title: "Reports",
    url: "/settings/reports",
    icon: Settings,
  },
  {
    title: "Documentation",
    url: "/settings/docs",
    icon: Settings,
  },
]

export function HeaderBreadcrumb() {
  const pathname = usePathname()
  const router = useRouter()

  // Parse pathname to determine context
  const pathSegments = pathname.split('/').filter(Boolean)
  const isWorkspacePage = pathSegments[0] === 'workspaces'
  const workspaceSlug = isWorkspacePage ? pathSegments[1] : null
  const isTagPage = isWorkspacePage && pathSegments[2] === 'tags'
  const tagPath = isTagPage ? pathSegments.slice(3) : []

  // Get workspace data if on workspace page
  const { workspace, isLoading: workspaceLoading } = useWorkspace(workspaceSlug)

  // Get tag data if on tag page
  const { data: tagData, isLoading: tagLoading } = useTagByPath(
    workspaceSlug || '',
    tagPath,
    { enabled: isTagPage && !!workspaceSlug && tagPath.length > 0 }
  )

  // Handle navigation
  const handleNavigation = (url: string) => {
    router.push(url)
  }

  // Build breadcrumb items
  const breadcrumbItems = []

  // Always start with Dashboard (except when on Dashboard itself)
  if (pathname !== '/dashboard') {
    breadcrumbItems.push(
      <BreadcrumbItem key="dashboard">
        <BreadcrumbLink asChild>
          <Link href="/dashboard" className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
            <House className="h-4 w-4" />
            Dashboard
          </Link>
        </BreadcrumbLink>
      </BreadcrumbItem>
    )
  }

  // Handle static routes (Settings pages)
  const staticRoute = staticRoutes[pathname]
  if (staticRoute) {
    if (pathname === '/dashboard') {
      // Dashboard page - just show Dashboard
      breadcrumbItems.push(
        <BreadcrumbItem key="current">
          <BreadcrumbPage className="flex items-center gap-1.5">
            <House className="h-4 w-4" />
            Dashboard
          </BreadcrumbPage>
        </BreadcrumbItem>
      )
    } else if (staticRoute.parent === "settings") {
      // Settings sub-pages
      if (breadcrumbItems.length > 0) {
        breadcrumbItems.push(<BreadcrumbSeparator key="sep-settings" />)
      }

      // Settings dropdown
      breadcrumbItems.push(
        <BreadcrumbItem key="settings">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-auto p-0 font-normal text-muted-foreground hover:text-foreground"
              >
                <div className="flex items-center gap-1.5">
                  <Settings className="h-4 w-4" />
                  Settings
                  <ChevronDownIcon className="h-3 w-3" />
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {settingsPages.map((page) => (
                <DropdownMenuItem
                  key={page.url}
                  onClick={() => handleNavigation(page.url)}
                  className="cursor-pointer"
                >
                  <page.icon className="h-4 w-4 mr-2" />
                  {page.title}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </BreadcrumbItem>
      )

      // Separator and current page
      breadcrumbItems.push(<BreadcrumbSeparator key="sep-current" />)
      breadcrumbItems.push(
        <BreadcrumbItem key="current">
          <BreadcrumbPage className="flex items-center gap-1.5">
            <staticRoute.icon className="h-4 w-4" />
            {staticRoute.title}
          </BreadcrumbPage>
        </BreadcrumbItem>
      )
    } else if (pathname === '/settings') {
      // Settings main page
      if (breadcrumbItems.length > 0) {
        breadcrumbItems.push(<BreadcrumbSeparator key="sep-settings" />)
      }
      breadcrumbItems.push(
        <BreadcrumbItem key="current">
          <BreadcrumbPage className="flex items-center gap-1.5">
            <Settings className="h-4 w-4" />
            Settings
          </BreadcrumbPage>
        </BreadcrumbItem>
      )
    }
  }
  // Handle workspace pages
  else if (isWorkspacePage && workspaceSlug) {
    // Add separator after Dashboard
    if (breadcrumbItems.length > 0) {
      breadcrumbItems.push(<BreadcrumbSeparator key="sep-workspace" />)
    }

    // Add workspace
    if (workspaceLoading) {
      breadcrumbItems.push(
        <BreadcrumbItem key="workspace">
          <Skeleton className="h-4 w-20" />
        </BreadcrumbItem>
      )
    } else if (workspace) {
      if (isTagPage && tagPath.length > 0) {
        // If on tag page, make workspace clickable
        breadcrumbItems.push(
          <BreadcrumbItem key="workspace">
            <BreadcrumbLink asChild>
              <Link
                href={`/workspaces/${workspaceSlug}`}
                className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
              >
                <IconDisplay
                  name={workspace.icon}
                  size={16}
                  fallback={<div className="h-4 w-4 rounded border" />}
                />
                {workspace.name}
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
        )
      } else {
        // If on workspace page itself, show as current page
        breadcrumbItems.push(
          <BreadcrumbItem key="workspace">
            <BreadcrumbPage className="flex items-center gap-1.5">
              <IconDisplay
                name={workspace.icon}
                size={16}
                fallback={<div className="h-4 w-4 rounded border" />}
              />
              {workspace.name}
            </BreadcrumbPage>
          </BreadcrumbItem>
        )
      }
    }

    // Handle tag pages
    if (isTagPage && tagPath.length > 0) {
      if (tagLoading) {
        breadcrumbItems.push(<BreadcrumbSeparator key="sep-tag" />)
        breadcrumbItems.push(
          <BreadcrumbItem key="tag">
            <Skeleton className="h-4 w-20" />
          </BreadcrumbItem>
        )
      } else if (tagData?.breadcrumbs) {
        // Add all tags in the hierarchy
        tagData.breadcrumbs.forEach((tag, index) => {
          const isLast = index === tagData.breadcrumbs.length - 1
          const tagPathSegments = tagData.breadcrumbs.slice(0, index + 1).map(t => t.slug)

          breadcrumbItems.push(<BreadcrumbSeparator key={`sep-tag-${tag.id}`} />)

          if (isLast) {
            // Current tag page
            breadcrumbItems.push(
              <BreadcrumbItem key={`tag-${tag.id}`}>
                <BreadcrumbPage className="flex items-center gap-1.5">
                  <Tag className="h-4 w-4" />
                  {tag.name}
                </BreadcrumbPage>
              </BreadcrumbItem>
            )
          } else {
            // Parent tags - clickable
            breadcrumbItems.push(
              <BreadcrumbItem key={`tag-${tag.id}`}>
                <BreadcrumbLink asChild>
                  <Link
                    href={`/workspaces/${workspaceSlug}/tags/${tagPathSegments.join('/')}`}
                    className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
                  >
                    <Tag className="h-4 w-4" />
                    {tag.name}
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
            )
          }
        })
      }
    }
  }

  // If no breadcrumb items were added (unknown route), return null
  if (breadcrumbItems.length === 0) {
    return null
  }

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {breadcrumbItems}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
