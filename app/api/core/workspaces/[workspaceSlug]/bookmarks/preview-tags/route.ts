// @/app/api/core/workspaces/[workspaceSlug]/bookmarks/preview-tags/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAuth, handleApiError } from '@/utils/api/auth-helpers'
import { requireWorkspaceAccess } from '@/utils/api/workspaces'
import { previewAutoTags } from '@/utils/api/auto-tags'

// =====================================
// Schema
// =====================================

const PreviewAutoTagsSchema = z.object({
  url: z.string().url('Invalid URL format'),
})

// =====================================
// POST - Preview Auto-Tags for a URL
// =====================================

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('preview auto-tags')
    const { workspaceSlug } = await params
    const access = await requireWorkspaceAccess(workspaceSlug, userId)

    const body = await request.json()
    const { url } = PreviewAutoTagsSchema.parse(body)

    // Preview tags that would be created
    const preview = await previewAutoTags(access.workspace.id, url)

    return NextResponse.json({
      url,
      preview: {
        tags: preview.tags,
        errors: preview.errors,
        summary: {
          totalTags: preview.tags.length,
          newTags: preview.tags.filter(t => t.isNew).length,
          existingTags: preview.tags.filter(t => !t.isNew).length,
        }
      }
    })
  } catch (error) {
    return handleApiError(error, 'Failed to preview auto-tags')
  }
}