// @/components/providers/workspace-provider.tsx
// Enhanced version that uses useWorkspaceBatch for optimal performance

"use client"

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  type ReactNode
} from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useWorkspaces } from '@/hooks/core/workspaces/use-workspaces'
import { useWorkspaceProviderData, workspaceQueryKeys } from '@/hooks/core/workspaces/use-workspace-batch'
import { useQueryClient } from '@tanstack/react-query'
import type { WorkspaceListItem } from '@/types/workspace-forms'
import { logger } from '@/utils/logging/logger'

// ✅ ENHANCED: Updated types to match batch hook data
interface CurrentWorkspaceDetails {
  id: string
  slug: string
  name: string
  description: string | null
  icon: string | null
  visibility: 'PUBLIC' | 'PRIVATE'
  createdBy: string
  createdAt: string
  updatedAt: string
  userRole: 'READ' | 'WRITE' | 'ADMIN'
  isCreator: boolean
  memberCount: number
  // ✅ FIXED: Allow null and use WorkspaceRole (matches batch hook)
  members?: Array<{
    id: string
    userId: string
    role: 'READ' | 'WRITE' | 'ADMIN'  // Keep as string literals for consistency
    joinedAt: string
    user: {
      id: string
      name: string | null
      email: string | null
      image: string | null
    }
  }> | null  // ✅ Allow null
  permissions?: {
    canEdit: boolean
    canInvite: boolean
    canDelete: boolean
    canViewMembers: boolean
    canManageRoles: boolean
  } | null  // ✅ Allow null
  stats?: {
    totalMembers: number
    pendingInvites: number
    adminCount: number
    writeCount: number
    readCount: number
    recentActivity: number
  } | null  // ✅ Allow null
}

interface WorkspacePermissions {
  canEdit: boolean
  canInvite: boolean
  canDelete: boolean
  canViewMembers: boolean
  canManageRoles: boolean
  userRole: 'READ' | 'WRITE' | 'ADMIN' | null  // ✅ FIXED: Uppercase to match WorkspaceRole
  isCreator: boolean
}

interface WorkspaceTransitionState {
  isSwitching: boolean
  switchingFrom: string | null
  switchingTo: string | null
  hasInitializationCompleted: boolean
  lastSwitchTimestamp: number | null
}

// ✅ ENHANCED: Context type with batch integration
interface WorkspaceContextType {
  // Current workspace state
  currentWorkspace: CurrentWorkspaceDetails | null
  currentWorkspaceSlug: string | null
  isLoadingCurrent: boolean

  // All workspaces list
  workspaces: WorkspaceListItem[]
  isLoadingWorkspaces: boolean
  workspacesError: Error | null

  // Navigation & Management
  switchWorkspace: (slug: string) => Promise<void>
  refreshWorkspaces: () => void
  refreshCurrentWorkspace: () => void

  // Enhanced permissions (memoized)
  permissions: WorkspacePermissions

  // Motion-ready transition states
  transitionState: WorkspaceTransitionState

  // Initialization state
  isInitialized: boolean

  // ✅ NEW: Batch hook integration
  batchData: {
    members: CurrentWorkspaceDetails['members']  // Now allows null
    stats: CurrentWorkspaceDetails['stats']      // Now allows null
    meta: {
      fetchTime?: number
      cacheHit?: boolean
      includedData?: string[]
      optimizations?: string[]
    } | null | undefined  // ✅ FIXED: Allow undefined from batch hook
    isRefetching: boolean
  }

  // ✅ NEW: Enhanced actions powered by batch hook
  updateWorkspace: (data: { name?: string; description?: string | null; icon?: string | null; visibility?: 'PUBLIC' | 'PRIVATE' }) => void
  isUpdating: boolean
  sendInvite: (data: { email: string; role: 'READ' | 'WRITE' | 'ADMIN' }) => Promise<void>  // ✅ FIXED: Uppercase roles
  isSendingInvite: boolean
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined)

interface WorkspaceProviderProps {
  children: ReactNode
  initialWorkspaceSlug?: string
}

export function WorkspaceProvider({ children, initialWorkspaceSlug }: WorkspaceProviderProps) {
  const router = useRouter()
  const pathname = usePathname()
  const queryClient = useQueryClient()

  // Core state
  const [currentWorkspaceSlug, setCurrentWorkspaceSlug] = useState<string | null>(
    initialWorkspaceSlug || null
  )
  const [isInitialized, setIsInitialized] = useState(false)

  // Motion-ready transition state
  const [transitionState, setTransitionState] = useState<WorkspaceTransitionState>({
    isSwitching: false,
    switchingFrom: null,
    switchingTo: null,
    hasInitializationCompleted: false,
    lastSwitchTimestamp: null
  })

  // ✅ EXISTING: Use existing workspaces hook for lists (unchanged)
  const {
    workspaces,
    isLoading: isLoadingWorkspaces,
    error: workspacesError,
    refetch: refreshWorkspaces
  } = useWorkspaces()

  // ✅ NEW: Use batch hook for current workspace (replaces useWorkspace)
  const {
    workspace,  // ✅ FIXED: Renamed to avoid unused variable
    members,
    stats,
    permissions: batchPermissions,
    meta,
    isLoading: isLoadingCurrent,
    isRefetching,
    refetch: refreshCurrentWorkspace,
    updateWorkspace,
    isUpdating,
    sendInvite,
    isSendingInvite
  } = useWorkspaceProviderData(currentWorkspaceSlug)

  // ✅ ENHANCED: Current workspace with additional batch data
  const fullWorkspaceDetails: CurrentWorkspaceDetails | null = useMemo(() => {
    if (!workspace) return null

    // ✅ FIXED: Keep roles as uppercase to match interface
    const convertedMembers = members ? members.map(member => ({
      ...member,
      role: member.role as 'READ' | 'WRITE' | 'ADMIN' // Type assertion for consistency
    })) : null

    return {
      ...workspace,
      userRole: workspace.userRole as 'READ' | 'WRITE' | 'ADMIN', // Type assertion
      members: convertedMembers,
      permissions: batchPermissions,
      stats
    }
  }, [workspace, members, batchPermissions, stats])

  // Memoized path extraction utility
  const extractWorkspaceSlugFromPath = useCallback((path: string): string | null => {
    const match = path.match(/^\/workspaces\/([^\/]+)/)
    return match ? match[1] : null
  }, [])

  // ✅ ENHANCED: Permissions with batch data
  const permissions = useMemo((): WorkspacePermissions => {
    if (!fullWorkspaceDetails) {
      return {
        canEdit: false,
        canInvite: false,
        canDelete: false,
        canViewMembers: false,
        canManageRoles: false,
        userRole: null,
        isCreator: false
      }
    }

    // Use batch permissions if available, fallback to computed
    const batchPerms = fullWorkspaceDetails.permissions
    if (batchPerms) {
      return {
        ...batchPerms,
        userRole: fullWorkspaceDetails.userRole,
        isCreator: fullWorkspaceDetails.isCreator
      }
    }

    // Fallback to computed permissions
    const userRole = fullWorkspaceDetails.userRole
    return {
      canEdit: userRole === 'ADMIN',
      canInvite: ['WRITE', 'ADMIN'].includes(userRole),  // ✅ FIXED: Uppercase comparison
      canDelete: fullWorkspaceDetails.isCreator,
      canViewMembers: true,
      canManageRoles: userRole === 'ADMIN',
      userRole: fullWorkspaceDetails.userRole,
      isCreator: fullWorkspaceDetails.isCreator
    }
  }, [fullWorkspaceDetails])

  // ✅ ENHANCED: Workspace switching with cache optimization
  const switchWorkspace = useCallback(async (targetSlug: string) => {
    if (targetSlug === currentWorkspaceSlug || transitionState.isSwitching) {
      return
    }

    // Start transition
    setTransitionState(prev => ({
      ...prev,
      isSwitching: true,
      switchingFrom: currentWorkspaceSlug,
      switchingTo: targetSlug,
      lastSwitchTimestamp: Date.now()
    }))

    try {
      logger.info('Switching workspaces', {
        from: currentWorkspaceSlug,
        to: targetSlug,
        timestamp: Date.now()
      })

      // ✅ OPTIMIZATION: Prefetch new workspace data before navigation
      queryClient.prefetchQuery({
        queryKey: workspaceQueryKeys.batchData(targetSlug, ['details', 'members', 'permissions', 'stats']),
        staleTime: 60 * 1000 // Consider fresh for 1 minute
      })

      // Update current workspace slug
      setCurrentWorkspaceSlug(targetSlug)

      // Navigate to new workspace
      router.push(`/workspaces/${targetSlug}`)

      logger.success('Workspace switch completed', {
        from: currentWorkspaceSlug,
        to: targetSlug
      })

    } catch (error) {
      logger.error('Workspace switch failed', {
        from: currentWorkspaceSlug,
        to: targetSlug,
        error: error instanceof Error ? error.message : 'Unknown error'
      })

      // Reset transition state on error
      setTransitionState(prev => ({
        ...prev,
        isSwitching: false,
        switchingFrom: null,
        switchingTo: null
      }))

      throw error
    } finally {
      // Clear switching state after motion completes
      setTimeout(() => {
        setTransitionState(prev => ({
          ...prev,
          isSwitching: false,
          switchingFrom: null,
          switchingTo: null
        }))
      }, 100) // Reduced timeout to prevent race condition
    }
  }, [currentWorkspaceSlug, transitionState.isSwitching, router, queryClient])

  // CONSOLIDATED INITIALIZATION EFFECT
  useEffect(() => {
    if (isInitialized) {
      // Handle URL navigation after initialization
      const urlSlug = extractWorkspaceSlugFromPath(pathname)

      if (urlSlug && urlSlug !== currentWorkspaceSlug) {
        logger.info('Workspace changed via URL navigation', {
          from: currentWorkspaceSlug,
          to: urlSlug
        })
        setCurrentWorkspaceSlug(urlSlug)
      }
      return
    }

    // Initialize from URL or default
    const urlSlug = extractWorkspaceSlugFromPath(pathname)

    if (urlSlug) {
      logger.info('Initializing from URL workspace', { slug: urlSlug })
      setCurrentWorkspaceSlug(urlSlug)
    } else if (initialWorkspaceSlug) {
      logger.info('Initializing from initial workspace', { slug: initialWorkspaceSlug })
      setCurrentWorkspaceSlug(initialWorkspaceSlug)
    } else if (workspaces.length > 0) {
      // Default to first workspace
      const defaultSlug = workspaces[0].slug
      logger.info('Initializing to default workspace', { slug: defaultSlug })
      setCurrentWorkspaceSlug(defaultSlug)
      router.push(`/workspaces/${defaultSlug}`)
    }

    // Mark as initialized
    setIsInitialized(true)
    setTransitionState(prev => ({
      ...prev,
      hasInitializationCompleted: true
    }))

    logger.info('WorkspaceProvider initialized', {
      currentSlug: currentWorkspaceSlug,
      totalWorkspaces: workspaces.length,
      hasUrl: !!urlSlug,
      hasInitial: !!initialWorkspaceSlug
    })
  }, [
    isInitialized,
    pathname,
    extractWorkspaceSlugFromPath,
    currentWorkspaceSlug,
    initialWorkspaceSlug,
    workspaces,
    router
  ])

  // ✅ ENHANCED: Memoized context value with batch data
  const contextValue = useMemo((): WorkspaceContextType => ({
    // Current workspace state
    currentWorkspace: fullWorkspaceDetails,
    currentWorkspaceSlug,
    isLoadingCurrent,

    // All workspaces
    workspaces,
    isLoadingWorkspaces,
    workspacesError,

    // Navigation & Management
    switchWorkspace,
    refreshWorkspaces,
    refreshCurrentWorkspace,

    // Enhanced permissions
    permissions,

    // Motion-ready transition states
    transitionState,

    // Initialization
    isInitialized,

    // ✅ NEW: Batch data integration
    batchData: {
      members,
      stats,
      meta,
      isRefetching
    },

    // ✅ NEW: Enhanced actions
    updateWorkspace,
    isUpdating,
    sendInvite,
    isSendingInvite
  }), [
    fullWorkspaceDetails,
    currentWorkspaceSlug,
    isLoadingCurrent,
    workspaces,
    isLoadingWorkspaces,
    workspacesError,
    switchWorkspace,
    refreshWorkspaces,
    refreshCurrentWorkspace,
    permissions,
    transitionState,
    isInitialized,
    members,
    stats,
    meta,
    isRefetching,
    updateWorkspace,
    isUpdating,
    sendInvite,
    isSendingInvite
  ])

  return (
    <WorkspaceContext.Provider value={contextValue}>
      {children}
    </WorkspaceContext.Provider>
  )
}

// Main hook to use workspace context
export const useWorkspaceContext = (): WorkspaceContextType => {
  const context = useContext(WorkspaceContext)

  if (context === undefined) {
    throw new Error('useWorkspaceContext must be used within a WorkspaceProvider')
  }

  return context
}

// ✅ ENHANCED: Convenience hooks with batch data access
export const useCurrentWorkspace = () => {
  const {
    currentWorkspace: workspace,  // ✅ FIXED: Renamed to avoid unused variable
    isLoadingCurrent,
    currentWorkspaceSlug,
    transitionState,
    batchData
  } = useWorkspaceContext()

  return {
    currentWorkspace: workspace,  // ✅ Return with expected name
    isLoadingCurrent,
    currentWorkspaceSlug,
    hasWorkspace: !!workspace,    // ✅ FIXED: Use renamed variable
    // ✅ NEW: Additional batch data
    members: batchData.members,
    stats: batchData.stats,
    meta: batchData.meta,
    isRefetching: batchData.isRefetching,
    // Motion states
    isSwitchingWorkspace: transitionState.isSwitching,
    isInitializing: !transitionState.hasInitializationCompleted
  }
}

// ✅ ENHANCED: Workspace permissions with batch data
export const useWorkspacePermissions = () => {
  const { permissions } = useWorkspaceContext()  // ✅ FIXED: Remove unused currentWorkspace

  return {
    ...permissions,
    // ✅ NEW: Additional computed permissions
    canInviteMembers: permissions.canInvite,  // ✅ FIXED: Simplified logic
    canUpdateSettings: permissions.canEdit,
    canViewStats: permissions.canViewMembers,
    canArchiveWorkspace: permissions.canDelete
  }
}

// ✅ NEW: Hook for workspace actions (powered by batch hook)
export const useWorkspaceActions = () => {
  const {
    updateWorkspace,
    isUpdating,
    sendInvite,
    isSendingInvite,
    refreshCurrentWorkspace
  } = useWorkspaceContext()

  return {
    updateWorkspace,
    isUpdating,
    sendInvite,
    isSendingInvite,
    refreshCurrentWorkspace,
    // ✅ NEW: Computed action states
    canPerformActions: !isUpdating && !isSendingInvite,
    isPerformingActions: isUpdating || isSendingInvite
  }
}

// ✅ RESTORED: Get workspace management utilities with enhanced error handling
export const useWorkspaceManagement = () => {
  const {
    refreshWorkspaces,
    refreshCurrentWorkspace,
    isLoadingWorkspaces,
    workspacesError,
    transitionState
  } = useWorkspaceContext()

  return {
    refreshWorkspaces,
    refreshCurrentWorkspace,
    isLoadingWorkspaces,
    workspacesError,
    hasError: !!workspacesError,
    // Motion-ready management states
    isFullyLoaded: !isLoadingWorkspaces && transitionState.hasInitializationCompleted,
    hasInitialized: transitionState.hasInitializationCompleted
  }
}

// Enhanced workspace navigation with motion feedback
export const useWorkspaceNavigation = () => {
  const {
    switchWorkspace,
    currentWorkspaceSlug,
    workspaces,
    transitionState
  } = useWorkspaceContext()

  return {
    switchWorkspace,
    currentWorkspaceSlug,
    availableWorkspaces: workspaces,
    hasMultipleWorkspaces: workspaces.length > 1,
    // Motion-ready navigation states
    isSwitching: transitionState.isSwitching,
    switchingFrom: transitionState.switchingFrom,
    switchingTo: transitionState.switchingTo,
    canSwitch: !transitionState.isSwitching
  }
}

// ✅ RESTORED: Motion-specific hook for consuming components that need animation states
export const useWorkspaceMotion = () => {
  const { transitionState, isLoadingCurrent, workspacesError } = useWorkspaceContext()

  return {
    // Core motion states following your 0.1-0.3s timing patterns
    isSwitching: transitionState.isSwitching,
    isInitializing: !transitionState.hasInitializationCompleted,
    isLoading: isLoadingCurrent,
    hasError: !!workspacesError,

    // Transition details for advanced animations
    switchingFrom: transitionState.switchingFrom,
    switchingTo: transitionState.switchingTo,
    lastSwitchTimestamp: transitionState.lastSwitchTimestamp,

    // Computed states for UI animations
    shouldShowSkeleton: !transitionState.hasInitializationCompleted || isLoadingCurrent,
    shouldShowTransition: transitionState.isSwitching,
    shouldShowError: !!workspacesError && transitionState.hasInitializationCompleted
  }
}

// ✅ NEW: Hook for batch-specific data and metadata
export const useWorkspaceBatchData = () => {
  const { batchData } = useWorkspaceContext()  // ✅ FIXED: Remove unused currentWorkspace

  return {
    ...batchData,
    // ✅ NEW: Computed batch insights
    hasMembers: (batchData.members?.length || 0) > 0,
    memberCount: batchData.members?.length || 0,
    hasStats: !!batchData.stats,
    totalMembers: batchData.stats?.totalMembers || 0,
    pendingInvites: batchData.stats?.pendingInvites || 0,
    // Performance metadata
    fetchTime: batchData.meta?.fetchTime,
    cacheHit: batchData.meta?.cacheHit || false,
    optimizations: batchData.meta?.optimizations || []
  }
}
