// @/hooks/core/dashboard-collections/index.ts

// Main hooks
export {
  useDashboardCollections,
  useVisibleDashboardCollections,
  useDashboardCollectionStats,
  type DashboardCollectionListItem
} from './use-dashboard-collections'

export {
  useDashboardCollection,
  useToggleCollectionVisibility
} from './use-dashboard-collection'

export {
  useReorderDashboardCollections,
  useDashboardCollectionMutations,
  generateCollectionReorderData,
  moveCollectionInArray,
  getReorderDataFromDragDrop
} from './use-dashboard-collection-mutations'

export {
  useDashboardCollectionTags,
  generateTagReorderData,
  moveTagInArray,
  getTagReorderDataFromDragDrop,
  type CollectionTag
} from './use-dashboard-collection-tags'