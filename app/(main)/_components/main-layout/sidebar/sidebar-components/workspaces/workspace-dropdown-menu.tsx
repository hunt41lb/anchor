// @/app/(main)/_components/main-layout/sidebar/sidebar-components/workspaces/workspace-dropdown-menu.tsx

"use client"

import React, { useState } from "react"
import { Edit, Trash2, MoreHorizontal, UserPlus, Users } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SidebarMenuActionSecondary } from "@/components/ui/sidebar"
import { motion } from "framer-motion"
import { EditWorkspaceDialog } from "@/app/(main)/_components/dialogs/workspaces/edit-workspace-dialog"
import { DeleteWorkspaceDialog } from "@/app/(main)/_components/dialogs/workspaces/delete-workspace-dialog"
import { InviteWorkspaceDialog } from "@/app/(main)/_components/dialogs/workspaces/invite-workspace-dialog"
import { ViewWorkspaceMembersDialog } from "@/app/(main)/_components/dialogs/workspaces/view-workspace-members-dialog"
import type { WorkspaceListItem } from '@/types/workspace-forms'
import { canPerformAction } from '@/schemas/workspace'
import { WorkspaceRole } from '@prisma/client'

interface WorkspaceDropdownMenuProps {
  workspace: WorkspaceListItem
  onWorkspaceUpdated?: () => void
  onWorkspaceDeleted?: () => void
}

export function WorkspaceDropdownMenu({
  workspace,
  onWorkspaceUpdated,
  onWorkspaceDeleted,
}: WorkspaceDropdownMenuProps) {
  // Dialog states
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false)
  const [viewMembersDialogOpen, setViewMembersDialogOpen] = useState(false)

  // ✅ SIMPLIFIED: Dropdown state management
  const [dropdownOpen, setDropdownOpen] = useState(false)

  // ✅ NEW: Check if any dialog is open
  const isAnyDialogOpen = editDialogOpen || deleteDialogOpen || inviteDialogOpen || viewMembersDialogOpen

  // ✅ UPDATED: Simple click handlers that just close dropdown and open dialog
  const handleEditClick = () => {
    setDropdownOpen(false)
    setEditDialogOpen(true)
  }

  const handleViewMembersClick = () => {
    setDropdownOpen(false)
    setViewMembersDialogOpen(true)
  }

  const handleInviteClick = () => {
    setDropdownOpen(false)
    setInviteDialogOpen(true)
  }

  const handleDeleteClick = () => {
    setDropdownOpen(false)
    setDeleteDialogOpen(true)
  }

  const handleEditSuccess = () => {
    setEditDialogOpen(false)
    onWorkspaceUpdated?.()
  }

  const handleDeleteSuccess = () => {
    setDeleteDialogOpen(false)
    onWorkspaceDeleted?.()
  }

  // Permission checks
  const canEdit = canPerformAction(workspace.userRole, WorkspaceRole.ADMIN)
  const canInvite = canPerformAction(workspace.userRole, WorkspaceRole.WRITE)
  const canDelete = workspace.isCreator
  const canViewMembers = canPerformAction(workspace.userRole, WorkspaceRole.READ)

  // ✅ NEW: Don't render the trigger button if any dialog is open
  if (isAnyDialogOpen) {
    return (
      <>
        {/* Render dialogs without the dropdown trigger */}
        {viewMembersDialogOpen && (
          <ViewWorkspaceMembersDialog
            workspace={workspace}
            open={viewMembersDialogOpen}
            onOpenChange={setViewMembersDialogOpen}
          />
        )}

        {inviteDialogOpen && (
          <InviteWorkspaceDialog
            workspace={workspace}
            open={inviteDialogOpen}
            onOpenChange={setInviteDialogOpen}
          />
        )}

        {editDialogOpen && (
          <EditWorkspaceDialog
            workspaceSlug={workspace.slug}
            open={editDialogOpen}
            onOpenChange={setEditDialogOpen}
            onSuccess={handleEditSuccess}
          />
        )}

        {deleteDialogOpen && (
          <DeleteWorkspaceDialog
            workspace={workspace}
            open={deleteDialogOpen}
            onOpenChange={setDeleteDialogOpen}
            onSuccess={handleDeleteSuccess}
          />
        )}
      </>
    )
  }

  return (
    <>
      <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
        <DropdownMenuTrigger asChild>
          <SidebarMenuActionSecondary>
            <MoreHorizontal />
            <span className="sr-only">Workspace options for {workspace.name}</span>
          </SidebarMenuActionSecondary>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className="w-56"
          align="start"
          side="right"
        >
          {/* Edit Workspace - ADMIN only */}
          {canEdit && (
            <DropdownMenuItem onClick={handleEditClick}>
              <motion.div
                className="flex items-center w-full"
                whileHover={{ x: 2 }}
                transition={{ duration: 0.15 }}
              >
                <Edit className="mr-2 h-4 w-4" />
                Edit Workspace
              </motion.div>
            </DropdownMenuItem>
          )}

          {/* Separator after Edit if we have member management options */}
          {canEdit && (canViewMembers || canInvite) && <DropdownMenuSeparator />}

          {/* View Members - Available to all members */}
          {canViewMembers && (
            <DropdownMenuItem onClick={handleViewMembersClick}>
              <motion.div
                className="flex items-center w-full"
                whileHover={{ x: 2 }}
                transition={{ duration: 0.15 }}
              >
                <Users className="mr-2 h-4 w-4" />
                View Members
              </motion.div>
            </DropdownMenuItem>
          )}

          {/* Invite Members - Available to WRITE and ADMIN */}
          {canInvite && (
            <DropdownMenuItem onClick={handleInviteClick}>
              <motion.div
                className="flex items-center w-full"
                whileHover={{ x: 2 }}
                transition={{ duration: 0.15 }}
              >
                <UserPlus className="mr-2 h-4 w-4" />
                Invite Members
              </motion.div>
            </DropdownMenuItem>
          )}

          {/* Archive Workspace - Creator only */}
          {canDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleDeleteClick}
                className="text-destructive focus:text-destructive"
              >
                <motion.div
                  className="flex items-center w-full"
                  whileHover={{
                    x: 2,
                    scale: 1.02
                  }}
                  transition={{ duration: 0.15 }}
                >
                  <motion.div
                    whileHover={{
                      rotate: [0, -5, 5, -5, 0],
                      transition: { duration: 0.4 }
                    }}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                  </motion.div>
                  Archive Workspace
                </motion.div>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Dialogs - only render when open */}
      {viewMembersDialogOpen && (
        <ViewWorkspaceMembersDialog
          workspace={workspace}
          open={viewMembersDialogOpen}
          onOpenChange={setViewMembersDialogOpen}
        />
      )}

      {inviteDialogOpen && (
        <InviteWorkspaceDialog
          workspace={workspace}
          open={inviteDialogOpen}
          onOpenChange={setInviteDialogOpen}
        />
      )}

      {editDialogOpen && (
        <EditWorkspaceDialog
          workspaceSlug={workspace.slug}
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          onSuccess={handleEditSuccess}
        />
      )}

      {deleteDialogOpen && (
        <DeleteWorkspaceDialog
          workspace={workspace}
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          onSuccess={handleDeleteSuccess}
        />
      )}
    </>
  )
}
