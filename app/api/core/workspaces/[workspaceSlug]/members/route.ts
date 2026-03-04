// @/app/api/core/workspaces/[workspaceSlug]/members/route.ts

import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { logger } from '@/utils/logging/logger'
import { canPerformAction } from '@/schemas/workspace'
import { WorkspaceRole } from "@prisma/client"

// Validation schemas
const BulkRemoveMembersSchema = z.object({
  memberIds: z.array(z.string().cuid()).min(1, "At least one member ID is required").max(50, "Cannot remove more than 50 members at once")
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

// DELETE /api/core/workspaces/[workspaceSlug]/members - Bulk remove members
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      logger.warn("Unauthorized access to bulk remove members")
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = session.user.id
    const { workspaceSlug } = await params

    // Parse and validate request body
    const body = await request.json()
    const validation = BulkRemoveMembersSchema.safeParse(body)

    if (!validation.success) {
      logger.warn("Invalid bulk remove members data", {
        userId,
        workspaceSlug,
        errors: validation.error.format()
      })

      return NextResponse.json(
        {
          error: 'Invalid request data',
          details: validation.error.format()
        },
        { status: 400 }
      )
    }

    const { memberIds } = validation.data

    // Check user access and permissions
    const access = await getUserWorkspaceAccess(workspaceSlug, userId)

    if (!access || !access.hasAccess) {
      logger.warn("Workspace not found or access denied", { userId, workspaceSlug })
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 })
    }

    const { workspace, userRole } = access

    // Only ADMIN users can remove members
    if (!canPerformAction(userRole!, WorkspaceRole.ADMIN)) {
      logger.warn("Insufficient permissions to remove members", { userId, workspaceSlug, userRole })
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    // Get members to be removed with validation
    const membersToRemove = await prisma.workspaceMember.findMany({
      where: {
        id: { in: memberIds },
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

    // Validate all member IDs exist and belong to this workspace
    if (membersToRemove.length !== memberIds.length) {
      const foundIds = membersToRemove.map(m => m.id)
      const notFoundIds = memberIds.filter(id => !foundIds.includes(id))

      logger.warn("Some member IDs not found in workspace", {
        userId,
        workspaceSlug,
        notFoundIds
      })

      return NextResponse.json(
        {
          error: 'Some members not found in this workspace',
          notFoundIds
        },
        { status: 400 }
      )
    }

    // Check if any of the members to remove is the workspace creator
    const creatorMember = membersToRemove.find(m => m.user.id === workspace.createdBy)
    if (creatorMember) {
      logger.warn("Attempt to remove workspace creator", {
        userId,
        workspaceSlug,
        creatorId: workspace.createdBy
      })

      return NextResponse.json(
        { error: 'Cannot remove the workspace creator' },
        { status: 403 }
      )
    }

    // Check if user is trying to remove themselves (non-creator)
    const selfRemoval = membersToRemove.find(m => m.user.id === userId)
    if (selfRemoval && workspace.createdBy !== userId) {
      logger.warn("Admin attempting to remove themselves", {
        userId,
        workspaceSlug
      })

      return NextResponse.json(
        { error: 'Cannot remove yourself from the workspace. Use leave workspace instead.' },
        { status: 403 }
      )
    }

    // Perform bulk removal using transaction
    const removedMembers = await prisma.$transaction(async (tx) => {
      // Remove all memberships
      await tx.workspaceMember.deleteMany({
        where: {
          id: { in: memberIds },
          workspaceId: workspace.id
        }
      })

      // Return the removed member details for logging
      return membersToRemove.map(member => ({
        id: member.id,
        userId: member.user.id,
        name: member.user.name,
        email: member.user.email,
        role: member.role
      }))
    })

    logger.success("Members removed successfully", {
      userId,
      workspaceId: workspace.id,
      workspaceSlug,
      removedCount: removedMembers.length,
      removedMembers: removedMembers.map(m => ({
        id: m.id,
        email: m.email,
        role: m.role
      }))
    })

    return NextResponse.json({
      message: `Successfully removed ${removedMembers.length} member${removedMembers.length > 1 ? 's' : ''}`,
      removedCount: removedMembers.length,
      removedMembers: removedMembers.map(member => ({
        id: member.id,
        name: member.name,
        email: member.email,
        role: member.role
      })),
      workspaceName: workspace.name
    })

  } catch (error) {
    logger.error('Failed to bulk remove members', error)
    return NextResponse.json(
      { error: 'Failed to remove members' },
      { status: 500 }
    )
  }
}
