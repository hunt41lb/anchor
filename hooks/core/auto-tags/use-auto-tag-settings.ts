// @/hooks/core/auto-tags/use-auto-tag-settings.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { logger } from '@/utils/logging/logger'
import type { 
  CreateAutoTagSettings, 
  UpdateAutoTagSettings 
} from '@/schemas/auto-tag-settings'
import type { AutoTagSettings } from '@prisma/client'

// =====================================
// Types
// =====================================

export interface AutoTagStats {
  totalBookmarks: number
  totalAutoTaggedBookmarks: number
  totalAutoCreatedTags: number
  domainTags: number
  subdomainTags: number
  lastAutoTaggedAt: Date | null
}

export interface AutoTagSettingsResponse {
  settings: AutoTagSettings | null
  isDefault: boolean
  stats?: AutoTagStats | null
}

export interface CreateAutoTagSettingsResponse {
  settings: AutoTagSettings
  message: string
}

export interface UpdateAutoTagSettingsResponse {
  settings: AutoTagSettings
  message: string
}

export interface DeleteAutoTagSettingsResponse {
  message: string
  deleted: boolean
}

// =====================================
// Query Keys
// =====================================

export const autoTagQueryKeys = {
  all: ['auto-tags'] as const,
  settings: (workspaceSlug: string) => 
    [...autoTagQueryKeys.all, 'settings', workspaceSlug] as const,
  settingsWithStats: (workspaceSlug: string) => 
    [...autoTagQueryKeys.all, 'settings', workspaceSlug, 'with-stats'] as const,
}

// =====================================
// API Functions
// =====================================

async function fetchAutoTagSettings(
  workspaceSlug: string, 
  includeStats = false
): Promise<AutoTagSettingsResponse> {
  const url = `/api/core/workspaces/${workspaceSlug}/auto-tag-settings${
    includeStats ? '?includeStats=true' : ''
  }`
  
  const response = await fetch(url)
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to fetch auto-tag settings')
  }
  
  return response.json()
}

async function createAutoTagSettings(
  workspaceSlug: string,
  data: CreateAutoTagSettings
): Promise<CreateAutoTagSettingsResponse> {
  const response = await fetch(`/api/core/workspaces/${workspaceSlug}/auto-tag-settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to create auto-tag settings')
  }
  
  return response.json()
}

async function updateAutoTagSettings(
  workspaceSlug: string,
  data: UpdateAutoTagSettings
): Promise<UpdateAutoTagSettingsResponse> {
  const response = await fetch(`/api/core/workspaces/${workspaceSlug}/auto-tag-settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to update auto-tag settings')
  }
  
  return response.json()
}

async function deleteAutoTagSettings(
  workspaceSlug: string
): Promise<DeleteAutoTagSettingsResponse> {
  const response = await fetch(`/api/core/workspaces/${workspaceSlug}/auto-tag-settings`, {
    method: 'DELETE',
  })
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to delete auto-tag settings')
  }
  
  return response.json()
}

// =====================================
// Query Hooks
// =====================================

/**
 * Fetch auto-tag settings for the current workspace
 */
export function useAutoTagSettings(workspaceSlug: string, includeStats = false) {
  return useQuery({
    queryKey: includeStats 
      ? autoTagQueryKeys.settingsWithStats(workspaceSlug)
      : autoTagQueryKeys.settings(workspaceSlug),
    queryFn: () => fetchAutoTagSettings(workspaceSlug, includeStats),
    enabled: !!workspaceSlug,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: (failureCount, error) => {
      // Don't retry on 404 (settings don't exist yet)
      if (error.message.includes('404')) return false
      return failureCount < 2
    },
  })
}

/**
 * Fetch auto-tag settings with statistics
 */
export function useAutoTagSettingsWithStats(workspaceSlug: string) {
  return useAutoTagSettings(workspaceSlug, true)
}

// =====================================
// Mutation Hooks
// =====================================

/**
 * Create auto-tag settings
 */
export function useCreateAutoTagSettings(workspaceSlug: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (data: CreateAutoTagSettings) => 
      createAutoTagSettings(workspaceSlug, data),
    onSuccess: (response) => {
      // Invalidate settings queries
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settings(workspaceSlug)
      })
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settingsWithStats(workspaceSlug)
      })
      
      toast.success(response.message || 'Auto-tag settings created successfully')
      logger.info('Auto-tag settings created', { workspaceSlug })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create auto-tag settings')
      logger.error('Failed to create auto-tag settings', { 
        error: error.message,
        workspaceSlug 
      })
    },
  })
}

/**
 * Update auto-tag settings
 */
export function useUpdateAutoTagSettings(workspaceSlug: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (data: UpdateAutoTagSettings) => 
      updateAutoTagSettings(workspaceSlug, data),
    onSuccess: (response) => {
      // Invalidate settings queries
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settings(workspaceSlug)
      })
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settingsWithStats(workspaceSlug)
      })
      
      toast.success(response.message || 'Auto-tag settings updated successfully')
      logger.info('Auto-tag settings updated', { workspaceSlug })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update auto-tag settings')
      logger.error('Failed to update auto-tag settings', { 
        error: error.message,
        workspaceSlug 
      })
    },
  })
}

/**
 * Delete auto-tag settings
 */
export function useDeleteAutoTagSettings(workspaceSlug: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: () => deleteAutoTagSettings(workspaceSlug),
    onSuccess: (response) => {
      // Invalidate settings queries
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settings(workspaceSlug)
      })
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settingsWithStats(workspaceSlug)
      })
      
      toast.success(response.message || 'Auto-tag settings deleted successfully')
      logger.info('Auto-tag settings deleted', { workspaceSlug })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete auto-tag settings')
      logger.error('Failed to delete auto-tag settings', { 
        error: error.message,
        workspaceSlug 
      })
    },
  })
}