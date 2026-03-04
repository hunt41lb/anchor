// @/utils/api/bookmarks/validators.ts

import { prisma } from '@/lib/prisma'
import { logger } from '@/utils/logging/logger'
import { ApiErrors } from '@/utils/api/auth-helpers'
import { WorkspaceRole } from '@prisma/client'
import type { WorkspaceAccess } from '@/utils/api/workspaces/workspace-access-helpers'

// =====================================
// Bookmark Validation Functions
// =====================================

/**
 * Validate bookmark ownership
 */
export async function validateBookmarkOwnership(
  bookmarkId: string,
  workspaceId: string,
  userId: string
): Promise<boolean> {
  try {
    const bookmark = await prisma.bookmark.findFirst({
      where: {
        id: bookmarkId,
        workspaceId,
        createdById: userId
      }
    })

    return !!bookmark
  } catch (error) {
    logger.error('Failed to validate bookmark ownership', { 
      bookmarkId, 
      workspaceId, 
      userId, 
      error 
    })
    return false
  }
}

/**
 * Validate bookmark permissions
 */
export async function validateBookmarkPermissions(
  bookmarkId: string,
  workspaceId: string,
  access: WorkspaceAccess,
  operation: 'view' | 'edit' | 'delete'
): Promise<void> {
  // Check if bookmark exists in workspace
  const bookmark = await prisma.bookmark.findFirst({
    where: {
      id: bookmarkId,
      workspaceId
    },
    select: {
      id: true,
      createdById: true
    }
  })

  if (!bookmark) {
    throw ApiErrors.notFound('Bookmark')
  }

  // Check permissions based on operation
  switch (operation) {
    case 'view':
      // Any workspace member can view bookmarks
      if (!access.hasAccess) {
        throw ApiErrors.forbidden('view bookmarks')
      }
      break

    case 'edit':
      // Need WRITE permission or be the creator
      if (!access.userRole || 
          (access.userRole === WorkspaceRole.READ && bookmark.createdById !== access.workspace.createdBy)) {
        throw ApiErrors.forbidden('edit bookmark')
      }
      break

    case 'delete':
      // Need ADMIN permission or be the creator
      if (!access.userRole || 
          (access.userRole !== WorkspaceRole.ADMIN && bookmark.createdById !== access.workspace.createdBy)) {
        throw ApiErrors.forbidden('delete bookmark')
      }
      break
  }
}

/**
 * Validate tags belong to workspace
 */
export async function validateTagsBelongToWorkspace(
  tagIds: string[],
  workspaceId: string
): Promise<void> {
  if (!tagIds || tagIds.length === 0) {
    return
  }

  const tags = await prisma.tag.findMany({
    where: {
      id: { in: tagIds },
      workspaceId
    },
    select: { id: true }
  })

  if (tags.length !== tagIds.length) {
    const foundIds = tags.map(t => t.id)
    const missingIds = tagIds.filter(id => !foundIds.includes(id))
    
    logger.warn('Invalid tags for workspace', { 
      workspaceId, 
      missingIds 
    })
    
    throw ApiErrors.validation('One or more tags do not belong to this workspace')
  }
}

/**
 * Validate bulk bookmark operation
 */
export async function validateBulkBookmarkOperation(
  bookmarkIds: string[],
  workspaceId: string,
  access: WorkspaceAccess,
  operation: 'archive' | 'delete' | 'tag'
): Promise<string[]> {
  // Check if user has necessary permissions
  if (!access.userRole) {
    throw ApiErrors.forbidden(`${operation} bookmarks`)
  }

  if (operation === 'delete' && access.userRole !== WorkspaceRole.ADMIN) {
    throw ApiErrors.forbidden('delete bookmarks')
  }

  if ((operation === 'archive' || operation === 'tag') && 
      access.userRole === WorkspaceRole.READ) {
    throw ApiErrors.forbidden(`${operation} bookmarks`)
  }

  // Verify all bookmarks exist and belong to workspace
  const bookmarks = await prisma.bookmark.findMany({
    where: {
      id: { in: bookmarkIds },
      workspaceId
    },
    select: { id: true }
  })

  const validIds = bookmarks.map(b => b.id)
  const invalidIds = bookmarkIds.filter(id => !validIds.includes(id))

  if (invalidIds.length > 0) {
    logger.warn('Invalid bookmark IDs for bulk operation', { 
      workspaceId, 
      operation,
      invalidIds 
    })
  }

  return validIds
}

/**
 * Validate bookmark URL format
 */
export function validateBookmarkUrl(url: string): void {
  try {
    const urlObj = new URL(url)
    
    // Check for supported protocols
    const supportedProtocols = ['http:', 'https:', 'file:']
    if (!supportedProtocols.includes(urlObj.protocol)) {
      throw ApiErrors.validation('URL protocol not supported. Use http, https, or file URLs.')
    }
    
    // Basic validation passed
  } catch (error) {
    if (error instanceof TypeError) {
      throw ApiErrors.validation('Invalid URL format')
    }
    throw error
  }
}

/**
 * Check if bookmark can be created (duplicate check)
 */
export async function canCreateBookmark(
  url: string,
  workspaceId: string
): Promise<{ canCreate: boolean; existingId?: string }> {
  const existing = await prisma.bookmark.findFirst({
    where: {
      url,
      workspaceId,
      archivedAt: null
    },
    select: { id: true }
  })

  if (existing) {
    return {
      canCreate: false,
      existingId: existing.id
    }
  }

  return { canCreate: true }
}

/**
 * Validate bookmark limits for workspace
 */
export async function validateBookmarkLimits(
  workspaceId: string,
  additionalCount: number = 1
): Promise<void> {
  const MAX_BOOKMARKS_PER_WORKSPACE = 10000 // Configurable limit

  const currentCount = await prisma.bookmark.count({
    where: {
      workspaceId,
      archivedAt: null
    }
  })

  if (currentCount + additionalCount > MAX_BOOKMARKS_PER_WORKSPACE) {
    throw ApiErrors.validation(
      `Workspace bookmark limit reached (${MAX_BOOKMARKS_PER_WORKSPACE} bookmarks)`
    )
  }
}

/**
 * Validate bookmark import data
 */
export interface BookmarkImportData {
  url: string
  title?: string
  description?: string
  tags?: string[]
}

export function validateBookmarkImportData(
  data: BookmarkImportData[]
): { valid: BookmarkImportData[]; invalid: Array<{ data: BookmarkImportData; error: string }> } {
  const valid: BookmarkImportData[] = []
  const invalid: Array<{ data: BookmarkImportData; error: string }> = []

  for (const item of data) {
    try {
      // Validate URL
      validateBookmarkUrl(item.url)
      
      // Validate title length if provided
      if (item.title && item.title.length > 500) {
        throw new Error('Title exceeds maximum length of 500 characters')
      }
      
      // Validate description length if provided
      if (item.description && item.description.length > 5000) {
        throw new Error('Description exceeds maximum length of 5000 characters')
      }
      
      valid.push(item)
    } catch (error) {
      invalid.push({
        data: item,
        error: error instanceof Error ? error.message : 'Unknown validation error'
      })
    }
  }

  return { valid, invalid }
}