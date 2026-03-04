// @/utils/api/invite-actions.ts

import { prisma } from '@/lib/prisma'
import { WorkspaceRole } from '@prisma/client'
import { logger } from '@/utils/logging/logger'
import { ApiErrors } from './auth-helpers'
import {
  getInviteById,
  isInviteExpired,
  isInviteAccepted,
  generateInviteExpirationDate,
  isUserAlreadyMember
} from './invite-helpers'
import { getWorkspaceAccess } from './workspaces/workspace-access-helpers'

// =====================================
// Invite Action Types
// =====================================

interface AcceptInviteResult {
  workspaceId: string
  role: WorkspaceRole
  workspace: {
    id: string
    slug: string
    name: string
    description: string | null
    icon: string | null
  }
}

interface ResendInviteResult {
  email: string
  expiresAt: Date
}

// =====================================
// Accept Workspace Invite
// =====================================

/**
 * Accept a workspace invite and create membership
 *
 * @param inviteId - The invite ID to accept
 * @param userId - The user ID accepting the invite
 * @param userEmail - The user's email (for validation)
 * @returns Promise<AcceptInviteResult>
 */
export async function acceptWorkspaceInvite(
  inviteId: string,
  userId: string,
  userEmail: string
): Promise<AcceptInviteResult> {
  try {
    // Get invite with validation
    const invite = await getInviteById(inviteId, userId)

    // Validate invite can be accepted
    if (isInviteExpired(invite)) {
      logger.warn('Attempted to accept expired invite', { inviteId, userId })
      throw ApiErrors.conflict('This invite has expired')
    }

    if (isInviteAccepted(invite)) {
      logger.warn('Attempted to accept already accepted invite', { inviteId, userId })
      throw ApiErrors.conflict('This invite has already been accepted')
    }

    // Validate email matches
    if (invite.email !== userEmail) {
      logger.warn('Email mismatch on invite acceptance', {
        inviteId,
        userId,
        inviteEmail: invite.email,
        userEmail
      })
      throw ApiErrors.forbidden('This invite was sent to a different email address')
    }

    // Check if user is already a member
    const isAlreadyMember = await isUserAlreadyMember(invite.workspace.id, userEmail)
    if (isAlreadyMember) {
      logger.warn('User already member, cleaning up invite', {
        inviteId,
        userId,
        workspaceId: invite.workspace.id
      })

      // Clean up the invite
      await prisma.workspaceInvite.delete({
        where: { id: inviteId }
      })

      throw ApiErrors.conflict('You are already a member of this workspace')
    }

    // Create workspace membership and mark invite as accepted in transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create membership
      await tx.workspaceMember.create({
        data: {
          workspaceId: invite.workspace.id,
          userId,
          role: invite.role,
          joinedAt: new Date()
        }
      })

      // Mark invite as accepted
      await tx.workspaceInvite.update({
        where: { id: inviteId },
        data: {
          acceptedAt: new Date()
          // Note: Remove acceptedBy if it doesn't exist in your Prisma schema
        }
      })

      return {
        workspaceId: invite.workspace.id,
        role: invite.role,
        workspace: {
          id: invite.workspace.id,
          slug: invite.workspace.slug,
          name: invite.workspace.name,
          description: invite.workspace.description,
          icon: invite.workspace.icon
        }
      }
    })

    logger.info('Workspace invite accepted successfully', {
      inviteId,
      userId,
      workspaceId: result.workspaceId,
      role: result.role
    })

    return result

  } catch (error) {
    if (error instanceof ApiErrors.constructor) throw error
    logger.error('Failed to accept workspace invite', { inviteId, userId, error })
    throw error
  }
}

// =====================================
// Decline Workspace Invite
// =====================================

/**
 * Decline/cancel a workspace invite
 *
 * @param inviteId - The invite ID to decline
 * @param userId - The user ID declining the invite
 * @returns Promise<void>
 */
export async function declineWorkspaceInvite(
  inviteId: string,
  userId: string
): Promise<void> {
  try {
    // Get invite with validation
    const invite = await getInviteById(inviteId, userId)

    // Check if already accepted (can't decline accepted invites)
    if (isInviteAccepted(invite)) {
      logger.warn('Attempted to decline accepted invite', { inviteId, userId })
      throw ApiErrors.conflict('Cannot decline an invite that has already been accepted')
    }

    // Note: We allow declining expired invites (cleanup)

    // Validate permissions - user can decline their own invite or workspace admins can cancel invites
    const userEmail = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true }
    })

    if (!userEmail) {
      throw ApiErrors.notFound('User')
    }

    // Check if user is the invite recipient
    const isRecipient = invite.email === userEmail.email

    // Check workspace permissions if not the recipient
    let canDecline = isRecipient
    if (!isRecipient) {
      const workspaceAccess = await getWorkspaceAccess(invite.workspace.slug, userId)
      canDecline = !!(workspaceAccess?.isCreator ||
        (workspaceAccess?.userRole === WorkspaceRole.ADMIN))
    }

    if (!canDecline) {
      logger.warn('Insufficient permissions to decline invite', { inviteId, userId })
      throw ApiErrors.forbidden('You cannot decline this invite')
    }

    // Delete the invite
    await prisma.workspaceInvite.delete({
      where: { id: inviteId }
    })

    logger.info('Workspace invite declined', {
      inviteId,
      userId,
      workspaceId: invite.workspace.id,
      declinedBy: userId
    })

  } catch (error) {
    if (error instanceof ApiErrors.constructor) throw error
    logger.error('Failed to decline workspace invite', { inviteId, userId, error })
    throw error
  }
}

// =====================================
// Resend Workspace Invite
// =====================================

/**
 * Resend a workspace invite (extends expiration)
 *
 * @param inviteId - The invite ID to resend
 * @param userId - The user ID requesting the resend
 * @returns Promise<ResendInviteResult>
 */
export async function resendWorkspaceInvite(
  inviteId: string,
  userId: string
): Promise<ResendInviteResult> {
  try {
    // Get invite with validation
    const invite = await getInviteById(inviteId, userId)

    // Check if already accepted (can't resend accepted invites)
    if (isInviteAccepted(invite)) {
      logger.warn('Attempted to resend accepted invite', { inviteId, userId })
      throw ApiErrors.conflict('Cannot resend an invite that has already been accepted')
    }

    // Validate permissions - only workspace members with WRITE+ can resend invites
    const workspaceAccess = await getWorkspaceAccess(invite.workspace.slug, userId)

    if (!workspaceAccess?.hasAccess) {
      logger.warn('No workspace access for resend invite', { inviteId, userId })
      throw ApiErrors.forbidden('You cannot resend this invite')
    }

    const hasPermission =
      workspaceAccess.isCreator || // Workspace creator
      workspaceAccess.userRole === WorkspaceRole.ADMIN || // Workspace admin
      workspaceAccess.userRole === WorkspaceRole.WRITE // Workspace write members

    if (!hasPermission) {
      logger.warn('Insufficient permissions to resend invite', {
        inviteId,
        userId,
        userRole: workspaceAccess.userRole
      })
      throw ApiErrors.forbidden('You cannot resend this invite')
    }

    // Check if user is already a member (cleanup scenario)
    const isAlreadyMember = await isUserAlreadyMember(invite.workspace.id, invite.email)
    if (isAlreadyMember) {
      logger.warn('Cannot resend invite - user already member', {
        inviteId,
        userId,
        workspaceId: invite.workspace.id
      })

      // Clean up the invite
      await prisma.workspaceInvite.delete({
        where: { id: inviteId }
      })

      throw ApiErrors.conflict('User is already a member of this workspace')
    }

    // Update invite with new expiration date
    const newExpiresAt = generateInviteExpirationDate()

    await prisma.workspaceInvite.update({
      where: { id: inviteId },
      data: {
        expiresAt: newExpiresAt,
        // Reset any previous acceptance data if it exists
        acceptedAt: null
      }
    })

    // TODO: Send email notification here
    // await sendInviteEmail(invite.email, invite.workspace, invite.role, newExpiresAt)

    logger.info('Workspace invite resent', {
      inviteId,
      userId,
      workspaceId: invite.workspace.id,
      recipientEmail: invite.email,
      newExpiresAt
    })

    return {
      email: invite.email,
      expiresAt: newExpiresAt
    }

  } catch (error) {
    if (error instanceof ApiErrors.constructor) throw error
    logger.error('Failed to resend workspace invite', { inviteId, userId, error })
    throw error
  }
}

// =====================================
// Utility Functions
// =====================================

/**
 * Validate invite permissions for a user
 * Returns whether user can perform specific actions on an invite
 */
export async function validateInvitePermissions(
  inviteId: string,
  userId: string
): Promise<{
  canAccept: boolean
  canDecline: boolean
  canResend: boolean
  reason?: string
}> {
  try {
    const invite = await getInviteById(inviteId, userId)
    const userEmail = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true }
    })

    if (!userEmail) {
      return {
        canAccept: false,
        canDecline: false,
        canResend: false,
        reason: 'User not found'
      }
    }

    const isRecipient = invite.email === userEmail.email

    // Get workspace access for permission checking
    const workspaceAccess = await getWorkspaceAccess(invite.workspace.slug, userId)
    const isWorkspaceAdmin = !!(workspaceAccess?.isCreator ||
      workspaceAccess?.userRole === WorkspaceRole.ADMIN)
    const canManageInvites = !!(workspaceAccess?.isCreator ||
      workspaceAccess?.userRole === WorkspaceRole.ADMIN ||
      workspaceAccess?.userRole === WorkspaceRole.WRITE)

    const isExpired = isInviteExpired(invite)
    const isAccepted = isInviteAccepted(invite)

    return {
      canAccept: isRecipient && !isExpired && !isAccepted,
      canDecline: (isRecipient || isWorkspaceAdmin) && !isAccepted,
      canResend: canManageInvites && !isAccepted
    }

  } catch (error) {
    logger.error('Failed to validate invite permissions', { inviteId, userId, error })
    return {
      canAccept: false,
      canDecline: false,
      canResend: false,
      reason: 'Permission validation failed'
    }
  }
}
