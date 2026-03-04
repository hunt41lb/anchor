// @/app/api/core/workspaces/[workspaceSlug]/members/[memberId]/route.ts

import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { logger } from '@/utils/logging/logger'
import { canPerformAction } from '@/schemas/workspace'
import { WorkspaceRole } from "@prisma/client"

// Validation schemas
const UpdateMemberRoleSchema = z.object({
  role: z.enum([WorkspaceRole.READ, WorkspaceRole.WRITE, WorkspaceRole.ADMIN], {
    message: "Role must be READ, WRITE, or ADMIN"
  })
})

// Helper function to get user workspace access
async function getUserWorkspaceAccess(workspaceSlug: string, userId: string) {
  const workspace = await prisma.workspace.findUnique({
    where: { slug: workspaceSlug },
    select: {
      id: true,
      name: true,
      slug: true,
      createdBy: true,
      members: {
        where: { userId },
        select: { role: true }
      }
    }
  })

  if (!workspace) return null

  const isCreator = workspace.createdBy === userId
  const memberRecord = workspace.members[0]
  const userRole = isCreator ? WorkspaceRole.ADMIN : memberRecord?.role || null

  return {
    workspace,
    userRole,
    hasAccess: !!(isCreator || memberRecord),
    isCreator
  }
}

// PATCH /api/core/workspaces/[workspaceSlug]/members/[memberId] - Update member role
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ workspaceSlug: string, memberId: string }> }
) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      logger.warn("Unauthorized access to update member role")
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = session.user.id
    const { workspaceSlug, memberId } = await params

    // Parse and validate request body
    const body = await request.json()
    const validation = UpdateMemberRoleSchema.safeParse(body)

    if (!validation.success) {
      logger.warn("Invalid update member role data", {
        userId,
        workspaceSlug,
        memberId,
        errors: validation.error.format()
      })

      return NextResponse.json(
        {
          error: 'Invalid role data',
          details: validation.error.format()
        },
        { status: 400 }
      )
    }

    const { role: newRole } = validation.data

    // Check user access and permissions
    const access = await getUserWorkspaceAccess(workspaceSlug, userId)

    if (!access || !access.hasAccess) {
      logger.warn("Workspace not found or access denied", { userId, workspaceSlug })
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 })
    }

    const { workspace, userRole } = access

    // Only ADMIN users can change member roles
    if (!canPerformAction(userRole!, WorkspaceRole.ADMIN)) {
      logger.warn("Insufficient permissions to update member role", { userId, workspaceSlug, userRole })
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    // Get the member to be updated
    const memberToUpdate = await prisma.workspaceMember.findUnique({
      where: {
        id: memberId,
        workspaceId: workspace.id
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    })

    if (!memberToUpdate) {
      logger.warn("Member not found in workspace", { userId, workspaceSlug, memberId })
      return NextResponse.json({ error: 'Member not found in this workspace' }, { status: 404 })
    }

    // Check if trying to change the creator's role
    if (memberToUpdate.user.id === workspace.createdBy) {
      logger.warn("Attempt to change workspace creator role", {
        userId,
        workspaceSlug,
        memberId,
        creatorId: workspace.createdBy
      })

      return NextResponse.json(
        { error: 'Cannot change the role of the workspace creator' },
        { status: 403 }
      )
    }

    // Check if role is already the same
    if (memberToUpdate.role === newRole) {
      return NextResponse.json({
        message: 'Member already has this role',
        member: {
          id: memberToUpdate.id,
          userId: memberToUpdate.user.id,
          name: memberToUpdate.user.name,
          email: memberToUpdate.user.email,
          role: memberToUpdate.role
        }
      })
    }

    // Update the member's role
    const updatedMember = await prisma.workspaceMember.update({
      where: {
        id: memberId,
        workspaceId: workspace.id
      },
      data: {
        role: newRole,
        updatedAt: new Date()
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    })

    logger.success("Member role updated successfully", {
      userId,
      workspaceId: workspace.id,
      workspaceSlug,
      memberId,
      memberEmail: updatedMember.user.email,
      oldRole: memberToUpdate.role,
      newRole: updatedMember.role
    })

    return NextResponse.json({
      message: 'Member role updated successfully',
      member: {
        id: updatedMember.id,
        userId: updatedMember.user.id,
        name: updatedMember.user.name,
        email: updatedMember.user.email,
        role: updatedMember.role,
        updatedAt: updatedMember.updatedAt
      },
      workspaceName: workspace.name
    })

  } catch (error) {
    logger.error('Failed to update member role', error)
    return NextResponse.json(
      { error: 'Failed to update member role' },
      { status: 500 }
    )
  }
}

// DELETE /api/core/workspaces/[workspaceSlug]/members/[memberId] - Remove individual member
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ workspaceSlug: string, memberId: string }> }
) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      logger.warn("Unauthorized access to remove member")
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = session.user.id
    const { workspaceSlug, memberId } = await params

    // Check user access and permissions
    const access = await getUserWorkspaceAccess(workspaceSlug, userId)

    if (!access || !access.hasAccess) {
      logger.warn("Workspace not found or access denied", { userId, workspaceSlug })
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 })
    }

    const { workspace, userRole } = access

    // Only ADMIN users can remove members
    if (!canPerformAction(userRole!, WorkspaceRole.ADMIN)) {
      logger.warn("Insufficient permissions to remove member", { userId, workspaceSlug, userRole })
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    // Get the member to be removed
    const memberToRemove = await prisma.workspaceMember.findUnique({
      where: {
        id: memberId,
        workspaceId: workspace.id
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    })

    if (!memberToRemove) {
      logger.warn("Member not found in workspace", { userId, workspaceSlug, memberId })
      return NextResponse.json({ error: 'Member not found in this workspace' }, { status: 404 })
    }

    // Check if trying to remove the workspace creator
    if (memberToRemove.user.id === workspace.createdBy) {
      logger.warn("Attempt to remove workspace creator", {
        userId,
        workspaceSlug,
        memberId,
        creatorId: workspace.createdBy
      })

      return NextResponse.json(
        { error: 'Cannot remove the workspace creator' },
        { status: 403 }
      )
    }

    // Check if user is trying to remove themselves (non-creator)
    if (memberToRemove.user.id === userId && workspace.createdBy !== userId) {
      logger.warn("Admin attempting to remove themselves", {
        userId,
        workspaceSlug,
        memberId
      })

      return NextResponse.json(
        { error: 'Cannot remove yourself from the workspace. Use leave workspace instead.' },
        { status: 403 }
      )
    }

    // Remove the member
    await prisma.workspaceMember.delete({
      where: {
        id: memberId,
        workspaceId: workspace.id
      }
    })

    logger.success("Member removed successfully", {
      userId,
      workspaceId: workspace.id,
      workspaceSlug,
      memberId,
      removedMember: {
        userId: memberToRemove.user.id,
        email: memberToRemove.user.email,
        role: memberToRemove.role
      }
    })

    return NextResponse.json({
      message: 'Member removed successfully',
      removedMember: {
        id: memberToRemove.id,
        userId: memberToRemove.user.id,
        name: memberToRemove.user.name,
        email: memberToRemove.user.email,
        role: memberToRemove.role
      },
      workspaceName: workspace.name
    })

  } catch (error) {
    logger.error('Failed to remove member', error)
    return NextResponse.json(
      { error: 'Failed to remove member' },
      { status: 500 }
    )
  }
}
