// @/utils/api/bookmarks/types.ts

import { Bookmark, BookmarkTag, Tag } from '@prisma/client'

// =====================================
// Bookmark API Types
// =====================================

/**
 * Bookmark with basic relations
 */
export interface BookmarkWithRelations extends Bookmark {
  tags: Array<{
    tag: Tag
  }>
}

/**
 * Bookmark with full tag details
 */
export interface BookmarkWithTags extends Bookmark {
  tags: BookmarkTag[]
  _count?: {
    tags: number
  }
}

/**
 * Extended bookmark with creator info
 */
export interface ExtendedBookmark extends BookmarkWithRelations {
  createdBy: {
    id: string
    name: string | null
    email: string | null
    image: string | null
  }
}

/**
 * Bookmark list response format
 */
export interface BookmarkListResponse {
  bookmarks: BookmarkWithRelations[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
}

/**
 * Bookmark filter options
 */
export interface BookmarkFilters {
  search?: string
  tagIds?: string[]
  domains?: string[]
  isLocal?: boolean
  reachable?: boolean
  isArchived?: boolean
  isQuickAccess?: boolean
  createdAfter?: Date
  createdBefore?: Date
}

/**
 * Bookmark sort options
 */
export type BookmarkSortBy = 'createdAt' | 'updatedAt' | 'title' | 'domain'
export type BookmarkSortOrder = 'asc' | 'desc'

export interface BookmarkSortOptions {
  sortBy?: BookmarkSortBy
  sortOrder?: BookmarkSortOrder
}

/**
 * Pagination options
 */
export interface PaginationOptions {
  page?: number
  pageSize?: number
}

/**
 * Bookmark creation data
 */
export interface CreateBookmarkData {
  url: string
  title: string
  description?: string | null
  domain: string
  subdomain?: string | null
  fullDomain: string
  favicon?: string | null
  customIcon?: string | null
  customFaviconUrl?: string | null
  isCustomIcon?: boolean
  metadata?: Record<string, unknown>
  isLocal?: boolean
  ipAddress?: string | null
  privateUrl?: string | null
  publicUrl?: string | null
  reachable?: boolean | null
  workspaceId: string
  createdById: string
  tagIds?: string[]
}

/**
 * Bookmark update data
 */
export interface UpdateBookmarkData {
  url?: string
  title?: string
  description?: string | null
  domain?: string
  subdomain?: string | null
  fullDomain?: string
  favicon?: string | null
  customIcon?: string | null
  customFaviconUrl?: string | null
  isCustomIcon?: boolean
  isLocal?: boolean
  metadata?: Record<string, unknown>
  ipAddress?: string | null
  privateUrl?: string | null
  publicUrl?: string | null
  reachable?: boolean | null
  archivedAt?: Date | null
}

/**
 * Bulk operation result
 */
export interface BulkOperationResult {
  success: number
  failed: number
  errors: Array<{
    id?: string
    url?: string
    error: string
  }>
}

/**
 * Tag assignment operation
 */
export interface TagAssignmentOperation {
  bookmarkIds: string[]
  tagIds: string[]
  operation: 'add' | 'remove' | 'replace'
}

/**
 * Bookmark stats
 */
export interface BookmarkStats {
  total: number
  archived: number
  byDomain: Record<string, number>
  byTag: Record<string, number>
  reachable: number
  unreachable: number
  local: number
}