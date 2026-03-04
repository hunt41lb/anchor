// @/utils/api/bookmarks/index.ts

/**
 * Bookmark API Utilities
 * 
 * This module provides helper functions for bookmark-related operations
 * in the API layer. It includes query helpers, validators, and
 * complex operations like bulk updates and tag management.
 */

// Export all types
export * from './types'

// Export query functions
export {
  getBookmarkById,
  getBookmarkByUrl,
  listBookmarks,
  getBookmarksByDomain,
  getBookmarksByTag,
  bookmarkUrlExists,
  getUniqueDomains,
  getBookmarkStats,
  searchBookmarks,
} from './queries'

// Export operation functions
export {
  createBookmark,
  updateBookmark,
  deleteBookmark,
  archiveBookmark,
  restoreBookmark,
  bulkCreateBookmarks,
  bulkArchiveBookmarks,
  bulkDeleteBookmarks,
  manageBookmarkTags,
  updateBookmarkReachability,
  bulkUpdateBookmarkReachability,
} from './operations'

// Export validation functions
export {
  validateBookmarkOwnership,
  validateBookmarkPermissions,
  validateTagsBelongToWorkspace,
  validateBulkBookmarkOperation,
  validateBookmarkUrl,
  canCreateBookmark,
  validateBookmarkLimits,
  validateBookmarkImportData,
  type BookmarkImportData,
} from './validators'