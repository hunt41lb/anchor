// @/utils/api/auto-tags/types.ts

import type { Tag, AutoTagSettings, Bookmark } from "@prisma/client";

// =====================================
// Auto-Tag Types
// =====================================

/**
 * Result of auto-tagging a bookmark
 */
export interface AutoTagResult {
  tags: Tag[];
  createdTags: Tag[];
  existingTags: Tag[];
  errors: string[];
}

/**
 * Options for auto-tagging
 */
export interface AutoTagOptions {
  workspaceId: string;
  url: string;
  skipAutoTagging?: boolean;
  settings?: AutoTagSettings | null;
}

/**
 * Tag to be created
 */
export interface TagToCreate {
  name: string;
  slug: string;
  color: string;
  parentId?: string | null;
  isAutoCreated: boolean;
  depth: number;
}

/**
 * Preview of tags that would be created
 */
export interface AutoTagPreview {
  tags: Array<{
    name: string;
    slug: string;
    color: string;
    isNew: boolean;
    parentTag?: string;
  }>;
  errors: string[];
}

/**
 * Auto-tag statistics
 */
export interface AutoTagStats {
  totalAutoTags: number;
  totalBookmarksWithAutoTags: number;
  mostUsedAutoTags: Array<{
    id: string;
    name: string;
    slug: string;
    color: string;
    autoTagCount: number;
  }>;
  recentAutoTags: Array<{
    id: string;
    name: string;
    slug: string;
    color: string;
    createdAt: Date;
  }>;
}

/**
 * Result of bulk re-tagging operation
 */
export interface BulkRetagResult {
  processed: number;
  tagged: number;
  errors: string[];
}

/**
 * Result of removing all auto-tags
 */
export interface RemoveAutoTagsResult {
  deletedTags: number;
}

// =====================================
// Settings Types
// =====================================

/**
 * Auto-tag settings with workspace
 */
export interface AutoTagSettingsWithWorkspace extends AutoTagSettings {
  workspace: {
    id: string;
    name: string;
    slug: string;
  };
}

/**
 * Domain analysis result
 */
export interface DomainAnalysis {
  domain: string;
  subdomain: string | null;
  fullDomain: string;
  suggestedTags: Array<{
    name: string;
    type: "domain" | "subdomain" | "cross-domain";
    color: string;
  }>;
  isIgnored: boolean;
  ignoredReason?: string;
}

// =====================================
// API Response Types
// =====================================

/**
 * Auto-tag settings API response
 */
export interface AutoTagSettingsResponse {
  settings: AutoTagSettings;
  stats?: AutoTagStats;
}

/**
 * Auto-tag preview API response
 */
export interface AutoTagPreviewResponse {
  preview: AutoTagPreview;
  settings: Partial<AutoTagSettings>;
}

/**
 * Bulk operation API response
 */
export interface BulkOperationResponse {
  success: boolean;
  message: string;
  result?: BulkRetagResult | RemoveAutoTagsResult;
  error?: string;
}

// =====================================
// UI Types
// =====================================

/**
 * Auto-tag settings form data
 */
export interface AutoTagSettingsFormData {
  enabled: boolean;
  autoCreateDomainTags: boolean;
  autoCreateSubdomainTags: boolean;
  enableAutoHierarchy: boolean;
  enableCrossTagHierarchy: boolean;
  ignoredDomains: string[];
  ignoredSubdomains: string[];
}

/**
 * Tag preview item for UI display
 */
export interface TagPreviewItem {
  id: string;
  name: string;
  color: string;
  type: "domain" | "subdomain" | "cross-domain";
  isNew: boolean;
  parentName?: string;
  iconHint?: string; // For showing brand icons
}

/**
 * Ignored item for UI list
 */
export interface IgnoredItem {
  value: string;
  type: "domain" | "subdomain";
  isDefault: boolean;
  usageCount?: number;
}

// =====================================
// Hook Types
// =====================================

/**
 * Auto-tag settings hook state
 */
export interface AutoTagSettingsState {
  settings: AutoTagSettings | null;
  isLoading: boolean;
  error: Error | null;
}

/**
 * Auto-tag preview hook state
 */
export interface AutoTagPreviewState {
  preview: AutoTagPreview | null;
  isLoading: boolean;
  error: Error | null;
}

// =====================================
// Utility Types
// =====================================

/**
 * Bookmark with auto-tag information
 */
export interface BookmarkWithAutoTags extends Bookmark {
  tags: Array<{
    id: string;
    name: string;
    slug: string;
    color: string;
    isAutoCreated: boolean;
  }>;
  autoTagInfo?: {
    hasAutoTags: boolean;
    autoTagCount: number;
    lastAutoTaggedAt: Date | null;
  };
}

/**
 * Tag with usage information
 */
export interface TagWithUsage extends Tag {
  _count: {
    bookmarkTags: number;
  };
  isAutoTag: boolean;
  lastUsed?: Date;
}