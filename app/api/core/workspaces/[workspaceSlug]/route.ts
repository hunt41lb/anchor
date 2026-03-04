// @/app/api/core/workspaces/[workspaceSlug]/route.ts

import { NextRequest } from 'next/server'
import {
  requireAuth,
  handleApiError
} from '@/utils/api/auth-helpers'
import {
  validateRequest,
  validateQueryParams,
  createSuccessResponse,
  WorkspaceActionSchema,
  WorkspaceDeletionQuerySchema
} from '@/utils/api/request-helpers'
import {
  archiveWorkspace,
  executeWorkspaceAction,
  permanentlyDeleteWorkspace,
  requireExtendedWorkspaceAccess
} from '@/utils/api/workspaces'
import {
  UpdateWorkspaceSchema,
  type UpdateWorkspace
} from '@/schemas/workspace'
import { prisma } from '@/lib/prisma'
import { WorkspaceRole } from '@prisma/client'
import { logger } from '@/utils/logging/logger'

// =====================================
// GET - Get workspace details (existing functionality)
// =====================================
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('get workspace details')
    const { workspaceSlug } = await params

    logger.info('Fetching workspace details', { workspaceSlug, userId })

    // Use our existing workspace access helper with member details
    const access = await requireExtendedWorkspaceAccess(
      workspaceSlug,
      userId,
      undefined, // No minimum role required for reading
      true // Include members
    )

    const { workspace, userRole, isCreator } = access

    logger.success('Workspace details retrieved successfully', {
      userId,
      workspaceId: workspace.id,
      workspaceSlug
    })

    // Return workspace with metadata (matching existing API)
    return createSuccessResponse({
      ...workspace,
      userRole: userRole!,
      isCreator,
      memberCount: workspace._count?.members || workspace.members?.length || 0,
      createdAt: workspace.createdAt.toISOString(),
      updatedAt: workspace.updatedAt.toISOString()
    })

  } catch (error) {
    return handleApiError(error, 'Failed to fetch workspace details')
  }
}

// =====================================
// PATCH - Update workspace (existing functionality)
// =====================================
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('update workspace')
    const { workspaceSlug } = await params

    // Validate request body
    const updateData: UpdateWorkspace = await validateRequest(request, UpdateWorkspaceSchema)

    logger.info('Updating workspace', {
      workspaceSlug,
      userId,
      fields: Object.keys(updateData)
    })

    // Get workspace access and validate permissions
    const access = await requireExtendedWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.ADMIN // Only admins can update workspace settings
    )

    const { workspace } = access

    // Update workspace
    const updatedWorkspace = await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        ...updateData,
        updatedAt: new Date()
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

    logger.success('Workspace updated successfully', {
      userId,
      workspaceId: updatedWorkspace.id,
      workspaceSlug,
      updatedFields: Object.keys(updateData)
    })

    // Return updated workspace with metadata
    return createSuccessResponse({
      ...updatedWorkspace,
      userRole: WorkspaceRole.ADMIN, // User must be admin to update
      isCreator: updatedWorkspace.createdBy === userId,
      memberCount: updatedWorkspace._count.members,
      createdAt: updatedWorkspace.createdAt.toISOString(),
      updatedAt: updatedWorkspace.updatedAt.toISOString(),
      message: 'Workspace updated successfully'
    })

  } catch (error) {
    return handleApiError(error, 'Failed to update workspace')
  }
}

// =====================================
// DELETE - Archive or permanently delete workspace (consolidated)
// =====================================
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('delete workspace')
    const { workspaceSlug } = await params

    // Parse query parameters to determine delete type
    const query = validateQueryParams(request, WorkspaceDeletionQuerySchema)
    const { permanent } = query

    logger.info('Processing workspace deletion', {
      workspaceSlug,
      userId,
      permanent
    })

    if (permanent) {
      // ✅ NEW: Permanent deletion (from delete/[workspaceId]/route.ts)
      const result = await permanentlyDeleteWorkspace(workspaceSlug, userId)

      return createSuccessResponse({
        message: 'Workspace permanently deleted',
        workspaceName: result.workspaceName,
        deletedAt: result.deletedAt.toISOString()
      })
    } else {
      // ✅ EXISTING: Soft delete (archive)
      const result = await archiveWorkspace(workspaceSlug, userId)

      return createSuccessResponse({
        message: 'Workspace archived successfully',
        workspace: {
          id: result.id,
          slug: result.slug,
          name: result.name
        },
        archivedAt: result.archivedAt.toISOString(),
        deletedAt: result.deletedAt.toISOString()
      })
    }

  } catch (error) {
    return handleApiError(error, 'Failed to delete workspace')
  }
}

// =====================================
// POST - Workspace actions (NEW - consolidated from restore route)
// =====================================
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('workspace action')
    const { workspaceSlug } = await params

    // Validate request body for action
    const { action } = await validateRequest(request, WorkspaceActionSchema)

    logger.info('Processing workspace action', {
      workspaceSlug,
      userId,
      action
    })

    // Execute the requested action using our action helper
    const result = await executeWorkspaceAction(workspaceSlug, action, userId)

    // Return success response based on action type
    switch (action) {
      case 'restore':
        return createSuccessResponse({
          message: 'Workspace restored successfully',
          workspace: {
            id: result.id,
            slug: result.slug,
            name: result.name
          },
          restoredAt: result.restoredAt.toISOString()
        })

      default:
        // This shouldn't happen due to validation, but just in case
        return handleApiError(new Error(`Unhandled action: ${action}`), 'Failed to process workspace action')
    }

  } catch (error) {
    return handleApiError(error, 'Failed to process workspace action')
  }
}
