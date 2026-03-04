// @/app/api/core/workspaces/[workspaceSlug]/auto-tag-settings/preview/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, handleApiError } from '@/utils/api/auth-helpers'
import { requireWorkspaceAccess } from '@/utils/api/workspaces'
import { previewAutoTags } from '@/utils/api/auto-tags'
import { logger } from '@/utils/logging/logger'
import { z } from 'zod'

const previewRequestSchema = z.object({
  url: z.string().url("Invalid URL format")
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('get auto-tag preview')
    const { workspaceSlug } = await params
    const access = await requireWorkspaceAccess(workspaceSlug, userId)

    logger.info('Auto-tag preview request received', { workspaceSlug, userId })

    // Parse and validate request body
    const body = await request.json()
    const validatedData = previewRequestSchema.parse(body)

    logger.info('Generating auto-tag preview', { 
      workspaceSlug, 
      url: validatedData.url 
    })

    // Generate auto-tag preview (without creating anything in the database)
    const preview = await previewAutoTags(access.workspace.id, validatedData.url)

    logger.success('Auto-tag preview generated successfully', {
      workspaceSlug,
      tagCount: preview.tags.length,
      newTagCount: preview.tags.filter(tag => tag.isNew).length
    })

    return NextResponse.json({ preview })

  } catch (error) {
    return handleApiError(error, 'auto-tag preview')
  }
}
