// @/app/api/core/workspaces/[workspaceSlug]/auto-tag-settings/bulk/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAuth, handleApiError } from '@/utils/api/auth-helpers'
import { requireWorkspaceAccess } from '@/utils/api/workspaces'
import { WorkspaceRole } from '@prisma/client'
import {
  retagAllBookmarks,
  removeAllAutoTags,
  canBulkRetag,
  canRemoveAutoTags,
} from '@/utils/api/auto-tags'

// =====================================
// Schemas
// =====================================

const BulkOperationSchema = z.object({
  operation: z.enum(['retag_all', 'remove_all']),
})

// =====================================
// POST - Bulk Auto-Tag Operations
// =====================================

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('bulk auto-tag operation')
    const { workspaceSlug } = await params
    
    const body = await request.json()
    const { operation } = BulkOperationSchema.parse(body)

    // Determine required role based on operation
    const requiredRole = operation === 'retag_all' 
      ? WorkspaceRole.ADMIN 
      : WorkspaceRole.WRITE

    const access = await requireWorkspaceAccess(
      workspaceSlug,
      userId,
      requiredRole
    )

    // Check specific permissions
    if (operation === 'retag_all' && (!access.userRole || !canBulkRetag(access.userRole))) {
      return NextResponse.json(
        { error: 'You must be an admin to retag all bookmarks' },
        { status: 403 }
      )
    }

    if (operation === 'remove_all' && (!access.userRole || !canRemoveAutoTags(access.userRole))) {
      return NextResponse.json(
        { error: 'You need write permissions to remove auto-tags' },
        { status: 403 }
      )
    }

    let result
    
    switch (operation) {
      case 'retag_all':
        result = await retagAllBookmarks(access.workspace.id)
        return NextResponse.json({
          operation,
          success: true,
          result: {
            processed: result.processed,
            tagged: result.tagged,
            errors: result.errors,
            message: `Successfully processed ${result.processed} bookmarks, tagged ${result.tagged}`
          }
        })

      case 'remove_all':
        result = await removeAllAutoTags(access.workspace.id)
        return NextResponse.json({
          operation,
          success: true,
          result: {
            deletedTags: result.deletedTags,
            message: `Successfully removed ${result.deletedTags} auto-created tags`
          }
        })

      default:
        return NextResponse.json(
          { error: 'Invalid operation' },
          { status: 400 }
        )
    }
  } catch (error) {
    return handleApiError(error, 'Failed to perform bulk auto-tag operation')
  }
}