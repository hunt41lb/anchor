// @/app/api/core/workspaces/invites/[inviteId]/route.ts

import { NextRequest } from 'next/server'
import { z } from 'zod'
import { requireAuth, handleApiError, ApiErrors } from '@/utils/api/auth-helpers'
import {
  getInviteById,
  isInviteExpired,
  isInviteAccepted
} from '@/utils/api/invite-helpers'
import { validateRequest, createSuccessResponse } from '@/utils/api/request-helpers'
import {
  acceptWorkspaceInvite,
  declineWorkspaceInvite,
  resendWorkspaceInvite
} from '@/utils/api/invite-actions'
import { logger } from '@/utils/logging/logger'

// =====================================
// Validation Schemas
// =====================================

const InviteActionSchema = z.object({
  action: z.enum(['accept', 'resend'], {
    message: 'Action must be "accept" or "resend"'
  })
})

// =====================================
// Route Handlers
// =====================================

interface RouteParams {
  params: Promise<{ inviteId: string }>
}

// GET - Get invite details
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { userId } = await requireAuth('view invite details')
    const { inviteId } = await params

    // Get invite with access validation
    const invite = await getInviteById(inviteId, userId)

    // Validate invite status
    if (isInviteExpired(invite)) {
      logger.warn('Attempted to view expired invite', { inviteId, userId })
      throw ApiErrors.notFound('Invite')
    }

    if (isInviteAccepted(invite)) {
      logger.warn('Attempted to view accepted invite', { inviteId, userId })
      throw ApiErrors.conflict('Invite has already been accepted')
    }

    return createSuccessResponse({
      invite: {
        id: invite.id,
        email: invite.email,
        role: invite.role,
        createdAt: invite.createdAt,
        expiresAt: invite.expiresAt,
        workspace: invite.workspace,
        inviter: invite.inviter
      }
    })

  } catch (error) {
    return handleApiError(error, 'Failed to get invite details')
  }
}

// PATCH - Accept invite
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { userId, userEmail } = await requireAuth('accept workspace invite')
    const { inviteId } = await params

    const result = await acceptWorkspaceInvite(inviteId, userId, userEmail)

    logger.info('Workspace invite accepted', {
      inviteId,
      userId,
      workspaceId: result.workspaceId,
      role: result.role
    })

    return createSuccessResponse({
      message: 'Invite accepted successfully',
      workspace: result.workspace,
      role: result.role
    })

  } catch (error) {
    return handleApiError(error, 'Failed to accept invite')
  }
}

// DELETE - Decline/cancel invite
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { userId } = await requireAuth('decline workspace invite')
    const { inviteId } = await params

    await declineWorkspaceInvite(inviteId, userId)

    logger.info('Workspace invite declined', { inviteId, userId })

    return createSuccessResponse({
      message: 'Invite declined successfully'
    })

  } catch (error) {
    return handleApiError(error, 'Failed to decline invite')
  }
}

// POST - Additional actions (resend, alternative accept)
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { userId, userEmail } = await requireAuth('invite action')
    const { inviteId } = await params

    // Validate request body
    const body = await validateRequest(request, InviteActionSchema)
    const { action } = body

    switch (action) {
      case 'accept': {
        // Alternative to PATCH for consistency with action-based pattern
        const result = await acceptWorkspaceInvite(inviteId, userId, userEmail)

        logger.info('Workspace invite accepted via action', {
          inviteId,
          userId,
          workspaceId: result.workspaceId
        })

        return createSuccessResponse({
          message: 'Invite accepted successfully',
          workspace: result.workspace,
          role: result.role
        })
      }

      case 'resend': {
        const result = await resendWorkspaceInvite(inviteId, userId)

        logger.info('Workspace invite resent', {
          inviteId,
          userId,
          recipientEmail: result.email
        })

        return createSuccessResponse({
          message: 'Invite resent successfully',
          email: result.email,
          expiresAt: result.expiresAt
        })
      }

      default:
        throw ApiErrors.validation(`Invalid action: ${action}`)
    }

  } catch (error) {
    return handleApiError(error, 'Failed to process invite action')
  }
}
