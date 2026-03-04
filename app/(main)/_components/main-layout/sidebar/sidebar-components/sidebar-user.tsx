// @/app/(main)/_components/main-layout/sidebar/sidebar-components/sidebar-user.tsx

"use client"

import { useState } from "react"
import { signOut } from "next-auth/react"
import {
  Settings,
  LogOut,
  ChevronsUpDown,
  User,
  Mail,
  Check,
  X,
  Bell
} from "lucide-react"

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { SettingsDialog } from "@/app/(main)/_components/dialogs/settings/settings-dialog"
import { useUserDisplay } from "@/hooks/core/user/use-user"
import { useReceivedInvites, type ReceivedInvite } from "@/hooks/core/workspaces"

export function SidebarUser() {
  const { user, isAuthenticated, isLoading } = useUserDisplay()
  const { isMobile } = useSidebar()

  // State to control dialogs
  const [settingsOpen, setSettingsOpen] = useState(false)

  // Invite notifications
  const {
    receivedInvites,
    inviteCount,
    hasInvites,
    acceptInvite,
    declineInvite,
    isAccepting,
    isDeclining
  } = useReceivedInvites()

  // Simple loading state
  if (isLoading) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" className="animate-pulse">
            <div className="h-8 w-8 rounded-lg bg-muted" />
            <div className="grid flex-1 text-left text-sm leading-tight">
              <div className="h-4 bg-muted rounded w-24 mb-1" />
              <div className="h-3 bg-muted rounded w-32" />
            </div>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    )
  }

  // Simple not authenticated state
  if (!isAuthenticated || !user) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" disabled>
            <Avatar className="h-8 w-8 rounded-lg">
              <AvatarFallback className="rounded-lg">
                <User className="h-4 w-4" />
              </AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium text-muted-foreground">Not signed in</span>
              <span className="truncate text-xs text-muted-foreground">Please sign in</span>
            </div>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    )
  }

  // Get user initials for avatar fallback
  const getUserInitials = () => {
    if (!user.name) return "U"
    const names = user.name.split(" ")
    if (names.length === 1) return names[0].charAt(0).toUpperCase()
    return `${names[0].charAt(0)}${names[names.length - 1].charAt(0)}`.toUpperCase()
  }

  // Handle settings click
  const handleSettingsClick = () => {
    setSettingsOpen(true)
  }

  // Handle sign out
  const handleSignOut = async () => {
    try {
      await signOut({
        callbackUrl: "/login",
        redirect: true
      })
    } catch (error) {
      console.error("Sign out error:", error)
    }
  }

  // Handle invite actions
  const handleAcceptInvite = async (inviteId: string) => {
    try {
      await acceptInvite({ inviteId })
    } catch (error) {
      console.error('Failed to accept invite:', error)
    }
  }

  const handleDeclineInvite = async (inviteId: string) => {
    try {
      await declineInvite({ inviteId })
    } catch (error) {
      console.error('Failed to decline invite:', error)
    }
  }

  // Format workspace invite for display
  const formatInviteDescription = (invite: ReceivedInvite) => {
    const roleLabels = { READ: 'Read', WRITE: 'Write', ADMIN: 'Admin' }
    return `${roleLabels[invite.role] || invite.role} access to ${invite.workspace.name}`
  }

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size="lg"
                className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground relative"
              >
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarImage src={user.image || ""} alt={user.name || ""} />
                  <AvatarFallback className="rounded-lg">
                    {getUserInitials()}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">{user.name}</span>
                  <span className="truncate text-xs">{user.email}</span>
                </div>

                {/* Notification Badge */}
                {hasInvites && (
                  <div className="absolute right-7 bg-destructive text-destructive-foreground rounded-full min-w-[20px] h-5 flex items-center justify-center text-xs font-medium z-10">
                    {inviteCount}
                  </div>
                )}

                <ChevronsUpDown className="ml-auto size-4" />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
              side={isMobile ? "bottom" : "right"}
              align="end"
              sideOffset={4}
            >
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                  <Avatar className="h-8 w-8 rounded-lg">
                    <AvatarImage src={user.image || ""} alt={user.name || ""} />
                    <AvatarFallback className="rounded-lg">
                      {getUserInitials()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{user.name}</span>
                    <span className="truncate text-xs">{user.email}</span>
                  </div>
                </div>
              </DropdownMenuLabel>

              {/* Workspace Invitations Section */}
              {hasInvites && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <Bell className="h-3 w-3" />
                    Workspace Invitations ({inviteCount})
                  </DropdownMenuLabel>
                  <div className="px-1 max-h-48 overflow-y-auto">
                    <ScrollArea className="w-full">
                      {receivedInvites.map((invite) => (
                        <div key={invite.id} className="p-2 rounded-md hover:bg-accent/50 border border-border/50 mb-1">
                          <div className="flex items-start gap-2">
                            <Mail className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium truncate">
                                {invite.workspace.name}
                              </div>
                              <div className="text-xs text-muted-foreground truncate">
                                {formatInviteDescription(invite)}
                              </div>
                              <div className="flex items-center gap-1 mt-2">
                                <Button
                                  size="sm"
                                  variant="default"
                                  className="h-6 px-2 text-xs"
                                  onClick={() => handleAcceptInvite(invite.id)}
                                  disabled={isAccepting || isDeclining}
                                >
                                  <Check className="h-3 w-3 mr-1" />
                                  Accept
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-6 px-2 text-xs"
                                  onClick={() => handleDeclineInvite(invite.id)}
                                  disabled={isAccepting || isDeclining}
                                >
                                  <X className="h-3 w-3 mr-1" />
                                  Decline
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </ScrollArea>
                  </div>
                </>
              )}

              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={handleSettingsClick} className="cursor-pointer">
                  <Settings className="mr-2 h-4 w-4" />
                  Settings
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer">
                <LogOut className="mr-2 h-4 w-4" />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>

      {/* Settings Dialog - Controlled mode without trigger */}
      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
      >
        {/* Empty children - no trigger needed since we control it manually */}
        <span style={{ display: 'none' }} />
      </SettingsDialog>
    </>
  )
}
