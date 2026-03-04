// @/schemas/bookmark.ts

import * as z from "zod";

// =====================================
// Validation Constants
// =====================================

export const BOOKMARK_VALIDATION_CONSTRAINTS = {
  bookmark: {
    url: {
      max: 2048,
    },
    title: {
      min: 1,
      max: 500,
    },
    description: {
      max: 5000,
    },
    domain: {
      max: 255,
    },
    subdomain: {
      max: 255,
    },
    fullDomain: {
      max: 255,
    },
    favicon: {
      max: 500,
    },
    customIcon: {
      max: 500,
    },
    customFaviconUrl: {
      max: 2048, // Should be URL length since it's a full URL
    },
    ipAddress: {
      max: 45, // IPv6 max length
    },
    privateUrl: {
      max: 2048,
    },
    publicUrl: {
      max: 2048,
    },
  },
  bookmarkGroup: {
    groupBy: ['domain', 'subdomain', 'tag', 'date', 'protocol', 'status', 'manual', 'none'] as const,
    sortOrder: ['alphabetical', 'recent', 'oldest'] as const,
  },
} as const;

export const BOOKMARK_VALIDATION_MESSAGES = {
  bookmark: {
    url: {
      required: "URL is required",
      invalid: "Please enter a valid URL",
      max: `URL must not exceed ${BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.url.max} characters`,
    },
    title: {
      required: "Title is required",
      min: `Title must be at least ${BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.title.min} character`,
      max: `Title must not exceed ${BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.title.max} characters`,
    },
    description: {
      max: `Description must not exceed ${BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.description.max} characters`,
    },
    domain: {
      required: "Domain is required",
      max: `Domain must not exceed ${BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.domain.max} characters`,
    },
    subdomain: {
      max: `Subdomain must not exceed ${BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.subdomain.max} characters`,
    },
    fullDomain: {
      required: "Full domain is required",
      max: `Full domain must not exceed ${BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.fullDomain.max} characters`,
    },
    workspace: {
      required: "Workspace is required",
      notFound: "Workspace not found",
    },
    tags: {
      invalid: "Invalid tag ID",
      notFound: "One or more tags not found",
      wrongWorkspace: "All tags must belong to the same workspace as the bookmark",
    },
  },
  bookmarkGroup: {
    groupBy: {
      invalid: "Invalid grouping option",
    },
    sortOrder: {
      invalid: "Invalid sort order",
    },
  },
} as const;

// =====================================
// Regex Patterns & Validators
// =====================================

// URL validation regex (basic)
export const URL_REGEX = /^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.-]*)*\/?$/;

// IP Address regex patterns
export const IPV4_REGEX = /^((25[0-5]|(2[0-4]|1\d|[1-9]|)\d)\.?\b){4}$/;
export const IPV6_REGEX = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))$/;

// Domain validation regex
export const DOMAIN_REGEX = /^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}$/i;

// =====================================
// Bookmark Values
// =====================================

export const BOOKMARK_VALUES = {
  groupByOptions: BOOKMARK_VALIDATION_CONSTRAINTS.bookmarkGroup.groupBy,
  sortOrderOptions: BOOKMARK_VALIDATION_CONSTRAINTS.bookmarkGroup.sortOrder,
} as const;

// =====================================
// Core Schemas
// =====================================

// Base Bookmark Schema (for validation)
export const BookmarkSchema = z.object({
  id: z.cuid(),
  url: z.string()
    .url({ message: BOOKMARK_VALIDATION_MESSAGES.bookmark.url.invalid })
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.url.max, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.url.max,
    }),
  title: z.string()
    .min(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.title.min, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.title.min,
    })
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.title.max, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.title.max,
    }),
  description: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.description.max, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.description.max,
    })
    .nullable(),
  
  // Domain fields
  domain: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.domain.max, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.domain.max,
    }),
  subdomain: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.subdomain.max, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.subdomain.max,
    })
    .nullable(),
  fullDomain: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.fullDomain.max, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.fullDomain.max,
    }),
  
  // Icon fields
  favicon: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.favicon.max)
    .nullable(), // Auto-fetched from the bookmarked URL
  customIcon: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.customIcon.max)
    .nullable(), // User-provided icon identifier/emoji
  customFaviconUrl: z.string()
    .url({ message: "Custom favicon URL must be a valid URL" })
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.customFaviconUrl.max)
    .nullable(), // For local/OOBM devices - URL to fetch favicon from (e.g., manufacturer's website)
  isCustomIcon: z.boolean(), // True when using customIcon or customFaviconUrl
  
  // Metadata and flags
  metadata: z.record(z.string(), z.any()).default({}),
  isLocal: z.boolean(),
  ipAddress: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.ipAddress.max)
    .nullable(),
  privateUrl: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.privateUrl.max)
    .nullable(),
  publicUrl: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.publicUrl.max)
    .nullable(),
  reachable: z.boolean().nullable(),
  
  // Relations
  workspaceId: z.cuid(),
  createdById: z.cuid(),
  
  // Timestamps
  createdAt: z.date(),
  updatedAt: z.date(),
  archivedAt: z.date().nullable(),
});

// BookmarkTag Schema
export const BookmarkTagSchema = z.object({
  bookmarkId: z.cuid(),
  tagId: z.cuid(),
  createdAt: z.date(),
});

// =====================================
// Operation Schemas
// =====================================

// Create Bookmark Schema
export const CreateBookmarkSchema = z.object({
  url: z.string()
    .url({ message: BOOKMARK_VALIDATION_MESSAGES.bookmark.url.invalid })
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.url.max, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.url.max,
    }),
  title: z.string()
    .min(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.title.min, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.title.min,
    })
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.title.max, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.title.max,
    }),
  description: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.description.max, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.description.max,
    })
    .optional(),
  
  // Favicon fields
  favicon: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.favicon.max)
    .optional(), // Auto-fetched favicon from the URL
  
  // Optional icon fields
  customIcon: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.customIcon.max)
    .optional(), // User-provided icon identifier/emoji
  customFaviconUrl: z.string()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Custom favicon URL must be a valid URL"
    })
    .optional()
    .or(z.literal('')), // For local/OOBM devices - URL to fetch favicon from (e.g., manufacturer's website)
  
  // Optional metadata
  metadata: z.record(z.string(), z.any()).optional(),
  
  // Local/OOBM device fields
  isLocal: z.boolean().optional(),
  isCustomIcon: z.boolean().optional(),
  ipAddress: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.ipAddress.max)
    .optional()
    .or(z.literal('')),
  privateUrl: z.string()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Private URL must be a valid URL"
    })
    .optional()
    .or(z.literal('')),
  publicUrl: z.string()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Public URL must be a valid URL"
    })
    .optional()
    .or(z.literal('')),
  
  // Tags to assign
  tagIds: z.array(z.cuid()).optional(),
  
  // Auto-tagging control
  skipAutoTagging: z.boolean().optional(),
});

// Update Bookmark Schema
export const UpdateBookmarkSchema = z.object({
  url: z.string()
    .url({ message: BOOKMARK_VALIDATION_MESSAGES.bookmark.url.invalid })
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.url.max, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.url.max,
    })
    .optional(),
  title: z.string()
    .min(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.title.min, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.title.min,
    })
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.title.max, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.title.max,
    })
    .optional(),
  description: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.description.max, {
      message: BOOKMARK_VALIDATION_MESSAGES.bookmark.description.max,
    })
    .nullable()
    .optional(),
  
  // Optional icon fields
  customIcon: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.customIcon.max)
    .nullable()
    .optional(), // User-provided icon identifier/emoji
  customFaviconUrl: z.string()
    .url({ message: "Custom favicon URL must be a valid URL" })
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.customFaviconUrl.max)
    .nullable()
    .optional(), // For local/OOBM devices - URL to fetch favicon from
  
  // Quick access flag
  isQuickAccess: z.boolean().optional(), // For dashboard quick access section (e.g., manufacturer's website)
  isCustomIcon: z.boolean().optional(), // True when using customIcon or customFaviconUrl
  
  // Optional metadata
  metadata: z.record(z.string(), z.any()).optional(),
  
  // Local/OOBM device fields (same as CreateBookmarkSchema)
  isLocal: z.boolean().optional(),
  ipAddress: z.string()
    .max(BOOKMARK_VALIDATION_CONSTRAINTS.bookmark.ipAddress.max)
    .optional()
    .or(z.literal('')),
  privateUrl: z.string()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Private URL must be a valid URL"
    })
    .optional()
    .or(z.literal('')),
  publicUrl: z.string()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Public URL must be a valid URL"
    })
    .optional()
    .or(z.literal('')),
  
  // Archive/restore
  archivedAt: z.date().nullable().optional(),
});

// =====================================
// Tag Management Schemas
// =====================================

// Assign Tags to Bookmark Schema
export const AssignTagsToBookmarkSchema = z.object({
  tagIds: z.array(z.cuid()).min(1, "At least one tag must be specified"),
});

// Remove Tags from Bookmark Schema
export const RemoveTagsFromBookmarkSchema = z.object({
  tagIds: z.array(z.cuid()).min(1, "At least one tag must be specified"),
});

// Replace Bookmark Tags Schema (replaces all tags)
export const ReplaceBookmarkTagsSchema = z.object({
  tagIds: z.array(z.cuid()),
});

// =====================================
// Bulk Operation Schemas
// =====================================

// Bulk Create Bookmarks Schema
export const BulkCreateBookmarksSchema = z.object({
  bookmarks: z.array(CreateBookmarkSchema).min(1, "At least one bookmark must be specified"),
});

// Bulk Archive Bookmarks Schema
export const BulkArchiveBookmarksSchema = z.object({
  bookmarkIds: z.array(z.cuid()).min(1, "At least one bookmark must be specified"),
});

// Bulk Delete Bookmarks Schema
export const BulkDeleteBookmarksSchema = z.object({
  bookmarkIds: z.array(z.cuid()).min(1, "At least one bookmark must be specified"),
});

// Bulk Tag Assignment Schema
export const BulkTagBookmarksSchema = z.object({
  bookmarkIds: z.array(z.cuid()).min(1, "At least one bookmark must be specified"),
  tagIds: z.array(z.cuid()).min(1, "At least one tag must be specified"),
  operation: z.enum(['add', 'remove', 'replace']).default('add'),
});

// =====================================
// View Preferences Schemas
// =====================================

// Bookmark View Preferences Schema (for UserPreferences)
export const BookmarkViewPreferencesSchema = z.object({
  groupBy: z.enum(BOOKMARK_VALUES.groupByOptions, {
    message: BOOKMARK_VALIDATION_MESSAGES.bookmarkGroup.groupBy.invalid,
  }).default('domain'),
  sortOrder: z.enum(BOOKMARK_VALUES.sortOrderOptions, {
    message: BOOKMARK_VALIDATION_MESSAGES.bookmarkGroup.sortOrder.invalid,
  }).default('alphabetical'),
  collapsedGroups: z.array(z.string()).default([]),
  showArchived: z.boolean().default(false),
  itemsPerPage: z.number().int().min(10).max(100).default(50),
  viewMode: z.enum(['grid', 'list', 'compact']).default('grid'),
});

// =====================================
// Filter & Search Schemas
// =====================================

// Bookmark Filter Schema
export const BookmarkFilterSchema = z.object({
  search: z.string().optional(),
  tagIds: z.array(z.cuid()).optional(),
  domains: z.array(z.string()).optional(),
  isLocal: z.boolean().optional(),
  reachable: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  isQuickAccess: z.boolean().optional(),
  createdAfter: z.date().optional(),
  createdBefore: z.date().optional(),
});

// =====================================
// Helper Functions
// =====================================

// Extract domain info from URL
export function extractDomainInfo(url: string): {
  domain: string;
  subdomain: string | null;
  fullDomain: string;
} {
  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname;
    
    // Remove www. if present
    const cleanHostname = hostname.replace(/^www\./, '');
    
    // Split into parts
    const parts = cleanHostname.split('.');
    
    if (parts.length >= 2) {
      // Get base domain (last two parts for most TLDs)
      const domain = parts.slice(-2).join('.');
      
      // Get subdomain if exists
      const subdomain = parts.length > 2 ? parts.slice(0, -2).join('.') : null;
      
      return {
        domain,
        subdomain,
        fullDomain: cleanHostname,
      };
    }
    
    return {
      domain: cleanHostname,
      subdomain: null,
      fullDomain: cleanHostname,
    };
  } catch {
    // Fallback for invalid URLs
    return {
      domain: '',
      subdomain: null,
      fullDomain: '',
    };
  }
}

// Check if URL is local/private
export function isLocalUrl(url: string): boolean {
  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname;
    
    // Check for localhost
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return true;
    }
    
    // Check for private IP ranges
    if (IPV4_REGEX.test(hostname)) {
      const parts = hostname.split('.').map(Number);
      
      // 10.0.0.0 - 10.255.255.255
      if (parts[0] === 10) return true;
      
      // 172.16.0.0 - 172.31.255.255
      if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
      
      // 192.168.0.0 - 192.168.255.255
      if (parts[0] === 192 && parts[1] === 168) return true;
    }
    
    return false;
  } catch {
    return false;
  }
}

// Generate a nice title from domain info
export function generateTitleFromDomain(fullDomain: string): string {
  // Remove common TLDs to clean up the domain
  const cleanDomain = fullDomain
    .replace(/\.(com|org|net|io|co|app|dev|ai|cloud|xyz|tech|site|online|info|biz)$/i, '')
  
  // Split by dots to handle subdomains
  const parts = cleanDomain.split('.')
  
  // If we have subdomain(s), format as "Main - Subdomain"
  if (parts.length > 1) {
    // Get the main domain (last part) and subdomain(s) (everything before)
    const mainDomain = parts[parts.length - 1]
    const subdomains = parts.slice(0, -1)
    
    // Capitalize each part
    const capitalizedMain = mainDomain
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')
    
    const capitalizedSub = subdomains
      .map(sub => sub
        .split('-')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ')
      )
      .join(' - ')
    
    return `${capitalizedMain} - ${capitalizedSub}`
  }
  
  // Single domain, just capitalize it nicely
  return cleanDomain
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

// Get protocol type for grouping
export function getProtocolType(url: string): 'http' | 'https' | 'file' | 'other' {
  try {
    const urlObj = new URL(url);
    const protocol = urlObj.protocol.replace(':', '');
    
    if (protocol === 'http' || protocol === 'https' || protocol === 'file') {
      return protocol as 'http' | 'https' | 'file';
    }
    
    return 'other';
  } catch {
    return 'other';
  }
}

// Group bookmarks by specified criteria
export function groupBookmarks<T extends { 
  domain: string; 
  subdomain: string | null; 
  createdAt: Date;
  tags?: { tag: { name: string } }[];
  reachable?: boolean | null;
  url: string;
}>(
  bookmarks: T[],
  groupBy: z.infer<typeof BookmarkViewPreferencesSchema>['groupBy']
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  
  bookmarks.forEach(bookmark => {
    let groupKey: string;
    
    switch (groupBy) {
      case 'domain':
        groupKey = bookmark.domain;
        break;
      case 'subdomain':
        groupKey = bookmark.subdomain || 'No Subdomain';
        break;
      case 'tag':
        // Group by first tag if exists
        groupKey = bookmark.tags?.[0]?.tag.name || 'Untagged';
        break;
      case 'date':
        // Group by date (Today, This Week, This Month, Older)
        groupKey = getDateGroup(bookmark.createdAt);
        break;
      case 'protocol':
        groupKey = getProtocolType(bookmark.url);
        break;
      case 'status':
        groupKey = bookmark.reachable === null ? 'Unknown' : bookmark.reachable ? 'Active' : 'Unreachable';
        break;
      case 'none':
      default:
        groupKey = 'All Bookmarks';
    }
    
    if (!groups.has(groupKey)) {
      groups.set(groupKey, []);
    }
    groups.get(groupKey)!.push(bookmark);
  });
  
  return groups;
}

// Get date group for a date
function getDateGroup(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return 'Today';
  if (diffDays <= 7) return 'This Week';
  if (diffDays <= 30) return 'This Month';
  return 'Older';
}

// =====================================
// Type Exports
// =====================================

export type Bookmark = z.infer<typeof BookmarkSchema>;
export type BookmarkTag = z.infer<typeof BookmarkTagSchema>;
export type CreateBookmark = z.infer<typeof CreateBookmarkSchema>;
export type UpdateBookmark = z.infer<typeof UpdateBookmarkSchema>;
export type AssignTagsToBookmark = z.infer<typeof AssignTagsToBookmarkSchema>;
export type RemoveTagsFromBookmark = z.infer<typeof RemoveTagsFromBookmarkSchema>;
export type ReplaceBookmarkTags = z.infer<typeof ReplaceBookmarkTagsSchema>;
export type BulkCreateBookmarks = z.infer<typeof BulkCreateBookmarksSchema>;
export type BulkArchiveBookmarks = z.infer<typeof BulkArchiveBookmarksSchema>;
export type BulkDeleteBookmarks = z.infer<typeof BulkDeleteBookmarksSchema>;
export type BulkTagBookmarks = z.infer<typeof BulkTagBookmarksSchema>;
export type BookmarkViewPreferences = z.infer<typeof BookmarkViewPreferencesSchema>;
export type BookmarkFilter = z.infer<typeof BookmarkFilterSchema>;