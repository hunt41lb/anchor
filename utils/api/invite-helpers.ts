// @/utils/api/invite-helpers.ts

import { prisma } from '@/lib/prisma'
import { WorkspaceRole, WorkspaceVisibility } from '@prisma/client'
import { logger } from '@/utils/logging/logger'
import { ApiError, ApiErrors } from './auth-helpers'
import { WorkspaceAccess } from './workspaces/workspace-access-helpers'

// =====================================
// Invite Types & Constants
// =====================================

/**
 * Invite expiration configuration
 */
export const INVITE_CONFIG = {
  EXPIRATION_DAYS: 7,
  MAX_INVITES_PER_WORKSPACE: 100,
  MAX_INVITES_PER_USER_PER_DAY: 50
} as const

/**
 * Standard invite data structure
 */
export interface InviteData {
  id: string
  email: string
  role: WorkspaceRole
  createdAt: Date
  expiresAt: Date
  acceptedAt: Date | null
  inviter: {
    id: string
    name: string | null
    email: string | null
  }
}

/**
 * Extended invite data with workspace info
 */
export interface ExtendedInviteData extends InviteData {
  workspace: {
    id: string
    slug: string
    name: string
    description: string | null
    icon: string | null
    visibility: WorkspaceVisibility
  }
}

// =====================================
// Invite Validation Functions
// =====================================

/**
 * Check if user is already a workspace member
 *
 * @param workspaceId - The workspace ID to check
 * @param email - The email to check for existing membership
 * @returns Promise<boolean> - True if user is already a member
 */
export async function isUserAlreadyMember(
  workspaceId: string,
  email: string
): Promise<boolean> {
  try {
    // Find user by email, then check membership
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true }
    })

    if (!user) {
      return false // No user account = not a member
    }

    const membership = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId: user.id
        }
      },
      select: { id: true }
    })

    return !!membership
  } catch (error) {
    logger.error('Failed to check user membership', { workspaceId, email, error })
    throw error
  }
}

/**
 * Check if there's already a pending invite for this email/workspace
 *
 * @param workspaceId - The workspace ID to check
 * @param email - The email to check for existing invites
 * @returns Promise<InviteData | null> - Existing invite or null
 */
export async function getExistingInvite(
  workspaceId: string,
  email: string
): Promise<InviteData | null> {
  try {
    const invite = await prisma.workspaceInvite.findUnique({
      where: {
        workspaceId_email: {
          workspaceId,
          email
        }
      },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        expiresAt: true,
        acceptedAt: true,
        inviter: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    })

    return invite
  } catch (error) {
    logger.error('Failed to check existing invite', { workspaceId, email, error })
    throw error
  }
}

/**
 * Check if invite is expired
 */
export function isInviteExpired(invite: { expiresAt: Date }): boolean {
  return invite.expiresAt < new Date()
}

/**
 * Check if invite is already accepted
 */
export function isInviteAccepted(invite: { acceptedAt: Date | null }): boolean {
  return !!invite.acceptedAt
}

/**
 * Generate expiration date for new invites
 */
export function generateInviteExpirationDate(): Date {
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + INVITE_CONFIG.EXPIRATION_DAYS)
  return expiresAt
}

// =====================================
// Invite Validation Pipeline
// =====================================

/**
 * Validate that a new invite can be created
 * Checks for existing membership, pending invites, etc.
 *
 * @param workspaceAccess - User's workspace access info
 * @param email - Email to invite
 * @param role - Role to assign (used for future validation rules)
 * @returns Promise<void> - Throws ApiError if validation fails
 */
export async function validateNewInvite(
  workspaceAccess: WorkspaceAccess,
  email: string,
  role: WorkspaceRole
): Promise<void> {
  const { workspace } = workspaceAccess

  // Check if user is already a member
  const isAlreadyMember = await isUserAlreadyMember(workspace.id, email)
  if (isAlreadyMember) {
    logger.warn("Attempted to invite existing member", {
      workspaceId: workspace.id,
      email,
      requestedRole: role
    })
    throw ApiErrors.conflict('User is already a member of this workspace')
  }

  // Check for existing invite
  const existingInvite = await getExistingInvite(workspace.id, email)
  if (existingInvite) {
    if (isInviteExpired(existingInvite)) {
      // Clean up expired invite
      await prisma.workspaceInvite.delete({
        where: { id: existingInvite.id }
      })
      logger.info("Cleaned up expired invite", {
        inviteId: existingInvite.id,
        workspaceId: workspace.id,
        email
      })
    } else if (isInviteAccepted(existingInvite)) {
      throw ApiErrors.conflict('User has already accepted an invitation to this workspace')
    } else {
      throw ApiErrors.conflict('User already has a pending invitation to this workspace')
    }
  }

  // Additional validation can be added here:
  // - Rate limiting based on role level
  // - Workspace invite limits per role
  // - Role validation based on inviter's role vs requested role
  // etc.

  // Example future validation (commented out for now):
  // if (role === WorkspaceRole.ADMIN && !workspaceAccess.isCreator) {
  //   throw ApiErrors.forbidden('Only workspace creators can invite admins')
  // }
}

// =====================================
// Invite Query Functions
// =====================================

/**
 * Get workspace invites (for admin view)
 *
 * @param workspaceId - The workspace ID to get invites for
 * @param includeExpired - Whether to include expired invites (default: false)
 * @returns Promise<InviteData[]>
 */
export async function getWorkspaceInvites(
  workspaceId: string,
  includeExpired: boolean = false
): Promise<InviteData[]> {
  try {
    interface WhereClause {
      workspaceId: string
      acceptedAt: null
      expiresAt?: { gt: Date }
    }

    const whereClause: WhereClause = {
      workspaceId,
      acceptedAt: null // Only pending invites
    }

    if (!includeExpired) {
      whereClause.expiresAt = { gt: new Date() }
    }

    const invites = await prisma.workspaceInvite.findMany({
      where: whereClause,
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        expiresAt: true,
        acceptedAt: true,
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

    return invites
  } catch (error) {
    logger.error('Failed to get workspace invites', { workspaceId, error })
    throw error
  }
}

/**
 * Get received invites for a user
 *
 * @param email - The user's email to get invites for
 * @param includeExpired - Whether to include expired invites (default: false)
 * @returns Promise<ExtendedInviteData[]>
 */
export async function getReceivedInvites(
  email: string,
  includeExpired: boolean = false
): Promise<ExtendedInviteData[]> {
  try {
    interface WhereClause {
      email: string
      acceptedAt: null
      expiresAt?: { gt: Date }
    }

    const whereClause: WhereClause = {
      email,
      acceptedAt: null // Only pending invites
    }

    if (!includeExpired) {
      whereClause.expiresAt = { gt: new Date() }
    }

    const invites = await prisma.workspaceInvite.findMany({
      where: whereClause,
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        expiresAt: true,
        acceptedAt: true,
        workspace: {
          select: {
            id: true,
            slug: true,
            name: true,
            description: true,
            icon: true,
            visibility: true
          }
        },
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

    return invites
  } catch (error) {
    logger.error('Failed to get received invites', { email, error })
    throw error
  }
}

/**
 * Get a specific invite by ID with validation
 *
 * @param inviteId - The invite ID to fetch
 * @param userId - The user ID making the request (for permission checking)
 * @returns Promise<ExtendedInviteData> - Throws ApiError if not found or no access
 */
export async function getInviteById(
  inviteId: string,
  userId: string
): Promise<ExtendedInviteData> {
  try {
    const invite = await prisma.workspaceInvite.findUnique({
      where: { id: inviteId },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        expiresAt: true,
        acceptedAt: true,
        invitedBy: true,
        workspace: {
          select: {
            id: true,
            slug: true,
            name: true,
            description: true,
            icon: true,
            visibility: true,
            createdBy: true,
            members: {
              where: { userId },
              select: { role: true }
            }
          }
        },
        inviter: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    })

    if (!invite) {
      logger.warn("Invite not found", { inviteId, userId })
      throw ApiErrors.notFound("Invite")
    }

    return invite
  } catch (error) {
    if (error instanceof ApiError) throw error
    logger.error('Failed to get invite by ID', { inviteId, userId, error })
    throw error
  }
}

// =====================================
// Invite Cleanup Functions
// =====================================

/**
 * Clean up expired invites for a workspace
 * Should be called periodically or before checking invites
 */
export async function cleanupExpiredInvites(workspaceId?: string): Promise<number> {
  try {
    interface WhereClause {
      expiresAt: { lt: Date }
      acceptedAt: null
      workspaceId?: string
    }

    const whereClause: WhereClause = {
      expiresAt: { lt: new Date() },
      acceptedAt: null
    }

    if (workspaceId) {
      whereClause.workspaceId = workspaceId
    }

    const result = await prisma.workspaceInvite.deleteMany({
      where: whereClause
    })

    if (result.count > 0) {
      logger.info("Cleaned up expired invites", {
        count: result.count,
        workspaceId: workspaceId || 'all'
      })
    }

    return result.count
  } catch (error) {
    logger.error('Failed to cleanup expired invites', { workspaceId, error })
    throw error
  }
}
