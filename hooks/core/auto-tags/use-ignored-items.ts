// @/hooks/core/auto-tags/use-ignored-items.ts

"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { logger } from '@/utils/logging/logger'
import { autoTagQueryKeys } from './use-auto-tag-settings'

// =====================================
// Types
// =====================================

export type IgnoredItemType = 'domain' | 'subdomain'

export interface IgnoredItemsResponse {
  ignoredDomains: string[]
  ignoredSubdomains: string[]
  isDefault: boolean
}

export interface AddIgnoredItemRequest {
  type: IgnoredItemType
  value: string
}

export interface RemoveIgnoredItemRequest {
  type: IgnoredItemType
  value: string
}

export interface AddIgnoredItemResponse {
  settings: {
    ignoredDomains: string[]
    ignoredSubdomains: string[]
  }
  added: {
    type: IgnoredItemType
    value: string
  }
  message: string
}

export interface RemoveIgnoredItemResponse {
  settings: {
    ignoredDomains: string[]
    ignoredSubdomains: string[]
  }
  removed: {
    type: IgnoredItemType
    value: string
  }
  message: string
}

// =====================================
// Query Keys
// =====================================

export const ignoredItemsQueryKeys = {
  all: ['ignored-items'] as const,
  items: (workspaceSlug: string) => 
    [...ignoredItemsQueryKeys.all, workspaceSlug] as const,
}

// =====================================
// API Functions
// =====================================

async function fetchIgnoredItems(
  workspaceSlug: string
): Promise<IgnoredItemsResponse> {
  const response = await fetch(`/api/core/workspaces/${workspaceSlug}/auto-tag-settings/ignored`)
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to fetch ignored items')
  }
  
  return response.json()
}

async function addIgnoredItem(
  workspaceSlug: string,
  data: AddIgnoredItemRequest
): Promise<AddIgnoredItemResponse> {
  const response = await fetch(`/api/core/workspaces/${workspaceSlug}/auto-tag-settings/ignored`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || `Failed to add ${data.type}`)
  }
  
  return response.json()
}

async function removeIgnoredItem(
  workspaceSlug: string,
  data: RemoveIgnoredItemRequest
): Promise<RemoveIgnoredItemResponse> {
  const response = await fetch(`/api/core/workspaces/${workspaceSlug}/auto-tag-settings/ignored`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || `Failed to remove ${data.type}`)
  }
  
  return response.json()
}

// =====================================
// Query Hooks
// =====================================

/**
 * Fetch ignored domains and subdomains for the current workspace
 */
export function useIgnoredItems(workspaceSlug: string) {
  return useQuery({
    queryKey: ignoredItemsQueryKeys.items(workspaceSlug),
    queryFn: () => fetchIgnoredItems(workspaceSlug),
    enabled: !!workspaceSlug,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: (failureCount, error) => {
      // Don't retry on 404 (settings don't exist yet)
      if (error.message.includes('404')) return false
      return failureCount < 2
    },
  })
}

// =====================================
// Mutation Hooks
// =====================================

/**
 * Add a domain to the ignored list
 */
export function useAddIgnoredDomain(workspaceSlug: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (domain: string) => 
      addIgnoredItem(workspaceSlug, { type: 'domain', value: domain }),
    onSuccess: (response) => {
      // Invalidate ignored items and settings queries
      queryClient.invalidateQueries({
        queryKey: ignoredItemsQueryKeys.items(workspaceSlug)
      })
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settings(workspaceSlug)
      })
      
      toast.success(response.message)
      logger.info('Added ignored domain', { 
        domain: response.added.value,
        workspaceSlug 
      })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to add ignored domain')
      logger.error('Failed to add ignored domain', { 
        error: error.message,
        workspaceSlug 
      })
    },
  })
}

/**
 * Add a subdomain to the ignored list
 */
export function useAddIgnoredSubdomain(workspaceSlug: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (subdomain: string) => 
      addIgnoredItem(workspaceSlug, { type: 'subdomain', value: subdomain }),
    onSuccess: (response) => {
      // Invalidate ignored items and settings queries
      queryClient.invalidateQueries({
        queryKey: ignoredItemsQueryKeys.items(workspaceSlug)
      })
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settings(workspaceSlug)
      })
      
      toast.success(response.message)
      logger.info('Added ignored subdomain', { 
        subdomain: response.added.value,
        workspaceSlug 
      })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to add ignored subdomain')
      logger.error('Failed to add ignored subdomain', { 
        error: error.message,
        workspaceSlug 
      })
    },
  })
}

/**
 * Remove a domain from the ignored list
 */
export function useRemoveIgnoredDomain(workspaceSlug: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (domain: string) => 
      removeIgnoredItem(workspaceSlug, { type: 'domain', value: domain }),
    onSuccess: (response) => {
      // Invalidate ignored items and settings queries
      queryClient.invalidateQueries({
        queryKey: ignoredItemsQueryKeys.items(workspaceSlug)
      })
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settings(workspaceSlug)
      })
      
      toast.success(response.message)
      logger.info('Removed ignored domain', { 
        domain: response.removed.value,
        workspaceSlug 
      })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to remove ignored domain')
      logger.error('Failed to remove ignored domain', { 
        error: error.message,
        workspaceSlug 
      })
    },
  })
}

/**
 * Remove a subdomain from the ignored list
 */
export function useRemoveIgnoredSubdomain(workspaceSlug: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (subdomain: string) => 
      removeIgnoredItem(workspaceSlug, { type: 'subdomain', value: subdomain }),
    onSuccess: (response) => {
      // Invalidate ignored items and settings queries
      queryClient.invalidateQueries({
        queryKey: ignoredItemsQueryKeys.items(workspaceSlug)
      })
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settings(workspaceSlug)
      })
      
      toast.success(response.message)
      logger.info('Removed ignored subdomain', { 
        subdomain: response.removed.value,
        workspaceSlug 
      })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to remove ignored subdomain')
      logger.error('Failed to remove ignored subdomain', { 
        error: error.message,
        workspaceSlug 
      })
    },
  })
}

/**
 * Generic hook for adding ignored items (domains or subdomains)
 */
export function useAddIgnoredItem(workspaceSlug: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (data: AddIgnoredItemRequest) => 
      addIgnoredItem(workspaceSlug, data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({
        queryKey: ignoredItemsQueryKeys.items(workspaceSlug)
      })
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settings(workspaceSlug)
      })
      
      toast.success(response.message)
      logger.info('Added ignored item', { 
        type: response.added.type,
        value: response.added.value,
        workspaceSlug 
      })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to add ignored item')
      logger.error('Failed to add ignored item', { 
        error: error.message,
        workspaceSlug 
      })
    },
  })
}

/**
 * Generic hook for removing ignored items (domains or subdomains)
 */
export function useRemoveIgnoredItem(workspaceSlug: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (data: RemoveIgnoredItemRequest) => 
      removeIgnoredItem(workspaceSlug, data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({
        queryKey: ignoredItemsQueryKeys.items(workspaceSlug)
      })
      queryClient.invalidateQueries({
        queryKey: autoTagQueryKeys.settings(workspaceSlug)
      })
      
      toast.success(response.message)
      logger.info('Removed ignored item', { 
        type: response.removed.type,
        value: response.removed.value,
        workspaceSlug 
      })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to remove ignored item')
      logger.error('Failed to remove ignored item', { 
        error: error.message,
        workspaceSlug 
      })
    },
  })
}