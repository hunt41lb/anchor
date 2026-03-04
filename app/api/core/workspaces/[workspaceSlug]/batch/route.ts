// @/app/api/core/workspaces/[workspaceSlug]/batch/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAuth, handleApiError } from '@/utils/api/auth-helpers'
import { requireExtendedWorkspaceAccess } from '@/utils/api/workspaces'
import { getWorkspaceInvites } from '@/utils/api/invite-helpers'
import { validateQueryParams, createSuccessResponse } from '@/utils/api/request-helpers'
import { canPerformAction } from '@/schemas/workspace'
import { WorkspaceRole } from '@prisma/client'
import { logger } from '@/utils/logging/logger'

// =====================================
// Enhanced Query Parameter Validation (using existing helper pattern)
// =====================================

const BatchQuerySchema = z.object({
  include: z.string().optional().default('details,invites,members'),

  // ✅ Preset configurations for common use cases
  preset: z.enum(['minimal', 'overview', 'admin', 'settings', 'sidebar', 'header', 'navigation', 'memberList', 'invitePanel']).optional(),

  // ✅ Data freshness control
  maxAge: z.coerce.number().min(0).max(300).default(30).optional(), // seconds

  // ✅ Response optimization
  compress: z.coerce.boolean().default(true).optional(),

  // ✅ Future expansion options
  depth: z.enum(['minimal', 'standard', 'full']).default('standard').optional()
})

// ✅ Preset configurations to reduce client complexity
const INCLUDE_PRESETS = {
  minimal: ['details'],
  dashboard: ['details', 'members', 'permissions', 'stats'],
  admin: ['details', 'members', 'invites', 'permissions', 'stats', 'activity'],
  settings: ['details', 'permissions', 'integrations']
} as const

// Enhanced response interface with new data types
interface WorkspaceBatchResponse {
  workspace: {
    id: string
    slug: string
    name: string
    description: string | null
    icon: string | null
    visibility: 'PUBLIC' | 'PRIVATE'
    createdBy: string
    createdAt: string
    updatedAt: string
    userRole: WorkspaceRole
    isCreator: boolean
    memberCount: number
  }
  members?: Array<{
    id: string
    userId: string
    role: WorkspaceRole
    joinedAt: string
    user: {
      id: string
      name: string | null
      email: string | null
      image: string | null
    }
  }>
  invites?: Array<{
    id: string
    email: string
    role: WorkspaceRole
    createdAt: string
    expiresAt: string
    inviter: {
      id: string
      name: string | null
      email: string | null
    }
  }>
  permissions?: {
    canEdit: boolean
    canInvite: boolean
    canDelete: boolean
    canViewMembers: boolean
    canManageRoles: boolean
  }
  stats?: {
    totalMembers: number
    pendingInvites: number
    adminCount: number
    writeCount: number
    readCount: number
    recentActivity: number
  }
  // ✅ Additional data types
  activity?: Array<{
    id: string
    type: string
    createdAt: string
    user: {
      name: string | null
      image: string | null
    }
  }>
  settings?: {
    autoAcceptInvites: boolean
    allowPublicJoin: boolean
    requireApproval: boolean
  }
  // ✅ Performance metadata
  _meta?: {
    fetchTime: number
    cacheHit: boolean
    includedData: string[]
    optimizations: string[]
  }
}

// ✅ Request deduplication map (in-memory for this instance)
const requestCache = new Map<string, {
  data: WorkspaceBatchResponse,
  timestamp: number,
  promise?: Promise<WorkspaceBatchResponse>
}>()

// GET /api/core/workspaces/[workspaceSlug]/batch?include=details,invites,members&preset=overview
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceSlug: string }> }
) {
  const startTime = performance.now()
  const optimizations: string[] = []

  try {
    // 1. Authentication & Authorization (using existing utilities)
    const { userId } = await requireAuth('workspace batch data')
    const { workspaceSlug } = await params

    // ✅ Use existing validateQueryParams helper
    const query = validateQueryParams(request, BatchQuerySchema)
    let { include } = query
    const { preset, maxAge, depth } = query

    // ✅ Declare cacheMaxAge once at the top
    const cacheMaxAge = maxAge ?? 30 // Default to 30 seconds if undefined

    // Apply preset if specified
    if (preset && INCLUDE_PRESETS[preset as keyof typeof INCLUDE_PRESETS]) {
      include = INCLUDE_PRESETS[preset as keyof typeof INCLUDE_PRESETS].join(',')
      optimizations.push(`preset:${preset}`)
    }

    const includeOptions = include.split(',').map(opt => opt.trim())

    // ✅ Request deduplication for identical requests
    const cacheKey = `${workspaceSlug}:${userId}:${include}:${depth}`
    const cachedResult = requestCache.get(cacheKey)

    if (cachedResult && (Date.now() - cachedResult.timestamp) < (cacheMaxAge * 1000)) {
      optimizations.push('cache-hit')
      logger.info('Serving cached workspace batch data', {
        workspaceSlug,
        userId,
        cacheAge: `${Math.round((Date.now() - cachedResult.timestamp) / 1000)}s`
      })

      return createSuccessResponse({
        ...cachedResult.data,
        _meta: {
          ...cachedResult.data._meta,
          cacheHit: true,
          optimizations
        }
      })
    }

    // ✅ If there's a pending request for the same data, wait for it
    if (cachedResult?.promise) {
      optimizations.push('request-dedup')
      const result = await cachedResult.promise
      return createSuccessResponse({
        ...result,
        _meta: { ...result._meta, optimizations }
      })
    }

    logger.info('Workspace batch request started', {
      userId,
      workspaceSlug,
      include: includeOptions,
      preset,
      depth,
      requestId: `batch-${Date.now()}`
    })

    // Create a promise for this request and store it
    const requestPromise = processBatchRequest(workspaceSlug, userId, includeOptions, depth, optimizations, startTime)
    requestCache.set(cacheKey, {
      data: {} as WorkspaceBatchResponse,
      timestamp: Date.now(),
      promise: requestPromise
    })

    const result = await requestPromise

    // Cache the result
    requestCache.set(cacheKey, {
      data: result,
      timestamp: Date.now()
    })

    // ✅ Use existing createSuccessResponse helper with custom headers
    // Note: Next.js handles compression automatically, don't set Content-Encoding manually
    return NextResponse.json(
      {
        success: true,
        data: result,
        timestamp: new Date().toISOString()
      },
      {
        status: 200,
        headers: {
          'Cache-Control': `private, max-age=${cacheMaxAge}, stale-while-revalidate=${cacheMaxAge * 2}`,
          'ETag': `"${result.workspace.id}-${result.workspace.updatedAt}"`,
          'X-Response-Time': `${(performance.now() - startTime).toFixed(1)}ms`
        }
      }
    )

  } catch (error) {
    const duration = performance.now() - startTime
    logger.error('Workspace batch request failed', {
      error,
      duration: `${duration.toFixed(1)}ms`
    })

    return handleApiError(error, 'Failed to fetch workspace batch data')
  }
}

// ✅ Extracted processing logic for better organization and testability
async function processBatchRequest(
  workspaceSlug: string,
  userId: string,
  includeOptions: string[],
  depth: string | undefined,
  optimizations: string[],
  startTime: number
): Promise<WorkspaceBatchResponse> {

  // 2. Get workspace access with members if requested (single database call)
  const includeMembers = includeOptions.includes('members')
  const workspaceAccess = await requireExtendedWorkspaceAccess(
    workspaceSlug,
    userId,
    undefined, // No minimum role required for reading
    includeMembers
  )

  const { workspace, userRole, isCreator } = workspaceAccess

  // 3. Build response object efficiently
  const response: WorkspaceBatchResponse = {
    workspace: {
      id: workspace.id,
      slug: workspace.slug,
      name: workspace.name,
      description: workspace.description,
      icon: workspace.icon,
      visibility: workspace.visibility,
      createdBy: workspace.createdBy,
      createdAt: workspace.createdAt.toISOString(),
      updatedAt: workspace.updatedAt.toISOString(),
      userRole: userRole!,
      isCreator,
      memberCount: workspace._count?.members || 0
    }
  }

  // 4. ✅ OPTIMIZED: Parallel data fetching with better error handling
  const promises: Array<Promise<void>> = []

  // Members (if requested and not already included)
  if (includeOptions.includes('members') && workspace.members) {
    response.members = workspace.members.map(member => ({
      id: member.id,
      userId: member.userId,
      role: member.role,
      joinedAt: member.joinedAt.toISOString(),
      user: {
        id: member.user.id,
        name: member.user.name,
        email: member.user.email,
        image: member.user.image
      }
    }))
    optimizations.push('members-included')
  }

  // Invites (if requested and user has permission)
  if (includeOptions.includes('invites') && canPerformAction(userRole!, WorkspaceRole.WRITE)) {
    promises.push(
      getWorkspaceInvites(workspace.id, false).then(invites => {
        response.invites = invites.map(invite => ({
          id: invite.id,
          email: invite.email,
          role: invite.role,
          createdAt: invite.createdAt.toISOString(),
          expiresAt: invite.expiresAt.toISOString(),
          inviter: invite.inviter
        }))
        optimizations.push('invites-fetched')
      }).catch(error => {
        logger.error('Failed to fetch workspace invites in batch', {
          workspaceId: workspace.id,
          error
        })
        response.invites = [] // Graceful fallback
      })
    )
  }

  // Permissions (if requested)
  if (includeOptions.includes('permissions')) {
    response.permissions = {
      canEdit: canPerformAction(userRole!, WorkspaceRole.ADMIN),
      canInvite: canPerformAction(userRole!, WorkspaceRole.WRITE),
      canDelete: isCreator,
      canViewMembers: true,
      canManageRoles: canPerformAction(userRole!, WorkspaceRole.ADMIN)
    }
  }

  // ✅ Activity data (if requested)
  if (includeOptions.includes('activity')) {
    promises.push(
      fetchWorkspaceActivity(workspace.id).then(activity => {
        response.activity = activity
        optimizations.push('activity-fetched')
      }).catch(() => {
        response.activity = [] // Graceful fallback
      })
    )
  }

  // ✅ Settings data (if requested and user has permission)
  if (includeOptions.includes('settings') && canPerformAction(userRole!, WorkspaceRole.ADMIN)) {
    promises.push(
      fetchWorkspaceSettings(workspace.id).then(settings => {
        response.settings = settings
        optimizations.push('settings-fetched')
      }).catch(() => {
        response.settings = {
          autoAcceptInvites: false,
          allowPublicJoin: false,
          requireApproval: true
        } // Default fallback
      })
    )
  }

  // Stats (if requested)
  if (includeOptions.includes('stats') && response.members) {
    const stats = {
      totalMembers: response.members.length,
      pendingInvites: 0, // Will be updated after invites are fetched
      adminCount: response.members.filter(m => m.role === WorkspaceRole.ADMIN).length,
      writeCount: response.members.filter(m => m.role === WorkspaceRole.WRITE).length,
      readCount: response.members.filter(m => m.role === WorkspaceRole.READ).length,
      recentActivity: 0 // Will be updated if activity is fetched
    }
    response.stats = stats
    optimizations.push('stats-calculated')
  }

  // 5. Wait for all parallel operations to complete
  await Promise.allSettled(promises)

  // Update cross-dependent stats
  if (response.stats) {
    if (response.invites) {
      response.stats.pendingInvites = response.invites.length
    }
    if (response.activity) {
      response.stats.recentActivity = response.activity.length
    }
  }

  const duration = performance.now() - startTime

  // ✅ Add performance metadata
  response._meta = {
    fetchTime: Math.round(duration),
    cacheHit: false,
    includedData: Object.keys(response).filter(key => key !== 'workspace' && key !== '_meta'),
    optimizations
  }

  logger.success('Workspace batch request completed', {
    userId,
    workspaceSlug,
    duration: `${duration.toFixed(1)}ms`,
    includedData: response._meta.includedData,
    memberCount: response.members?.length || 0,
    inviteCount: response.invites?.length || 0,
    optimizations
  })

  return response
}

// ✅ Helper functions for additional data types
async function fetchWorkspaceActivity(workspaceId: string) {
  // This would fetch recent workspace activity
  // For now, return empty array - implement based on activity tracking
  // Note: workspaceId would be used in actual implementation
  console.log(`TODO: Implement activity fetching for workspace ${workspaceId}`)
  return []
}

async function fetchWorkspaceSettings(workspaceId: string) {
  // This would fetch workspace settings from settings table
  // For now, return defaults
  // Note: workspaceId would be used in actual implementation
  console.log(`TODO: Implement settings fetching for workspace ${workspaceId}`)
  return {
    autoAcceptInvites: false,
    allowPublicJoin: false,
    requireApproval: true
  }
}

// ✅ Cleanup function to prevent memory leaks
setInterval(() => {
  const fiveMinutesAgo = Date.now() - (5 * 60 * 1000)
  for (const [key, value] of requestCache.entries()) {
    if (value.timestamp < fiveMinutesAgo) {
      requestCache.delete(key)
    }
  }
}, 60000) // Clean up every minute
