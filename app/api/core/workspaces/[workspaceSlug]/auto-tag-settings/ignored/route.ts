// @/app/api/core/workspaces/[workspaceSlug]/auto-tag-settings/ignored/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAuth, handleApiError } from '@/utils/api/auth-helpers'
import { requireWorkspaceAccess } from '@/utils/api/workspaces'
import { WorkspaceRole } from '@prisma/client'
import {
  getAutoTagSettings,
  addIgnoredDomain,
  removeIgnoredDomain,
  addIgnoredSubdomain,
  removeIgnoredSubdomain,
  validateAddIgnoredDomain,
  validateAddIgnoredSubdomain,
  canModifyAutoTagSettings,
} from '@/utils/api/auto-tags'

// =====================================
// Schemas
// =====================================

const AddIgnoredItemSchema = z.object({
  type: z.enum(['domain', 'subdomain']),
  value: z.string().min(1, 'Value is required'),
})

const RemoveIgnoredItemSchema = z.object({
  type: z.enum(['domain', 'subdomain']),
  value: z.string().min(1, 'Value is required'),
})

// =====================================
// GET - Get Ignored Domains and Subdomains
// =====================================

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('get ignored items')
    const { workspaceSlug } = await params
    const access = await requireWorkspaceAccess(workspaceSlug, userId)

    // Get settings
    const settings = await getAutoTagSettings(access.workspace.id)
    
    if (!settings) {
      // Return defaults if no settings exist
      return NextResponse.json({
        ignoredDomains: ["localhost", "127.0.0.1", "0.0.0.0"],
        ignoredSubdomains: [
          "www", "www2", "www3", 
          "cdn", "static", "assets", 
          "img", "images", "cache", 
          "media", "content", "ssl", 
          "secure"
        ],
        isDefault: true,
      })
    }

    return NextResponse.json({
      ignoredDomains: settings.ignoredDomains,
      ignoredSubdomains: settings.ignoredSubdomains,
      isDefault: false,
    })
  } catch (error) {
    return handleApiError(error, 'Failed to get ignored items')
  }
}

// =====================================
// POST - Add Ignored Domain or Subdomain
// =====================================

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('add ignored item')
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
    const { type, value } = AddIgnoredItemSchema.parse(body)

    // Get current settings
    const settings = await getAutoTagSettings(access.workspace.id)
    if (!settings) {
      return NextResponse.json(
        { error: 'Auto-tag settings not found. Please create settings first.' },
        { status: 404 }
      )
    }

    let updatedSettings
    
    if (type === 'domain') {
      // Validate domain
      const validation = validateAddIgnoredDomain(value, settings)
      if (!validation.success) {
        return NextResponse.json(
          { error: validation.error },
          { status: 400 }
        )
      }
      
      updatedSettings = await addIgnoredDomain(access.workspace.id, validation.data as string)
    } else {
      // Validate subdomain
      const validation = validateAddIgnoredSubdomain(value, settings)
      if (!validation.success) {
        return NextResponse.json(
          { error: validation.error },
          { status: 400 }
        )
      }
      
      updatedSettings = await addIgnoredSubdomain(access.workspace.id, validation.data as string)
    }

    return NextResponse.json({
      settings: updatedSettings,
      added: {
        type,
        value,
      },
      message: `Successfully added ${value} to ignored ${type}s`,
    })
  } catch (error) {
    return handleApiError(error, 'Failed to add ignored item')
  }
}

// =====================================
// DELETE - Remove Ignored Domain or Subdomain
// =====================================

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('remove ignored item')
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
    const { type, value } = RemoveIgnoredItemSchema.parse(body)

    // Get current settings
    const settings = await getAutoTagSettings(access.workspace.id)
    if (!settings) {
      return NextResponse.json(
        { error: 'Auto-tag settings not found' },
        { status: 404 }
      )
    }

    let updatedSettings
    
    if (type === 'domain') {
      updatedSettings = await removeIgnoredDomain(access.workspace.id, value)
    } else {
      updatedSettings = await removeIgnoredSubdomain(access.workspace.id, value)
    }

    return NextResponse.json({
      settings: updatedSettings,
      removed: {
        type,
        value,
      },
      message: `Successfully removed ${value} from ignored ${type}s`,
    })
  } catch (error) {
    return handleApiError(error, 'Failed to remove ignored item')
  }
}