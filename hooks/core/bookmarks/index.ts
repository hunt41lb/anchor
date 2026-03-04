// @/hooks/core/bookmarks/index.ts

export {
  useBookmarks,
  useCreateBookmark,
  useBookmarkStats,
  useArchivedBookmarks,
  useAllBookmarks,
  bookmarkQueryKeys,
  type Bookmark,
  type BookmarksQueryOptions,
  type BookmarkListResponse
} from './use-bookmarks'

export {
  useBookmark,
  useBookmarkWithRelated,
  type BookmarkDetail,
  type BookmarkDetailResponse
} from './use-bookmark'

export {
  useBookmarkSearch,
  useBookmarkSuggestions,
  searchQueryKeys,
  type BookmarkSearchOptions,
  type BookmarkSearchResponse,
  type SearchScope
} from './use-bookmark-search'

export {
  useBookmarkBulkOperations,
  useBookmarkTagOperations,
  type BulkOperationParams,
  type TagOperationParams,
  type BulkOperationResponse
} from './use-bookmark-operations'

export {
  useFetchFavicon,
  type FaviconResponse,
  type UseFetchFaviconOptions,
} from './use-fetch-favicon'

export {
  useQuickAccess,
  useQuickAccessInWorkspace,
  quickAccessQueryKeys,
  type QuickAccessBookmark,
  type QuickAccessResponse
} from './use-quick-access'
