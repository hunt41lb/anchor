// @/hooks/core/workspaces/use-slug-check.ts

"use client"

import { useQuery, useMutation } from '@tanstack/react-query'
import { useState, useEffect, useCallback } from 'react'
import { generateSlugFromName } from '@/schemas/workspace'
import { logger } from '@/utils/logging/logger'

// Types for API responses
interface SlugCheckResponse {
  available: boolean
  slug?: string
  error?: string
  reason?: 'reserved' | 'exists'
  suggestions?: string[]
  message?: string
}

interface SlugCheckRequest {
  slug: string
  excludeWorkspaceId?: string
  generateFromName?: string
}

// Hook for real-time slug availability checking
export function useSlugCheck() {
  const [currentSlug, setCurrentSlug] = useState<string>('')
  const [debouncedSlug, setDebouncedSlug] = useState<string>('')

  // Debounce slug changes to avoid excessive API calls
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSlug(currentSlug)
    }, 500) // 500ms debounce

    return () => clearTimeout(timer)
  }, [currentSlug])

  // Query to check slug availability
  const slugCheckQuery = useQuery<SlugCheckResponse>({
    queryKey: ['slug-check', debouncedSlug],
    queryFn: async (): Promise<SlugCheckResponse> => {
      if (!debouncedSlug || debouncedSlug.length < 3) {
        return {
          available: false,
          error: 'Slug must be at least 3 characters',
          suggestions: []
        }
      }

      logger.info('Checking slug availability', { slug: debouncedSlug })

      const response = await fetch('/api/core/workspaces/slugs/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: debouncedSlug }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        logger.error('Slug check failed', {
          slug: debouncedSlug,
          status: response.status,
          error: errorData
        })

        return {
          available: false,
          error: errorData.error || 'Failed to check slug availability',
          suggestions: errorData.suggestions || []
        }
      }

      const result = await response.json()
      logger.info('Slug check completed', {
        slug: debouncedSlug,
        available: result.available,
        reason: result.reason
      })

      return result
    },
    enabled: debouncedSlug.length >= 3, // Only check slugs with 3+ characters
    staleTime: 30 * 1000, // 30 seconds - slugs don't change frequently
    retry: 1, // Only retry once on failure
  })

  // Mutation for checking multiple slugs or with additional parameters
  const slugCheckMutation = useMutation<SlugCheckResponse, Error, SlugCheckRequest>({
    mutationFn: async (request: SlugCheckRequest): Promise<SlugCheckResponse> => {
      logger.info('Manual slug check', { request })

      const response = await fetch('/api/core/workspaces/slugs/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      })

      if (!response.ok) {
        const errorData = await response.json()
        logger.error('Manual slug check failed', {
          request,
          status: response.status,
          error: errorData
        })
        throw new Error(errorData.error || 'Failed to check slug availability')
      }

      return response.json()
    },
  })

  // Helper function to check a specific slug
  const checkSlug = useCallback((slug: string, excludeWorkspaceId?: string) => {
    return slugCheckMutation.mutateAsync({ slug, excludeWorkspaceId })
  }, [slugCheckMutation])

  // Helper function to generate and check slug from name
  const checkFromName = useCallback((name: string, excludeWorkspaceId?: string) => {
    const generatedSlug = generateSlugFromName(name)
    setCurrentSlug(generatedSlug)
    return slugCheckMutation.mutateAsync({
      slug: generatedSlug,
      generateFromName: name,
      excludeWorkspaceId
    })
  }, [slugCheckMutation])

  return {
    // Current state
    slug: currentSlug,
    setSlug: setCurrentSlug,
    isChecking: slugCheckQuery.isFetching || slugCheckMutation.isPending,

    // Results
    result: slugCheckQuery.data,
    isAvailable: slugCheckQuery.data?.available === true,
    error: slugCheckQuery.data?.error || slugCheckQuery.error?.message,
    suggestions: slugCheckQuery.data?.suggestions || [],

    // Actions
    checkSlug,
    checkFromName,

    // Utilities
    generateFromName: (name: string) => {
      const generatedSlug = generateSlugFromName(name)
      setCurrentSlug(generatedSlug)
      return generatedSlug
    },
    reset: () => {
      setCurrentSlug('')
      setDebouncedSlug('')
    }
  }
}

// Hook for form integration with slug validation - FIXED VERSION
export function useSlugValidation(initialSlug?: string, excludeWorkspaceId?: string) {
  const [slug, setSlug] = useState(initialSlug || '')
  const [touched, setTouched] = useState(false) // FIX: Added state for touched

  const slugCheck = useSlugCheck()

  // Update slug check when slug changes
  useEffect(() => {
    if (slug !== slugCheck.slug) {
      slugCheck.setSlug(slug)
    }
  }, [slug, slugCheck])

  const handleSlugChange = useCallback((newSlug: string) => {
    setSlug(newSlug)
    setTouched(true) // Mark as touched when manually changed
  }, [])

  const handleNameChange = useCallback((name: string) => {
    if (!touched) {
      // Auto-generate slug from name if user hasn't manually set slug
      const generatedSlug = slugCheck.generateFromName(name)
      setSlug(generatedSlug)
    }
  }, [touched, slugCheck])

  const validateSlug = useCallback(async () => {
    if (!slug) return { valid: false, error: 'Slug is required' }

    try {
      const result = await slugCheck.checkSlug(slug, excludeWorkspaceId)
      return {
        valid: result.available,
        error: result.error,
        suggestions: result.suggestions || []
      }
    } catch (error) {
      return {
        valid: false,
        error: error instanceof Error ? error.message : 'Validation failed',
        suggestions: []
      }
    }
  }, [slug, excludeWorkspaceId, slugCheck])

  return {
    // Slug state
    slug,
    setSlug: handleSlugChange,
    touched,
    setTouched, // FIX: Added missing setTouched method

    // Validation state
    isChecking: slugCheck.isChecking,
    isAvailable: slugCheck.isAvailable,
    error: touched ? slugCheck.error : undefined,
    suggestions: slugCheck.suggestions,

    // Actions
    handleNameChange,
    validateSlug,
    reset: () => {
      setSlug('')
      setTouched(false)
      slugCheck.reset()
    }
  }
}

// Hook for getting slug suggestions
export function useSlugSuggestions(baseName: string) {
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const generateSuggestions = useCallback(async () => {
    if (!baseName) {
      setSuggestions([])
      return
    }

    setIsLoading(true)
    logger.info('Generating slug suggestions', { baseName })

    try {
      const baseSlug = generateSlugFromName(baseName)

      // Try the base slug first
      const response = await fetch('/api/core/workspaces/slugs/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: baseSlug }),
      })

      if (response.ok) {
        const result = await response.json()
        if (!result.available && result.suggestions) {
          setSuggestions([baseSlug, ...result.suggestions])
        } else if (result.available) {
          setSuggestions([baseSlug])
        }
      }
    } catch (error) {
      logger.error('Failed to generate slug suggestions', error)
      setSuggestions([generateSlugFromName(baseName)])
    } finally {
      setIsLoading(false)
    }
  }, [baseName])

  useEffect(() => {
    generateSuggestions()
  }, [generateSuggestions])

  return {
    suggestions,
    isLoading,
    refresh: generateSuggestions
  }
}
