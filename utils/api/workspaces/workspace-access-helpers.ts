// @/utils/api/workspaces/workspace-access-helpers.ts

import { prisma } from '@/lib/prisma'
import { WorkspaceRole, WorkspaceVisibility } from '@prisma/client'
import { canPerformAction } from '@/schemas/workspace'
import { logger } from '@/utils/logging/logger'
import { ApiErrors } from '../auth-helpers'

// =====================================
// Workspace Access Types
// =====================================

/**
 * Standardized workspace access result
 */
export interface WorkspaceAccess {
  workspace: {
    id: string
    slug: string
    name: string
    createdBy: string
  }
  userRole: WorkspaceRole | null
  isCreator: boolean
  hasAccess: boolean
}

/**
 * Extended workspace access with member details (for detailed operations)
 */
export interface ExtendedWorkspaceAccess extends WorkspaceAccess {
  workspace: WorkspaceAccess['workspace'] & {
    description: string | null
    icon: string | null
    visibility: WorkspaceVisibility
    createdAt: Date
    updatedAt: Date
    members?: Array<{
      id: string
      userId: string
      role: WorkspaceRole
      joinedAt: Date
      user: {
        id: string
        name: string | null
        email: string | null
        image: string | null
      }
    }>
    _count?: {
      members: number
    }
  }
}

// =====================================
// Core Workspace Access Functions
// =====================================

/**
 * Get basic workspace access for a user
 * Optimized for permission checking and basic operations
 *
 * @param workspaceSlug - The workspace slug to check access for
 * @param userId - The user ID to check access for
 * @returns Promise<WorkspaceAccess | null> - Access info or null if workspace doesn't exist
 *
 * @example
 * ```typescript
 * const access = await getWorkspaceAccess("my-workspace", userId)
 * if (!access?.hasAccess) {
 *   throw ApiErrors.notFound("Workspace")
 * }
 * ```
 */
export async function getWorkspaceAccess(
  workspaceSlug: string,
  userId: string
): Promise<WorkspaceAccess | null> {
  try {
    const workspace = await prisma.workspace.findUnique({
      where: {
        slug: workspaceSlug,
        archivedAt: null // Only active workspaces
      },
      select: {
        id: true,
        slug: true,
        name: true,
        createdBy: true,
        members: {
          where: { userId },
          select: { role: true }
        }
      }
    })

    if (!workspace) {
      return null
    }

    const isCreator = workspace.createdBy === userId
    const memberRecord = workspace.members[0]
    const userRole = isCreator ? WorkspaceRole.ADMIN : memberRecord?.role || null
    const hasAccess = !!(isCreator || memberRecord)

    return {
      workspace: {
        id: workspace.id,
        slug: workspace.slug,
        name: workspace.name,
        createdBy: workspace.createdBy
      },
      userRole,
      isCreator,
      hasAccess
    }
  } catch (error) {
    logger.error('Failed to get workspace access', { workspaceSlug, userId, error })
    throw error
  }
}

/**
 * Get extended workspace access with full workspace details
 * Used for operations that need complete workspace information
 *
 * @param workspaceSlug - The workspace slug to check access for
 * @param userId - The user ID to check access for
 * @param includeMembers - Whether to include member details (default: false)
 * @returns Promise<ExtendedWorkspaceAccess | null>
 */
export async function getExtendedWorkspaceAccess(
  workspaceSlug: string,
  userId: string,
  includeMembers: boolean = false
): Promise<ExtendedWorkspaceAccess | null> {
  try {
    if (includeMembers) {
      // Query with full member details
      const workspace = await prisma.workspace.findUnique({
        where: {
          slug: workspaceSlug,
          archivedAt: null
        },
        select: {
          id: true,
          slug: true,
          name: true,
          description: true,
          icon: true,
          visibility: true,
          createdBy: true,
          createdAt: true,
          updatedAt: true,
          members: {
            select: {
              id: true,
              userId: true,
              role: true,
              joinedAt: true,
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  image: true
                }
              }
            },
            orderBy: { joinedAt: 'asc' }
          },
          _count: {
            select: { members: true }
          }
        }
      })

      if (!workspace) {
        return null
      }

      const isCreator = workspace.createdBy === userId
      const userMember = workspace.members.find(m => m.userId === userId)
      const userRole = isCreator ? WorkspaceRole.ADMIN : userMember?.role || null
      const hasAccess = !!(isCreator || userRole)

      return {
        workspace,
        userRole,
        isCreator,
        hasAccess
      }
    } else {
      // Query without member details, just get user's role
      const workspace = await prisma.workspace.findUnique({
        where: {
          slug: workspaceSlug,
          archivedAt: null
        },
        select: {
          id: true,
          slug: true,
          name: true,
          description: true,
          icon: true,
          visibility: true,
          createdBy: true,
          createdAt: true,
          updatedAt: true,
          members: {
            where: { userId },
            select: { role: true }
          },
          _count: {
            select: { members: true }
          }
        }
      })

      if (!workspace) {
        return null
      }

      const isCreator = workspace.createdBy === userId
      const memberRecord = workspace.members[0]
      const userRole = isCreator ? WorkspaceRole.ADMIN : memberRecord?.role || null
      const hasAccess = !!(isCreator || userRole)

      // Transform to match ExtendedWorkspaceAccess type
      const transformedWorkspace = {
        id: workspace.id,
        slug: workspace.slug,
        name: workspace.name,
        description: workspace.description,
        icon: workspace.icon,
        visibility: workspace.visibility,
        createdBy: workspace.createdBy,
        createdAt: workspace.createdAt,
        updatedAt: workspace.updatedAt,
        _count: workspace._count
        // members is excluded when includeMembers is false
      } as ExtendedWorkspaceAccess['workspace']

      return {
        workspace: transformedWorkspace,
        userRole,
        isCreator,
        hasAccess
      }
    }
  } catch (error) {
    logger.error('Failed to get extended workspace access', { workspaceSlug, userId, error })
    throw error
  }
}

/**
 * Require workspace access - throws ApiError if access denied
 *
 * @param workspaceSlug - The workspace slug to require access for
 * @param userId - The user ID to check access for
 * @param minimumRole - Optional minimum role required (default: READ)
 * @returns Promise<WorkspaceAccess> - Guaranteed valid workspace access
 *
 * @example
 * ```typescript
 * // Require any access
 * const access = await requireWorkspaceAccess(workspaceSlug, userId)
 *
 * // Require admin access
 * const adminAccess = await requireWorkspaceAccess(workspaceSlug, userId, WorkspaceRole.ADMIN)
 * ```
 */
export async function requireWorkspaceAccess(
  workspaceSlug: string,
  userId: string,
  minimumRole?: WorkspaceRole
): Promise<WorkspaceAccess> {
  const access = await getWorkspaceAccess(workspaceSlug, userId)

  if (!access) {
    logger.warn("Workspace not found", { workspaceSlug, userId })
    throw ApiErrors.notFound("Workspace")
  }

  if (!access.hasAccess) {
    logger.warn("Workspace access denied", { workspaceSlug, userId })
    throw ApiErrors.notFound("Workspace") // Don't reveal existence
  }

  // Check minimum role requirement
  if (minimumRole && access.userRole) {
    if (!canPerformAction(access.userRole, minimumRole)) {
      logger.warn("Insufficient workspace permissions", {
        workspaceSlug,
        userId,
        requiredRole: minimumRole,
        userRole: access.userRole
      })
      throw ApiErrors.forbidden(`${minimumRole} role required`)
    }
  }

  return access
}

/**
 * Require extended workspace access - throws ApiError if access denied
 */
export async function requireExtendedWorkspaceAccess(
  workspaceSlug: string,
  userId: string,
  minimumRole?: WorkspaceRole,
  includeMembers: boolean = false
): Promise<ExtendedWorkspaceAccess> {
  const access = await getExtendedWorkspaceAccess(workspaceSlug, userId, includeMembers)

  if (!access) {
    logger.warn("Workspace not found", { workspaceSlug, userId })
    throw ApiErrors.notFound("Workspace")
  }

  if (!access.hasAccess) {
    logger.warn("Workspace access denied", { workspaceSlug, userId })
    throw ApiErrors.notFound("Workspace")
  }

  if (minimumRole && access.userRole) {
    if (!canPerformAction(access.userRole, minimumRole)) {
      logger.warn("Insufficient workspace permissions", {
        workspaceSlug,
        userId,
        requiredRole: minimumRole,
        userRole: access.userRole
      })
      throw ApiErrors.forbidden(`${minimumRole} role required`)
    }
  }

  return access
}

// =====================================
// Permission Checking Utilities
// =====================================

/**
 * Check if user can perform specific workspace actions
 */
export const WorkspacePermissions = {
  /**
   * Can user view workspace contents?
   */
  canView: (access: WorkspaceAccess): boolean => {
    return access.hasAccess && !!access.userRole
  },

  /**
   * Can user edit workspace contents?
   */
  canEdit: (access: WorkspaceAccess): boolean => {
    return access.hasAccess && access.userRole ?
      canPerformAction(access.userRole, WorkspaceRole.WRITE) : false
  },

  /**
   * Can user manage workspace (settings, members, etc)?
   */
  canManage: (access: WorkspaceAccess): boolean => {
    return access.hasAccess && access.userRole ?
      canPerformAction(access.userRole, WorkspaceRole.ADMIN) : false
  },

  /**
   * Can user delete/archive workspace?
   */
  canDelete: (access: WorkspaceAccess): boolean => {
    return access.isCreator
  },

  /**
   * Can user send invites?
   */
  canInvite: (access: WorkspaceAccess): boolean => {
    return access.hasAccess && access.userRole ?
      canPerformAction(access.userRole, WorkspaceRole.WRITE) : false
  }
} as const
