// @/utils/api/workspaces/workspace-action-helpers.ts

import { prisma } from '@/lib/prisma'
import { WorkspaceRole } from '@prisma/client'
import { logger } from '@/utils/logging/logger'
import { ApiErrors } from '../auth-helpers'
import { getWorkspaceAccess } from './workspace-access-helpers'

// =====================================
// Types for Workspace Actions
// =====================================

export type WorkspaceActionType = 'restore'

export interface WorkspaceActionRequest {
  action: WorkspaceActionType
}

export interface ArchiveWorkspaceResult {
  id: string
  slug: string
  name: string
  archivedAt: Date
  deletedAt: Date
}

export interface RestoreWorkspaceResult {
  id: string
  slug: string
  name: string
  restoredAt: Date
}

export interface PermanentDeleteResult {
  workspaceId: string
  workspaceName: string
  deletedAt: Date
}

// =====================================
// Archive Operations
// =====================================

/**
 * Archive a workspace (soft delete)
 */
export async function archiveWorkspace(
  workspaceSlug: string,
  userId: string
): Promise<ArchiveWorkspaceResult> {
  logger.info('Starting workspace archive', { workspaceSlug, userId })

  // Get workspace access and validate permissions
  const access = await getWorkspaceAccess(workspaceSlug, userId)
  if (!access || !access.hasAccess) {
    throw ApiErrors.notFound('Workspace')
  }

  // Only ADMIN users can archive workspace
  if (!access.userRole || access.userRole !== WorkspaceRole.ADMIN) {
    throw ApiErrors.forbidden('Only workspace admins can archive workspaces')
  }

  // Soft delete workspace (archive it)
  const now = new Date()
  const deletedAt = new Date(now.getTime() + (7 * 24 * 60 * 60 * 1000)) // 7 days from now

  const archivedWorkspace = await prisma.workspace.update({
    where: { id: access.workspace.id },
    data: {
      archivedAt: now,
      deletedAt: deletedAt, // Schedule for hard delete in 7 days
      updatedAt: now
    },
    select: {
      id: true,
      slug: true,
      name: true,
      archivedAt: true,
      deletedAt: true
    }
  })

  if (!archivedWorkspace.archivedAt || !archivedWorkspace.deletedAt) {
    throw new Error('Failed to set archive timestamps')
  }

  logger.success('Workspace archived successfully', {
    userId,
    workspaceId: archivedWorkspace.id,
    workspaceSlug,
    archivedAt: archivedWorkspace.archivedAt,
    deletedAt: archivedWorkspace.deletedAt
  })

  return {
    id: archivedWorkspace.id,
    slug: archivedWorkspace.slug,
    name: archivedWorkspace.name,
    archivedAt: archivedWorkspace.archivedAt,
    deletedAt: archivedWorkspace.deletedAt
  }
}

/**
 * Restore an archived workspace
 */
export async function restoreWorkspace(
  workspaceSlug: string,
  userId: string
): Promise<RestoreWorkspaceResult> {
  logger.info('Starting workspace restoration', { workspaceSlug, userId })

  // Check if workspace exists and is archived
  const workspace = await prisma.workspace.findUnique({
    where: {
      slug: workspaceSlug,
      archivedAt: { not: null } // Must be archived
    },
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

  if (!workspace) {
    logger.warn('Workspace not found or not archived', { userId, workspaceSlug })
    throw ApiErrors.notFound('Workspace not found or not archived')
  }

  // Only admins or creators can restore
  const isCreator = workspace.createdBy === userId
  const userRole = isCreator ? WorkspaceRole.ADMIN : workspace.members[0]?.role

  if (!isCreator && userRole !== WorkspaceRole.ADMIN) {
    logger.warn('Insufficient permissions for restoration', {
      userId,
      workspaceSlug,
      userRole,
      isCreator
    })
    throw ApiErrors.forbidden('Insufficient permissions to restore workspace')
  }

  // Restore workspace by clearing archived timestamps
  const now = new Date()
  const restoredWorkspace = await prisma.workspace.update({
    where: { id: workspace.id },
    data: {
      archivedAt: null,
      deletedAt: null,
      updatedAt: now
    },
    select: {
      id: true,
      name: true,
      slug: true,
      updatedAt: true
    }
  })

  logger.success('Workspace restored successfully', {
    userId,
    workspaceId: workspace.id,
    workspaceSlug,
    workspaceName: restoredWorkspace.name
  })

  return {
    id: restoredWorkspace.id,
    slug: restoredWorkspace.slug,
    name: restoredWorkspace.name,
    restoredAt: restoredWorkspace.updatedAt
  }
}

/**
 * Permanently delete a workspace
 */
export async function permanentlyDeleteWorkspace(
  workspaceSlug: string,
  userId: string
): Promise<PermanentDeleteResult> {
  logger.info('Starting permanent workspace deletion', { workspaceSlug, userId })

  // Find workspace by slug first, then validate it's archived
  const workspace = await prisma.workspace.findUnique({
    where: {
      slug: workspaceSlug,
      archivedAt: { not: null } // Must be archived to be permanently deleted
    },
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

  if (!workspace) {
    logger.warn('Workspace not found or not archived', { userId, workspaceSlug })
    throw ApiErrors.notFound('Workspace not found or not archived')
  }

  // Only admins or creators can permanently delete
  const isCreator = workspace.createdBy === userId
  const userRole = isCreator ? WorkspaceRole.ADMIN : workspace.members[0]?.role

  if (!isCreator && userRole !== WorkspaceRole.ADMIN) {
    logger.warn('Insufficient permissions for permanent deletion', {
      userId,
      workspaceSlug,
      userRole,
      isCreator
    })
    throw ApiErrors.forbidden('Insufficient permissions to permanently delete workspace')
  }

  const workspaceId = workspace.id
  const workspaceName = workspace.name

  // Permanently delete workspace and all related data in a transaction
  await prisma.$transaction(async (tx) => {
    logger.info('Starting permanent deletion transaction', { workspaceId })

    // Delete all workspace invites
    await tx.workspaceInvite.deleteMany({
      where: { workspaceId }
    })

    // Delete all workspace members
    await tx.workspaceMember.deleteMany({
      where: { workspaceId }
    })

    // Add any other related data deletions here as your app grows
    // Example: bookmarks, tags, files, etc.
    // await tx.bookmark.deleteMany({
    //   where: { workspaceId }
    // })

    // Finally delete the workspace itself
    await tx.workspace.delete({
      where: { id: workspaceId }
    })

    logger.info('Permanent deletion transaction completed', { workspaceId })
  })

  const deletedAt = new Date()

  logger.success('Workspace permanently deleted', {
    userId,
    workspaceId,
    workspaceName
  })

  return {
    workspaceId,
    workspaceName,
    deletedAt
  }
}

// =====================================
// Action Dispatcher
// =====================================

/**
 * Execute workspace action based on action type
 */
export async function executeWorkspaceAction(
  workspaceSlug: string,
  action: WorkspaceActionType,
  userId: string
): Promise<RestoreWorkspaceResult> {
  switch (action) {
    case 'restore':
      return await restoreWorkspace(workspaceSlug, userId)

    default:
      throw ApiErrors.validation(`Invalid workspace action: ${action}`)
  }
}

// =====================================
// Validation Helpers
// =====================================

/**
 * Validate workspace action request
 */
export function isValidWorkspaceAction(action: string): action is WorkspaceActionType {
  return ['restore'].includes(action)
}

