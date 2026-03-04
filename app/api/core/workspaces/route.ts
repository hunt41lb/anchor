// @/app/api/core/workspaces/route.ts

import { NextRequest } from 'next/server'
import {
  requireAuth,
  handleApiError
} from '@/utils/api/auth-helpers'
import {
  validateQueryParams,
  createSuccessResponse,
  WorkspaceListQuerySchema
} from '@/utils/api/request-helpers'
import {
  getWorkspacesByStatus
} from '@/utils/api/workspaces'
import {
  CreateWorkspaceSchema,
  generateSlugFromName,
  type CreateWorkspace
} from '@/schemas/workspace'
import { prisma } from '@/lib/prisma'
import { WorkspaceRole } from '@prisma/client'
import { logger } from '@/utils/logging/logger'

// =====================================
// GET - List user's workspaces (consolidated with archived)
// =====================================
export async function GET(request: NextRequest) {
  try {
    const { userId } = await requireAuth('list workspaces')

    // Validate query parameters using our standardized helper
    const query = validateQueryParams(request, WorkspaceListQuerySchema)
    const { status } = query

    logger.info('Fetching workspaces', { userId, status })

    // Use our new workspace listing helper
    const workspaces = await getWorkspacesByStatus(userId, status)

    logger.success('Workspaces retrieved successfully', {
      userId,
      status,
      workspaceCount: workspaces.length
    })

    // Use standardized success response
    return createSuccessResponse({
      workspaces,
      count: workspaces.length,
      status
    })

  } catch (error) {
    return handleApiError(error, 'Failed to fetch workspaces')
  }
}

// =====================================
// POST - Create new workspace (enhanced with better patterns)
// =====================================
export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuth('create workspace')

    // Parse and validate the request body using existing pattern
    const body = await request.json()
    const validation = CreateWorkspaceSchema.safeParse(body)

    if (!validation.success) {
      logger.warn('Invalid workspace creation data', {
        userId,
        errors: validation.error.format()
      })

      // Use our ApiErrors for consistent error responses
      return createSuccessResponse(
        {
          error: 'Invalid workspace data',
          details: validation.error.format()
        },
        400
      )
    }

    const workspaceData: CreateWorkspace = validation.data

    // Generate slug if not provided or validate provided slug
    let slug = workspaceData.slug
    if (!slug) {
      slug = generateSlugFromName(workspaceData.name)
    }

    // Check if slug is available
    const existingWorkspace = await prisma.workspace.findUnique({
      where: { slug },
      select: { id: true }
    })

    if (existingWorkspace) {
      logger.warn('Workspace slug already exists', { userId, slug })
      return createSuccessResponse(
        {
          error: 'Workspace slug already exists',
          slug,
          suggestions: [
            `${slug}-1`,
            `${slug}-2`,
            `${slug}-${Date.now().toString().slice(-4)}`
          ]
        },
        409
      )
    }

    logger.info('Creating new workspace', { userId, slug, name: workspaceData.name })

    // Create workspace and membership in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create the workspace
      const workspace = await tx.workspace.create({
        data: {
          name: workspaceData.name,
          slug,
          description: workspaceData.description,
          icon: workspaceData.icon,
          visibility: workspaceData.visibility,
          createdBy: userId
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
          updatedAt: true
        }
      })

      // Create the creator's membership
      await tx.workspaceMember.create({
        data: {
          workspaceId: workspace.id,
          userId,
          role: WorkspaceRole.ADMIN
        }
      })

      return workspace
    })

    logger.success('Workspace created successfully', {
      userId,
      workspaceId: result.id,
      workspaceSlug: result.slug,
      workspaceName: result.name
    })

    // Return the created workspace with additional metadata
    const responseData = {
      ...result,
      memberCount: 1,
      userRole: WorkspaceRole.ADMIN,
      isCreator: true,
      createdAt: result.createdAt.toISOString(),
      updatedAt: result.updatedAt.toISOString()
    }

    return createSuccessResponse(
      {
        message: 'Workspace created successfully',
        workspace: responseData
      },
      201
    )

  } catch (error) {
    return handleApiError(error, 'Failed to create workspace')
  }
}
