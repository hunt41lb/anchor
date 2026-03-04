// @/utils/api/tags/client-types.ts
// Client-safe types (no Prisma imports)

// =====================================
// Lightweight Types for Performance
// =====================================

// Minimal tag data for fast sidebar loading
export interface LightweightTag {
  id: string
  slug: string
  name: string
  color: string
  position: number
  depth: number
  isDefault: boolean
  // Only basic parent info for hierarchy display
  parent?: {
    id: string
    name: string
  } | null
  // Additional parents from TagRelationship (for multi-parent support)
  additionalParents?: Array<{
    id: string
    name: string
  }>
  // Indicates if this tag has children (for chevron display)
  hasChildren: boolean
}

// Response type for lightweight tag queries
export interface LightweightTagListResponse {
  tags: LightweightTag[]
  pagination: {
    total: number
    limit: number
    offset: number
    hasMore: boolean
    // Indicates if there are more tags beyond the limit
    hasMoreTags: boolean
  }
  meta: {
    workspaceId: string
    isLightweight: true
    // Total tag count for "View all X tags" display
    totalTagCount: number
  }
}

// Full tag data (existing structure)
export interface TransformedTag {
  id: string
  slug: string
  name: string
  color: string
  position: number
  depth: number
  isDefault: boolean
  isAutoCreated: boolean
  createdAt: string
  updatedAt: string
  parent?: {
    id: string
    slug: string
    name: string
    color: string
  } | null
  parentRelations?: Array<{
    parent: {
      id: string
      slug: string
      name: string
      color: string
    }
  }>
  children?: Array<{
    id: string
    slug: string
    name: string
    color: string
    position: number
    depth: number
    usageCount?: number
  }>
  usageCount?: number
  childrenCount: number
  usages?: Array<{
    id: string
    entityType: string
    entityId: string
    createdAt: string
  }>
  totalUsages?: number
}

export interface TagListResponse {
  tags: TransformedTag[]
  pagination: {
    total: number
    limit: number
    offset: number
    hasMore: boolean
  }
  meta: {
    workspaceId: string
    isLightweight: false
    filters: {
      parentId?: string
      depth?: number
      includeUsage?: boolean
    }
    ordering: {
      orderBy: string
      order: string
    }
  }
}

// =====================================
// Query Parameter Types (Client-Safe)
// =====================================

export interface TagsQuery {
  parentId?: string
  depth?: number
  includeUsage?: boolean
  orderBy?: 'position' | 'name' | 'createdAt' | 'usage'
  order?: 'asc' | 'desc'
  limit?: number
  offset?: number
  lightweight?: boolean
}

export interface TagListOptions {
  parentId?: string
  depth?: number
  includeUsage?: boolean
  orderBy?: 'position' | 'name' | 'createdAt' | 'usage'
  order?: 'asc' | 'desc'
  limit?: number
  offset?: number
  lightweight?: boolean
}

// =====================================
// Loading State Types
// =====================================

export interface TagLoadingStates {
  // Initial lightweight data loading
  isLoadingLightweight: boolean
  // Full data enhancement loading
  isLoadingFull: boolean
  // Usage counts loading (progressive enhancement)
  isLoadingUsage: boolean
  // Hierarchy/children loading
  isLoadingHierarchy: boolean
  // General error state
  error: Error | null
}

// Combined response type that can handle both lightweight and full responses
export type TagsResponse = LightweightTagListResponse | TagListResponse

// Type guard to check if response is lightweight
export function isLightweightResponse(response: TagsResponse): response is LightweightTagListResponse {
  return response.meta.isLightweight === true
}

// =====================================
// Progressive Enhancement Types
// =====================================

// For progressive loading of additional tag data
export interface TagEnhancement {
  tagId: string
  usageCount?: number
  childrenCount?: number
  children?: Array<{
    id: string
    slug: string
    name: string
    color: string
    position: number
    depth: number
    usageCount?: number
  }>
}

// =====================================
// Tag Detail Query Types
// =====================================

export interface TagDetailQuery {
  includeUsage?: boolean
  includeChildren?: boolean
  includeParent?: boolean
  usageEntityType?: string
}