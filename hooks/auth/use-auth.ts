// @/hooks/auth/use-auth.ts

"use client"

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { signIn, getSession } from 'next-auth/react'
import { toast } from 'sonner'
import { LoginSchema, RegisterSchema } from '@/schemas/auth'
import { logger } from '@/utils/logging/logger'

export function useLogin() {
  const router = useRouter()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      // Validate input
      const validation = LoginSchema.safeParse(credentials)
      if (!validation.success) {
        throw new Error('Invalid credentials')
      }

      // Attempt sign in
      const result = await signIn('credentials', {
        ...validation.data,
        redirect: false,
      })

      if (result?.error) {
        throw new Error(result.error === 'CredentialsSignin'
          ? 'Invalid email or password'
          : 'Login failed'
        )
      }

      // ✅ CRITICAL FIX: Don't wait for session, return immediately
      return { success: true }
    },

    onSuccess: async () => {
      // ✅ FAST NAVIGATION: Navigate immediately, don't wait for anything
      router.push('/dashboard')

      // Show success message
      toast.success("🎉 Welcome back!", {
        description: "Loading dashboard...",
        duration: 2000,
      })

      // ✅ BACKGROUND OPTIMIZATIONS: Do all the heavy lifting after navigation
      // This happens in the background while user sees the dashboard loading
      setTimeout(async () => {
        try {
          // Get fresh session data in background
          const session = await getSession()

          if (session?.user?.id) {
            // Update session cache
            queryClient.setQueryData(['session'], session)

            // Background prefetch (non-blocking)
            const prefetchPromises = [
              queryClient.prefetchQuery({
                queryKey: ['user', 'combined', session.user.id],
                queryFn: async () => {
                  const response = await fetch('/api/core/user')
                  if (!response.ok) throw new Error('Failed to prefetch user data')
                  return response.json()
                },
                staleTime: 5 * 60 * 1000,
              }),

              queryClient.prefetchQuery({
                queryKey: ['workspaces'],
                queryFn: async () => {
                  const response = await fetch('/api/core/workspaces')
                  if (!response.ok) throw new Error('Failed to prefetch workspaces')
                  return response.json()
                },
                staleTime: 5 * 60 * 1000,
              }),
            ]

            // Execute all prefetches (don't block UI)
            Promise.allSettled(prefetchPromises).then((results) => {
              logger.info('Login prefetch completed', {
                preferences: results[0]?.status === 'fulfilled' ? 'success' : 'failed',
                workspaces: results[1]?.status === 'fulfilled' ? 'success' : 'failed',
              })
            }).catch((error) => {
              logger.warn('Background prefetch error', error)
            })
          }

          // Refresh router to ensure middleware runs with fresh session
          router.refresh()

        } catch (error) {
          logger.warn('Background session refresh failed', error)
          // Don't show error to user since navigation already happened
        }
      }, 100) // Small delay to let navigation complete first
    },

    onError: (error) => {
      logger.error('Login failed', error)
      toast.error("Login failed", {
        description: error.message,
        duration: 4000,
      })
    },
  })
}

// Enhanced registration hook with fast navigation
export function useRegister() {
  const router = useRouter()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (formData: FormData) => {
      const credentials = {
        email: formData.get('email') as string,
        password: formData.get('password') as string,
        confirmPassword: formData.get('confirmPassword') as string,
        name: formData.get('name') as string,
        username: formData.get('username') as string,
      }

      // Validate input
      const validation = RegisterSchema.safeParse(credentials)
      if (!validation.success) {
        const errors = validation.error.format()
        throw new Error(JSON.stringify(errors))
      }

      // Call register API
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validation.data),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || 'Registration failed')
      }

      const result = await response.json()

      // Auto sign-in after registration
      const signInResult = await signIn('credentials', {
        email: validation.data.email,
        password: validation.data.password,
        redirect: false,
      })

      if (signInResult?.error) {
        throw new Error('Registration successful but auto sign-in failed')
      }

      return { user: result.user }
    },

    onSuccess: async () => {
      // ✅ FAST NAVIGATION: Navigate immediately
      router.push('/dashboard')

      toast.success("🎉 Account created successfully!", {
        description: "Welcome! Loading dashboard...",
        duration: 2000,
      })

      // Background session and data loading
      setTimeout(async () => {
        try {
          const session = await getSession()
          queryClient.setQueryData(['session'], session)

          // Prefetch new user data in background
          queryClient.prefetchQuery({
            queryKey: ['workspaces'],
            queryFn: async () => {
              const response = await fetch('/api/core/workspaces')
              if (!response.ok) throw new Error('Failed to prefetch workspaces')
              return response.json()
            },
            staleTime: 5 * 60 * 1000,
          }).then(() => {
            logger.info('New user data prefetched successfully')
          }).catch((error) => {
            logger.warn('New user prefetch failed', error)
          })

          router.refresh()
        } catch (error) {
          logger.warn('Background registration session refresh failed', error)
        }
      }, 100)
    },

    onError: (error) => {
      logger.error('Registration failed', error)

      let errorMessage = 'Registration failed'
      try {
        const parsed = JSON.parse(error.message)
        if (parsed.email) errorMessage = parsed.email[0]
        else if (parsed.username) errorMessage = parsed.username[0]
      } catch {
        errorMessage = error.message
      }

      toast.error("Registration failed", {
        description: errorMessage,
        duration: 4000,
      })
    },
  })
}

// Enhanced logout with selective cache clearing
export function useLogout() {
  const router = useRouter()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      const { signOut } = await import('next-auth/react')
      await signOut({ redirect: false })
    },

    onSuccess: () => {
      // OPTIMIZATION: Selective cache cleanup instead of clearing everything
      queryClient.removeQueries({ queryKey: ['workspaces'] })
      queryClient.removeQueries({ queryKey: ['user'] })
      queryClient.removeQueries({ queryKey: ['session'] })

      // Navigate to login
      router.push('/login')
      router.refresh()

      toast.success("Signed out successfully")
    },
  })
}

// Helper hook to check prefetch status
export function usePrefetchStatus() {
  const queryClient = useQueryClient()

  return {
    preferencesLoaded: !!queryClient.getQueryData(['user', 'preferences']),
    workspacesLoaded: !!queryClient.getQueryData(['workspaces']),
    profileLoaded: !!queryClient.getQueryData(['user', 'profile']),
  }
}
