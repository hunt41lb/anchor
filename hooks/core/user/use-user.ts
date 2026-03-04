// @/hooks/core/user/use-user.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSession } from 'next-auth/react'
import { UpdateUserPreferences, UserPreferences } from '@/schemas/user-preferences'
import { User } from '@/schemas/user'
import { logger } from '@/utils/logging/logger'

// Combined data interface
interface CombinedUserData {
  profile: User
  preferences: UserPreferences
}

// Profile update interface (without id and computed fields)
interface UpdateUserProfile {
  username?: string
  name?: string
  email?: string
  image?: string
}

export function useUser() {
  const { data: session, status } = useSession()
  const queryClient = useQueryClient()
  const userId = session?.user?.id

  interface MutationContext {
    previousPreferences?: UserPreferences
    previousProfile?: User
  }

  // Combined data query (PRIMARY data source)
  const combinedDataQuery = useQuery<CombinedUserData>({
    queryKey: ['user', 'combined', userId],
    queryFn: async (): Promise<CombinedUserData> => {
      const startTime = performance.now()
      logger.info('Fetching combined user data', { userId })

      const response = await fetch('/api/core/user')
      if (!response.ok) {
        const errorMessage = `Failed to fetch user data: ${response.status} ${response.statusText}`
        logger.error(errorMessage, { userId, status: response.status })
        throw new Error(errorMessage)
      }

      const data = await response.json()
      const duration = performance.now() - startTime

      // IMMEDIATELY populate individual caches with the combined data for backwards compatibility
      queryClient.setQueryData<UserPreferences>(['user', 'preferences', userId], data.preferences)

      logger.success('Combined user data fetched successfully', {
        userId,
        fetchDuration: `${duration.toFixed(1)}ms`,
        preferencesPopulated: true
      })

      return data
    },
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,  // 5 minutes
    gcTime: 10 * 60 * 1000,    // 10 minutes
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: true,
  })

  // NEW: Profile mutation
  const updateProfileMutation = useMutation<User, Error, UpdateUserProfile, MutationContext>({
    mutationFn: async (updates: UpdateUserProfile): Promise<User> => {
      logger.info('Sending profile update to API', { userId, updates })

      const response = await fetch('/api/core/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      })

      if (!response.ok) {
        const errorText = await response.text()
        let errorData
        try {
          errorData = JSON.parse(errorText)
        } catch {
          errorData = { message: errorText }
        }

        const errorMessage = `Failed to update profile: ${response.status} ${response.statusText}`
        logger.error(errorMessage, {
          userId,
          updates,
          status: response.status,
          serverError: errorData
        })
        throw new Error(errorData.error || errorMessage)
      }

      return response.json()
    },
    onMutate: async (newProfile) => {
      logger.info('Updating user profile optimistically', { userId, updates: newProfile })

      await queryClient.cancelQueries({ queryKey: ['user', 'profile', userId] })
      await queryClient.cancelQueries({ queryKey: ['user', 'combined', userId] })

      const previousProfile = queryClient.getQueryData<User>(['user', 'profile', userId])

      // Update both caches optimistically
      queryClient.setQueryData<User>(['user', 'profile', userId], (old) =>
        old ? { ...old, ...newProfile } : old
      )

      // Update combined cache safely
      const combinedData = queryClient.getQueryData<CombinedUserData>(['user', 'combined', userId])
      if (combinedData) {
        queryClient.setQueryData<CombinedUserData>(['user', 'combined', userId], {
          ...combinedData,
          profile: { ...combinedData.profile, ...newProfile }
        })
      }

      return { previousProfile }
    },
    onSuccess: (updatedProfile) => {
      logger.success('User profile updated successfully', { userId, updatedProfile })

      // Update both caches
      queryClient.setQueryData<User>(['user', 'profile', userId], updatedProfile)

      // Update combined cache safely
      const combinedData = queryClient.getQueryData<CombinedUserData>(['user', 'combined', userId])
      if (combinedData) {
        queryClient.setQueryData<CombinedUserData>(['user', 'combined', userId], {
          ...combinedData,
          profile: updatedProfile
        })
      }
    },
    onError: (error, variables, context) => {
      logger.error('Failed to update user profile', {
        error: error.message,
        userId,
        attemptedUpdates: variables,
      })

      // Revert optimistic updates only if we have valid previous data
      if (context?.previousProfile) {
        queryClient.setQueryData<User>(['user', 'profile', userId], context.previousProfile)

        // Only update combined cache if the combined data exists and we have previous profile
        const combinedData = queryClient.getQueryData<CombinedUserData>(['user', 'combined', userId])
        if (combinedData) {
          queryClient.setQueryData<CombinedUserData>(['user', 'combined', userId], {
            ...combinedData,
            profile: context.previousProfile
          })
        }
      }
    },
  })

  // Enhanced preferences mutation (with cache sync improvements)
  const updatePreferencesMutation = useMutation<UserPreferences, Error, UpdateUserPreferences, MutationContext>({
    mutationFn: async (updates: UpdateUserPreferences): Promise<UserPreferences> => {
      logger.info('Sending preferences update to API', { userId, updates })

      const response = await fetch('/api/core/user/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      })

      if (!response.ok) {
        const errorText = await response.text()
        let errorData
        try {
          errorData = JSON.parse(errorText)
        } catch {
          errorData = { message: errorText }
        }

        const errorMessage = `Failed to update preferences: ${response.status} ${response.statusText}`
        logger.error(errorMessage, {
          userId,
          updates,
          status: response.status,
          serverError: errorData
        })
        throw new Error(errorData.error || errorMessage)
      }

      return response.json()
    },
    onMutate: async (newPreferences) => {
      logger.info('Updating user preferences optimistically', { userId, updates: newPreferences })

      await queryClient.cancelQueries({ queryKey: ['user', 'combined', userId] })

      const combinedData = queryClient.getQueryData<CombinedUserData>(['user', 'combined', userId])
      const previousPreferences = combinedData?.preferences

      // Update combined cache optimistically
      if (combinedData) {
        queryClient.setQueryData<CombinedUserData>(['user', 'combined', userId], {
          ...combinedData,
          preferences: { ...combinedData.preferences, ...newPreferences }
        })
      }

      return { previousPreferences }
    },
    onSuccess: (updatedPreferences) => {
      logger.success('User preferences updated successfully', { userId, updatedPreferences })

      // Sync both caches
      queryClient.setQueryData<UserPreferences>(['user', 'preferences', userId], updatedPreferences)

      // Update combined cache safely
      const combinedData = queryClient.getQueryData<CombinedUserData>(['user', 'combined', userId])
      if (combinedData) {
        queryClient.setQueryData<CombinedUserData>(['user', 'combined', userId], {
          ...combinedData,
          preferences: updatedPreferences
        })
      }
    },
    onError: (error, variables, context) => {
      logger.error('Failed to update user preferences', {
        error: error.message,
        userId,
        attemptedUpdates: variables,
      })

      // Revert optimistic updates in combined cache
      if (context?.previousPreferences) {
        const combinedData = queryClient.getQueryData<CombinedUserData>(['user', 'combined', userId])
        if (combinedData) {
          queryClient.setQueryData<CombinedUserData>(['user', 'combined', userId], {
            ...combinedData,
            preferences: context.previousPreferences
          })
        }
      }
    },
    onSettled: (data, error) => {
      if (error) {
        // Invalidate combined data if there was an error
        queryClient.invalidateQueries({ queryKey: ['user', 'combined', userId] })
      }
    },
  })

  return {
    // Session data (always available from NextAuth)
    user: session?.user,
    isAuthenticated: status === 'authenticated',
    isLoading: status === 'loading',

    // Combined data
    combinedData: combinedDataQuery.data,
    combinedLoading: combinedDataQuery.isLoading,
    combinedError: combinedDataQuery.error,

    // Profile data
    profile: combinedDataQuery.data?.profile,
    profileLoading: combinedDataQuery.isLoading,

    // Preferences data (ALWAYS from combined data)
    preferences: combinedDataQuery.data?.preferences,
    preferencesLoading: combinedDataQuery.isLoading,
    preferencesError: combinedDataQuery.error,

    // Profile actions
    updateProfile: updateProfileMutation.mutate,
    updateProfileAsync: updateProfileMutation.mutateAsync,
    isUpdatingProfile: updateProfileMutation.isPending,

    // Preferences actions (existing)
    updatePreferences: updatePreferencesMutation.mutate,
    updatePreferencesAsync: updatePreferencesMutation.mutateAsync,
    isUpdating: updatePreferencesMutation.isPending,

    // Utilities
    refetch: combinedDataQuery.refetch,
    refetchPreferences: combinedDataQuery.refetch, // Same as main refetch
  }
}

// Specialized hooks (backwards compatible)
export function useUserDisplay() {
  const { user, isAuthenticated, isLoading } = useUser()
  return { user, isAuthenticated, isLoading }
}

export function useUserPreferences() {
  const {
    preferences,
    preferencesLoading,
    preferencesError,
    updatePreferences,
    updatePreferencesAsync,
    isUpdating,
    refetchPreferences
  } = useUser()

  return {
    preferences,
    isLoading: preferencesLoading,
    error: preferencesError,
    updatePreferences,
    updatePreferencesAsync,
    isUpdating,
    refetchPreferences,
  }
}

export function useUpdateTheme() {
  const { updatePreferences, isUpdating } = useUser()
  return {
    updateTheme: (theme: string) => updatePreferences({ theme }),
    isUpdating
  }
}

// NEW: Profile-specific hook
export function useUserProfile() {
  const {
    profile,
    profileLoading,
    updateProfile,
    updateProfileAsync,
    isUpdatingProfile,
  } = useUser()

  return {
    profile,
    isLoading: profileLoading,
    updateProfile,
    updateProfileAsync,
    isUpdating: isUpdatingProfile,
  }
}
