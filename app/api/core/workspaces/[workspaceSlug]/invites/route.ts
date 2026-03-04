// @/app/api/core/workspaces/[workspaceSlug]/invites/route.ts

import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { CreateInviteSchema } from '@/schemas/workspace'
import { logger } from '@/utils/logging/logger'
import { canPerformAction } from '@/schemas/workspace'
import { WorkspaceRole } from "@prisma/client"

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

// GET /api/core/workspaces/[workspaceSlug]/invites - List workspace invites (for admins)
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      logger.warn("Unauthorized access to workspace invites")
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = session.user.id
    const { workspaceSlug } = await params

    // Check user access and permissions
    const access = await getUserWorkspaceAccess(workspaceSlug, userId)

    if (!access || !access.hasAccess) {
      logger.warn("Workspace not found or access denied", { userId, workspaceSlug })
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 })
    }

    const { workspace, userRole } = access

    // Only ADMIN and WRITE users can view invites
    if (!canPerformAction(userRole!, WorkspaceRole.WRITE)) {
      logger.warn("Insufficient permissions to view invites", { userId, workspaceSlug, userRole })
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    // Fetch pending invites for this workspace
    const invites = await prisma.workspaceInvite.findMany({
      where: {
        workspaceId: workspace.id,
        acceptedAt: null, // Only pending invites
        expiresAt: { gt: new Date() } // Only non-expired invites
      },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        expiresAt: true,
        inviter: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    logger.success("Workspace invites retrieved successfully", {
      userId,
      workspaceId: workspace.id,
      workspaceSlug,
      inviteCount: invites.length
    })

    return NextResponse.json(invites)

  } catch (error) {
    logger.error('Failed to fetch workspace invites', error)
    return NextResponse.json(
      { error: 'Failed to fetch workspace invites' },
      { status: 500 }
    )
  }
}

// POST /api/core/workspaces/[workspaceSlug]/invites - Send workspace invite
export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      logger.warn("Unauthorized access to send workspace invite")
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = session.user.id
    const { workspaceSlug } = await params

    // Parse and validate the request body
    const body = await request.json()
    const validation = CreateInviteSchema.safeParse(body)

    if (!validation.success) {
      logger.warn("Invalid invite data", {
        userId,
        workspaceSlug,
        errors: validation.error.format()
      })

      return NextResponse.json(
        {
          error: 'Invalid invite data',
          details: validation.error.format()
        },
        { status: 400 }
      )
    }

    const { email, role } = validation.data

    // Check user access and permissions
    const access = await getUserWorkspaceAccess(workspaceSlug, userId)

    if (!access || !access.hasAccess) {
      logger.warn("Workspace not found or access denied", { userId, workspaceSlug })
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 })
    }

    const { workspace, userRole } = access

    // Only ADMIN and WRITE users can send invites
    if (!canPerformAction(userRole!, WorkspaceRole.WRITE)) {
      logger.warn("Insufficient permissions to send invite", { userId, workspaceSlug, userRole })
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    // Check if user is already a member
    const existingMember = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: workspace.id,
          userId: (await prisma.user.findUnique({ where: { email }, select: { id: true } }))?.id || 'nonexistent'
        }
      }
    })

    if (existingMember) {
      logger.warn("User is already a member", { userId, workspaceSlug, email })
      return NextResponse.json({ error: 'User is already a member of this workspace' }, { status: 409 })
    }

    // Check if there's already a pending invite
    const existingInvite = await prisma.workspaceInvite.findUnique({
      where: {
        workspaceId_email: {
          workspaceId: workspace.id,
          email: email
        }
      }
    })

    if (existingInvite) {
      // If expired, delete it first
      if (existingInvite.expiresAt < new Date()) {
        await prisma.workspaceInvite.delete({ where: { id: existingInvite.id } })
      } else {
        logger.warn("Pending invite already exists", { userId, workspaceSlug, email })
        return NextResponse.json({ error: 'Invite already sent to this email' }, { status: 409 })
      }
    }

    // Create the invite
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7) // 7 days from now

    const invite = await prisma.workspaceInvite.create({
      data: {
        workspaceId: workspace.id,
        email: email,
        role: role,
        invitedBy: userId,
        expiresAt: expiresAt
      },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        expiresAt: true,
        inviter: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    })

    logger.success("Workspace invite sent successfully", {
      userId,
      workspaceId: workspace.id,
      workspaceSlug,
      inviteId: invite.id,
      inviteeEmail: email,
      role
    })

    return NextResponse.json({
      message: 'Invite sent successfully',
      invite
    }, { status: 201 })

  } catch (error) {
    logger.error('Failed to send workspace invite', error)
    return NextResponse.json(
      { error: 'Failed to send workspace invite' },
      { status: 500 }
    )
  }
}
