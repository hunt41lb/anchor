// @/app/api/core/workspaces/[workspaceSlug]/tags/[tagSlug]/auto-tag-rules/route.ts

import { NextRequest } from 'next/server'
import { WorkspaceRole } from '@prisma/client'
import {
  requireAuth,
  handleApiError
} from '@/utils/api/auth-helpers'
import {
  createSuccessResponse
} from '@/utils/api/request-helpers'
import {
  requireExtendedWorkspaceAccess
} from '@/utils/api/workspaces'
import {
  getTagBySlug,
  getTagAutoTagRules
} from '@/utils/api/tags'
import { logger } from '@/utils/logging/logger'

/**
 * GET /api/core/workspaces/[workspaceSlug]/tags/[tagSlug]/auto-tag-rules
 * Get AutoTagRules associated with a specific tag
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string; tagSlug: string }> }
) {
  try {
    const { userId } = await requireAuth('view tag auto-tag rules')
    const { workspaceSlug, tagSlug } = await params

    logger.info('Getting AutoTagRules for tag', {
      workspaceSlug,
      tagSlug,
      userId
    })

    // Require workspace access (READ permission)
    const { workspace } = await requireExtendedWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.READ
    )

    // Get tag to verify it exists
    const tag = await getTagBySlug(workspace.id, tagSlug, {
      includeChildren: false,
      includeParent: false,
      includeUsage: false
    })

    if (!tag) {
      logger.warn('Tag not found for AutoTagRules check', { workspaceSlug, tagSlug, userId })
      throw new Error('Tag not found')
    }

    // Get associated AutoTagRules
    const autoTagRules = await getTagAutoTagRules(tag.id, workspace.id)

    logger.success('Retrieved AutoTagRules for tag', {
      userId,
      workspaceId: workspace.id,
      workspaceSlug,
      tagId: tag.id,
      tagSlug,
      rulesCount: autoTagRules.length
    })

    return createSuccessResponse({
      tag: {
        id: tag.id,
        slug: tag.slug,
        name: tag.name,
      },
      autoTagRules,
      hasAutoTagRules: autoTagRules.length > 0,
    })

  } catch (error) {
    return handleApiError(error, 'Failed to get tag AutoTagRules')
  }
}
