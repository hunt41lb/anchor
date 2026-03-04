// @/hooks/core/workspaces/index.ts

export {
  useWorkspaces,
  useCreateWorkspace,
  useWorkspaceStats,
  useArchivedWorkspaces,
  useAllWorkspaces,
  useWorkspacePerformance,
  type WorkspaceListItem,
  type WorkspaceStatus
} from './use-workspaces'

export {
  useWorkspace,
  useWorkspaceSettings
} from './use-workspace'

export {
  useSlugCheck,
  useSlugValidation,
  useSlugSuggestions
} from './use-slug-check'

export {
  useWorkspaceInvites,
  useReceivedInvites,
  type WorkspaceInvite,
  type ReceivedInvite
} from './use-workspace-invites'

export {
  useWorkspaceMembers,
  useWorkspaceMember
} from './use-workspace-members'

export {
  useWorkspaceBatch,
  useWorkspaceOverview,
  useWorkspaceAdmin,
  useWorkspaceSidebar,
  useWorkspaceHeader,
  useWorkspaceMinimal,
  type WorkspaceBatchData,
  type UseWorkspaceBatchOptions,
  type UseWorkspaceBatchReturn,
  type PresetType
} from './use-workspace-batch'
