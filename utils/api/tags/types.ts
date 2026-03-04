// @/utils/api/tags/types.ts
// Server-only types (includes Prisma)

import { Prisma } from '@prisma/client'

// =====================================
// Re-export Client-Safe Types
// =====================================

export {
  type LightweightTag,
  type LightweightTagListResponse,
  type TransformedTag,
  type TagListResponse,
  type TagsQuery,
  type TagListOptions,
  type TagsResponse,
  type TagLoadingStates,
  type TagEnhancement,
  type TagDetailQuery,
  isLightweightResponse
} from './client-types'

// =====================================
// Core Tag Types
// =====================================

export interface TagWithCounts {
  id: string
  slug: string
  name: string
  color: string
  position: number
  depth: number
  createdAt: Date
  updatedAt: Date
  isDefault: boolean
  isAutoCreated: boolean
  workspaceId: string
  parentId: string | null
  parent?: {
    id: string
    slug: string
    name: string
    color: string
    depth: number
  } | null
  parentRelations?: Array<{
    parent: {
      id: string
      slug: string
      name: string
      color: string
      depth: number
    }
  }> | null
  children?: Array<{
    id: string
    slug: string
    name: string
    color: string
    position: number
    depth: number
    _count?: { tagUsages?: number }
  }> | null
  tagUsages?: Array<{
    id: string
    entityType: string
    entityId: string
    createdAt: Date
  }> | null
  _count: {
    children: number
    tagUsages?: number
  }
}

export interface UpdatedTagWithCounts {
  id: string
  slug: string
  name: string
  color: string
  position: number
  depth: number
  createdAt: Date
  updatedAt: Date
  isDefault: boolean
  isAutoCreated: boolean
  workspaceId: string
  parentId: string | null
  parent?: {
    id: string
    slug: string
    name: string
    color: string
    depth: number
  } | null
  _count: {
    children: number
    tagUsages: number
  }
}

// =====================================
// Query Options
// =====================================

export interface TagQueryOptions {
  includeUsage?: boolean
  includeChildren?: boolean
  includeParent?: boolean
  usageEntityType?: string
}


// =====================================
// Response Types
// =====================================



// =====================================
// Operation Types
// =====================================

export interface TagReorderItem {
  id: string
  position: number
}

export interface TagBulkOperation {
  ids: string[]
  operation: 'delete' | 'move' | 'update'
  data?: Partial<{
    parentId: string | null
    color: string
    isDefault: boolean
  }>
}

// =====================================
// Prisma Helper Types
// =====================================

export type TagOrderBy = Prisma.TagOrderByWithRelationInput | Prisma.TagOrderByWithRelationInput[]

export interface TagWhereConditions {
  workspaceId: string
  parentId?: string | null
  depth?: number
}