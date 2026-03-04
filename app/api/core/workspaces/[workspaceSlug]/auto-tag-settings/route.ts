// @/app/api/core/workspaces/[workspaceSlug]/auto-tag-settings/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, handleApiError } from '@/utils/api/auth-helpers'
import { requireWorkspaceAccess } from '@/utils/api/workspaces'
import { WorkspaceRole } from '@prisma/client'
import {
  getAutoTagSettings,
  createAutoTagSettings,
  updateAutoTagSettings,
  deleteAutoTagSettings,
  getAutoTagStats,
  validateCreateAutoTagSettings,
  validateUpdateAutoTagSettings,
  canModifyAutoTagSettings,
} from '@/utils/api/auto-tags'
import type { CreateAutoTagSettings, UpdateAutoTagSettings } from '@/schemas/auto-tag-settings'

// =====================================
// GET - Get Auto-Tag Settings
// =====================================

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('get auto-tag settings')
    const { workspaceSlug } = await params
    const access = await requireWorkspaceAccess(workspaceSlug, userId)

    // Get settings (will be null if not created yet)
    const settings = await getAutoTagSettings(access.workspace.id)

    // Check if we should include stats
    const url = new URL(request.url)
    const includeStats = url.searchParams.get('includeStats') === 'true'

    let stats = null
    if (includeStats) {
      stats = await getAutoTagStats(access.workspace.id)
    }

    // Return default settings if none exist
    if (!settings) {
      return NextResponse.json({
        settings: {
          workspaceId: access.workspace.id,
          enabled: true,
          autoCreateDomainTags: true,
          autoCreateSubdomainTags: true,
          enableAutoHierarchy: true,
          enableCrossTagHierarchy: true,
          ignoredDomains: ["localhost", "127.0.0.1", "0.0.0.0"],
          ignoredSubdomains: [
            "www", "www2", "www3", 
            "cdn", "static", "assets", 
            "img", "images", "cache", 
            "media", "content", "ssl", 
            "secure"
          ],
        },
        isDefault: true,
        stats,
      })
    }

    return NextResponse.json({
      settings,
      isDefault: false,
      stats,
    })
  } catch (error) {
    return handleApiError(error, 'Failed to get auto-tag settings')
  }
}

// =====================================
// POST - Create Auto-Tag Settings
// =====================================

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('create auto-tag settings')
    const { workspaceSlug } = await params
    const access = await requireWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.ADMIN
    )

    // Check permission
    if (!access.userRole || !canModifyAutoTagSettings(access.userRole)) {
      return NextResponse.json(
        { error: 'You must be an admin to modify auto-tag settings' },
        { status: 403 }
      )
    }

    // Check if settings already exist
    const existingSettings = await getAutoTagSettings(access.workspace.id)
    if (existingSettings) {
      return NextResponse.json(
        { error: 'Auto-tag settings already exist for this workspace' },
        { status: 409 }
      )
    }

    const body = await request.json()
    
    // Validate input
    const validation = validateCreateAutoTagSettings(body)
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      )
    }

    // Create settings
    const settings = await createAutoTagSettings(
      access.workspace.id,
      validation.data as CreateAutoTagSettings
    )

    return NextResponse.json({
      settings,
      message: 'Auto-tag settings created successfully',
    }, { status: 201 })
  } catch (error) {
    return handleApiError(error, 'Failed to create auto-tag settings')
  }
}

// =====================================
// PUT - Update Auto-Tag Settings
// =====================================

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('update auto-tag settings')
    const { workspaceSlug } = await params
    const access = await requireWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.ADMIN
    )

    // Check permission
    if (!access.userRole || !canModifyAutoTagSettings(access.userRole)) {
      return NextResponse.json(
        { error: 'You must be an admin to modify auto-tag settings' },
        { status: 403 }
      )
    }

    const body = await request.json()
    
    // Validate input
    const validation = validateUpdateAutoTagSettings(body)
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      )
    }

    // Check if settings exist, create if not
    const existingSettings = await getAutoTagSettings(access.workspace.id)
    
    let settings
    if (!existingSettings) {
      // Create with the provided values
      settings = await createAutoTagSettings(
        access.workspace.id,
        validation.data as CreateAutoTagSettings
      )
    } else {
      // Update existing
      settings = await updateAutoTagSettings(
        access.workspace.id,
        validation.data as UpdateAutoTagSettings
      )
    }

    return NextResponse.json({
      settings,
      message: 'Auto-tag settings updated successfully',
    })
  } catch (error) {
    return handleApiError(error, 'Failed to update auto-tag settings')
  }
}

// =====================================
// DELETE - Delete Auto-Tag Settings
// =====================================

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('delete auto-tag settings')
    const { workspaceSlug } = await params
    const access = await requireWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.ADMIN
    )

    // Check permission
    if (!access.userRole || !canModifyAutoTagSettings(access.userRole)) {
      return NextResponse.json(
        { error: 'You must be an admin to delete auto-tag settings' },
        { status: 403 }
      )
    }

    // Check if settings exist
    const existingSettings = await getAutoTagSettings(access.workspace.id)
    if (!existingSettings) {
      return NextResponse.json(
        { error: 'No auto-tag settings found for this workspace' },
        { status: 404 }
      )
    }

    // Delete settings
    await deleteAutoTagSettings(access.workspace.id)

    return NextResponse.json({
      message: 'Auto-tag settings deleted successfully',
      deleted: true,
    })
  } catch (error) {
    return handleApiError(error, 'Failed to delete auto-tag settings')
  }
}