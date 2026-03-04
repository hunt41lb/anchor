// @/utils/api/workspaces/workspace-listing-helpers.ts

import { prisma } from '@/lib/prisma'
import { WorkspaceRole } from '@prisma/client'
import { logger } from '@/utils/logging/logger'

// =====================================
// Types for Workspace Listing
// =====================================

export interface WorkspaceListItem {
  id: string
  slug: string
  name: string
  description: string | null
  icon: string | null
  visibility: 'PUBLIC' | 'PRIVATE'
  createdBy: string
  createdAt: string
  updatedAt: string
  memberCount: number
  userRole: WorkspaceRole
  isCreator: boolean
  archivedAt?: string | null // Only for archived workspaces
  deletedAt?: string | null   // Only for archived workspaces
}

export type WorkspaceStatus = 'active' | 'archived' | 'all'

// Prisma result types for type safety
interface BaseWorkspaceData {
  id: string
  slug: string
  name: string
  description: string | null
  icon: string | null
  visibility: 'PUBLIC' | 'PRIVATE'
  createdBy: string
  createdAt: Date
  updatedAt: Date
  _count: {
    members: number
  }
}

// Type aliases for different workspace query results
type OwnedWorkspaceData = BaseWorkspaceData // Owned workspaces don't have members array

type MemberWorkspaceData = BaseWorkspaceData & {
  members: Array<{
    role: WorkspaceRole
  }>
}

type ArchivedWorkspaceData = BaseWorkspaceData & {
  archivedAt: Date | null
  deletedAt: Date | null
  members: Array<{
    role: WorkspaceRole
  }>
}

// =====================================
// Core Listing Functions
// =====================================

/**
 * Get active workspaces for a user (optimized with parallel queries)
 */
export async function getActiveWorkspaces(userId: string): Promise<WorkspaceListItem[]> {
  logger.info('Fetching active workspaces', { userId })

  // OPTIMIZATION: Use Promise.all to run queries in parallel
  const [ownedWorkspaces, memberWorkspaces] = await Promise.all([
    // Query 1: Workspaces user created (uses createdBy index)
    prisma.workspace.findMany({
      where: {
        createdBy: userId,
        archivedAt: null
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
        _count: {
          select: { members: true }
        }
      }
    }),

    // Query 2: Workspaces user is a member of (uses userId index)
    prisma.workspace.findMany({
      where: {
        archivedAt: null,
        members: {
          some: { userId }
        },
        // IMPORTANT: Exclude workspaces they created (avoid duplicates)
        NOT: { createdBy: userId }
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
          where: { userId },
          select: { role: true }
        },
        _count: {
          select: { members: true }
        }
      }
    })
  ])

  // Transform and combine results
  const transformedOwned = ownedWorkspaces.map(workspace => transformOwnedWorkspace(workspace))
  const transformedMember = memberWorkspaces.map(workspace => transformMemberWorkspace(workspace))

  // Combine and sort by updatedAt (most recent first)
  const allWorkspaces = [...transformedOwned, ...transformedMember]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())

  logger.success('Active workspaces fetched successfully', {
    userId,
    ownedCount: transformedOwned.length,
    memberCount: transformedMember.length,
    totalCount: allWorkspaces.length
  })

  return allWorkspaces
}

/**
 * Get archived workspaces for a user
 */
export async function getArchivedWorkspaces(userId: string): Promise<WorkspaceListItem[]> {
  logger.info('Fetching archived workspaces', { userId })

  const archivedWorkspaces = await prisma.workspace.findMany({
    where: {
      archivedAt: { not: null }, // Only archived workspaces
      OR: [
        { createdBy: userId }, // User is creator
        {
          members: {
            some: { userId } // User is a member
          }
        }
      ]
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
      archivedAt: true,
      deletedAt: true,
      members: {
        where: { userId },
        select: { role: true }
      },
      _count: {
        select: { members: true }
      }
    },
    orderBy: { archivedAt: 'desc' }
  })

  const transformedWorkspaces = archivedWorkspaces.map(workspace => {
    const isCreator = workspace.createdBy === userId
    const transformed = transformArchivedWorkspace(workspace, isCreator)
    return transformed
  })

  logger.success('Archived workspaces fetched successfully', {
    userId,
    workspaceCount: transformedWorkspaces.length
  })

  return transformedWorkspaces
}

/**
 * Get workspaces by status (active, archived, or all)
 */
export async function getWorkspacesByStatus(userId: string, status: WorkspaceStatus): Promise<WorkspaceListItem[]> {
  switch (status) {
    case 'active':
      return getActiveWorkspaces(userId)

    case 'archived':
      return getArchivedWorkspaces(userId)

    case 'all':
      // For 'all', we need to fetch both and combine
      const [active, archived] = await Promise.all([
        getActiveWorkspaces(userId),
        getArchivedWorkspaces(userId)
      ])

      // Combine and sort by updatedAt, then by archivedAt for archived items
      return [...active, ...archived].sort((a, b) => {
        // Prioritize active workspaces, then sort by most recent update
        if (a.archivedAt && !b.archivedAt) return 1
        if (!a.archivedAt && b.archivedAt) return -1
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      })

    default:
      throw new Error(`Invalid workspace status: ${status}`)
  }
}

// =====================================
// Helper Functions
// =====================================

/**
 * Transform owned workspace data into standardized list item
 */
function transformOwnedWorkspace(workspace: OwnedWorkspaceData): WorkspaceListItem {
  return {
    id: workspace.id,
    slug: workspace.slug,
    name: workspace.name,
    description: workspace.description,
    icon: workspace.icon,
    visibility: workspace.visibility,
    createdBy: workspace.createdBy,
    createdAt: workspace.createdAt.toISOString(),
    updatedAt: workspace.updatedAt.toISOString(),
    memberCount: workspace._count.members,
    userRole: WorkspaceRole.ADMIN, // Creator is always admin
    isCreator: true
  }
}

/**
 * Transform member workspace data into standardized list item
 */
function transformMemberWorkspace(workspace: MemberWorkspaceData): WorkspaceListItem {
  return {
    id: workspace.id,
    slug: workspace.slug,
    name: workspace.name,
    description: workspace.description,
    icon: workspace.icon,
    visibility: workspace.visibility,
    createdBy: workspace.createdBy,
    createdAt: workspace.createdAt.toISOString(),
    updatedAt: workspace.updatedAt.toISOString(),
    memberCount: workspace._count.members,
    userRole: workspace.members[0]?.role || WorkspaceRole.READ,
    isCreator: false
  }
}

/**
 * Transform archived workspace data into standardized list item
 */
function transformArchivedWorkspace(workspace: ArchivedWorkspaceData, isCreator: boolean): WorkspaceListItem {
  return {
    id: workspace.id,
    slug: workspace.slug,
    name: workspace.name,
    description: workspace.description,
    icon: workspace.icon,
    visibility: workspace.visibility,
    createdBy: workspace.createdBy,
    createdAt: workspace.createdAt.toISOString(),
    updatedAt: workspace.updatedAt.toISOString(),
    memberCount: workspace._count.members,
    userRole: isCreator ? WorkspaceRole.ADMIN : workspace.members[0]?.role || WorkspaceRole.READ,
    isCreator,
    archivedAt: workspace.archivedAt?.toISOString() || null,
    deletedAt: workspace.deletedAt?.toISOString() || null
  }
}

/**
 * Validate workspace status parameter
 */
export function isValidWorkspaceStatus(status: string): status is WorkspaceStatus {
  return ['active', 'archived', 'all'].includes(status)
}

/**
 * Get default workspace status
 */
export function getDefaultWorkspaceStatus(): WorkspaceStatus {
  return 'active'
}
