// @/app/(main)/_components/dialogs/workspaces/invite-workspace-dialog.tsx

"use client"

import React, { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  UserPlus,
  Mail,
  Eye,
  Edit,
  Settings,
  Loader2,
  Users,
  Send,
  X,
  Clock,
  MoreHorizontal
} from "lucide-react"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"

import { CreateInviteSchema } from '@/schemas/workspace'
import { useWorkspaceInvites } from '@/hooks/core/workspaces'
import type { WorkspaceListItem } from '@/types/workspace-forms'
import type { WorkspaceRole } from '@prisma/client'

// Use the schema's input type (before defaults) for the form
type InviteFormData = z.input<typeof CreateInviteSchema>

interface InviteWorkspaceDialogProps {
  workspace: WorkspaceListItem
  children?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

// Role display configuration
const roleConfig = {
  READ: {
    label: "Read",
    description: "Can view workspace and contents",
    icon: Eye,
    color: "bg-blue-500/10 text-blue-600 border-blue-200"
  },
  WRITE: {
    label: "Write",
    description: "Can view, add, and edit contents",
    icon: Edit,
    color: "bg-green-500/10 text-green-600 border-green-200"
  },
  ADMIN: {
    label: "Admin",
    description: "Full access including workspace management",
    icon: Settings,
    color: "bg-purple-500/10 text-purple-600 border-purple-200"
  }
} as const

export function InviteWorkspaceDialog({
  workspace,
  children,
  open,
  onOpenChange
}: InviteWorkspaceDialogProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [activeTab, setActiveTab] = useState("invite")

  // Use controlled state if provided, otherwise use internal state
  const isOpen = open !== undefined ? open : dialogOpen
  const setIsOpen = onOpenChange || setDialogOpen

  // Hooks for invite management
  const {
    workspaceInvites,
    isLoading: isLoadingInvites,
    sendInvite,
    cancelInvite,
    resendInvite,
    isSending,
    isCanceling,
    isResending
  } = useWorkspaceInvites(workspace.slug)

  // Form setup using schema's input type (allows undefined role before default is applied)
  const form = useForm<InviteFormData>({
    resolver: zodResolver(CreateInviteSchema),
    defaultValues: {
      email: "",
      role: "READ" as const // Explicit const assertion for type safety
    },
  })

  // Handle form submission
  const handleSubmit = async (data: InviteFormData) => {
    try {
      await sendInvite({
        workspaceSlug: workspace.slug,
        email: data.email,
        role: (data.role || "READ") as WorkspaceRole // Use "READ" as fallback if undefined
      })

      // Reset form and switch to pending tab
      form.reset()
      setActiveTab("pending")
    } catch (error) {
      if (error instanceof Error) {
        // Check if it's a 409 conflict error (user already invited)
        if (error.message.startsWith('409:')) {
          form.setError("email", {
            message: "This user has already been invited to this workspace."
          })
          return
        }

        // Check if it's a 400 validation error
        if (error.message.startsWith('400:')) {
          form.setError("email", {
            message: error.message.replace('400: ', '') || "Please enter a valid email address."
          })
          return
        }

        // Check if it's a 404 not found error
        if (error.message.startsWith('404:')) {
          form.setError("email", {
            message: "No account found with this email address."
          })
          return
        }

        // For any other errors, show a general form error
        form.setError("root", {
          message: error.message.replace(/^\d{3}: /, '') || "Failed to send invite. Please try again."
        })
      }

      console.error('Failed to send invite:', error)
    }
  }

  // Handle invite cancellation
  const handleCancelInvite = async (inviteId: string) => {
    try {
      await cancelInvite({ inviteId })
    } catch (error) {
      console.error('Failed to cancel invite:', error)
    }
  }

  // Handle invite resend
  const handleResendInvite = async (inviteId: string) => {
    try {
      await resendInvite({ inviteId })
    } catch (error) {
      console.error('Failed to resend invite:', error)
    }
  }

  // Format date for display
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  // Calculate days until expiration
  const getDaysUntilExpiration = (expiresAt: string) => {
    const now = new Date()
    const expiry = new Date(expiresAt)
    const diffTime = expiry.getTime() - now.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    return Math.max(0, diffDays)
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Invite to {workspace.name}
          </DialogTitle>
          <DialogDescription>
            Invite new members to collaborate in this workspace. They&apos;ll receive an invitation that expires in 7 days.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="invite" className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              Send Invite
            </TabsTrigger>
            <TabsTrigger value="pending" className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Pending ({workspaceInvites.length})
            </TabsTrigger>
          </TabsList>

          {/* Send Invite Tab */}
          <TabsContent value="invite" className="space-y-4">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                {/* Email Field */}
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Enter email address"
                          type="email"
                          disabled={isSending}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Enter the email address of the person you want to invite.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Role Field */}
                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Role</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        disabled={isSending}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a role" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {Object.entries(roleConfig).map(([role, config]) => {
                            const IconComponent = config.icon
                            return (
                              <SelectItem key={role} value={role}>
                                <div className="flex items-center gap-2">
                                  <IconComponent className="h-4 w-4" />
                                  <div className="flex flex-col">
                                    <span className="font-medium">{config.label}</span>
                                    <span className="text-xs text-muted-foreground">
                                      {config.description}
                                    </span>
                                  </div>
                                </div>
                              </SelectItem>
                            )
                          })}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        Choose the permission level for the invited member.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsOpen(false)}
                    disabled={isSending}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSending}
                  >
                    {isSending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    <Send className="mr-2 h-4 w-4" />
                    Send Invite
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </TabsContent>

          {/* Pending Invites Tab */}
          <TabsContent value="pending" className="space-y-4">
            <div className="flex-1 overflow-y-auto max-h-[400px]">
              {isLoadingInvites ? (
                <div className="space-y-3">
                  {/* Skeleton invite cards */}
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Mail className="h-4 w-4 text-muted-foreground" />
                          <Skeleton className="h-4 w-48" /> {/* Email */}
                          <Skeleton className="h-5 w-12" /> {/* Role badge */}
                        </div>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <Skeleton className="h-3 w-24" /> {/* Invited by */}
                          <span>•</span>
                          <Skeleton className="h-3 w-16" /> {/* Date */}
                          <span>•</span>
                          <Skeleton className="h-3 w-20" /> {/* Days left */}
                        </div>
                      </div>
                      <Skeleton className="h-8 w-8 rounded" /> {/* Menu button */}
                    </div>
                  ))}
                </div>
              ) : workspaceInvites.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium text-muted-foreground mb-2">No pending invites</h3>
                  <p className="text-sm text-muted-foreground">
                    Switch to the &quot;Send Invite&quot; tab to invite new members.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {workspaceInvites.map((invite) => {
                    const roleInfo = roleConfig[invite.role as keyof typeof roleConfig]
                    const IconComponent = roleInfo.icon
                    const daysLeft = getDaysUntilExpiration(invite.expiresAt)

                    return (
                      <div key={invite.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Mail className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium truncate">{invite.email}</span>
                            <Badge variant="outline" className={`text-xs ${roleInfo.color}`}>
                              <IconComponent className="h-3 w-3 mr-1" />
                              {roleInfo.label}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span>Invited by {invite.inviter.name || invite.inviter.email}</span>
                            <span>•</span>
                            <span>{formatDate(invite.createdAt)}</span>
                            <span>•</span>
                            <span className={daysLeft <= 1 ? "text-destructive font-medium" : ""}>
                              {daysLeft === 0 ? "Expires today" : `${daysLeft} days left`}
                            </span>
                          </div>
                        </div>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={isCanceling || isResending}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => handleResendInvite(invite.id)}
                              disabled={isResending}
                            >
                              <Send className="h-4 w-4 mr-2" />
                              Resend Invite
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleCancelInvite(invite.id)}
                              disabled={isCanceling}
                              className="text-destructive focus:text-destructive"
                            >
                              <X className="h-4 w-4 mr-2" />
                              Cancel Invite
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsOpen(false)}
              >
                Close
              </Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
