// @/types/workspace-invites.ts

import { z } from "zod"
import { CreateInviteSchema, WorkspaceInviteSchema } from "@/schemas/workspace"

// Base invite types from schemas
export type WorkspaceInvite = z.infer<typeof WorkspaceInviteSchema>
export type CreateInvite = z.infer<typeof CreateInviteSchema>

// Extended types for API responses
export interface WorkspaceInviteListItem {
  id: string
  email: string
  role: 'READ' | 'WRITE' | 'ADMIN'
  createdAt: string
  expiresAt: string
  inviter: {
    id: string
    name: string | null
    email: string | null
  }
}

export interface ReceivedInviteListItem extends WorkspaceInviteListItem {
  workspace: {
    id: string
    slug: string
    name: string
    description: string | null
    icon: string | null
    visibility: 'PUBLIC' | 'PRIVATE'
  }
}

// API Request/Response types
export interface SendInviteRequest {
  workspaceSlug: string
  email: string
  role: 'READ' | 'WRITE' | 'ADMIN'
}

export interface SendInviteResponse {
  message: string
  invite: WorkspaceInviteListItem
}

export interface AcceptInviteRequest {
  inviteId: string
}

export interface AcceptInviteResponse {
  message: string
  workspace: {
    id: string
    slug: string
    name: string
  }
  role: 'READ' | 'WRITE' | 'ADMIN'
}

export interface InviteActionRequest {
  inviteId: string
}

export interface InviteActionResponse {
  message: string
}

export interface ResendInviteResponse {
  message: string
  invite: WorkspaceInviteListItem
}

// UI Component Props
export interface InviteFormData {
  email: string
  role: 'READ' | 'WRITE' | 'ADMIN'
}

export interface InviteNotificationData {
  id: string
  workspaceName: string
  role: string
  inviterName: string | null
  expiresAt: string
}

// Permission helpers - FIXED VERSION
export const INVITE_PERMISSIONS = {
  SEND: ['WRITE', 'ADMIN'] as const,
  CANCEL: ['WRITE', 'ADMIN'] as const,
  RESEND: ['WRITE', 'ADMIN'] as const,
} as const

export type InvitePermission = keyof typeof INVITE_PERMISSIONS
export type WorkspaceRole = 'READ' | 'WRITE' | 'ADMIN'

// Utility functions - FIXED VERSION
export function canPerformInviteAction(
  userRole: WorkspaceRole,
  action: InvitePermission
): boolean {
  const allowedRoles = INVITE_PERMISSIONS[action]
  return (allowedRoles as readonly string[]).includes(userRole)
}

export function formatInviteRole(role: string): string {
  const roleLabels = {
    read: 'Read',
    write: 'Write',
    admin: 'Admin'
  }
  return roleLabels[role.toLowerCase() as keyof typeof roleLabels] || role
}

export function getInviteRoleDescription(role: string): string {
  const descriptions = {
    read: 'Can view workspace and contents',
    write: 'Can view, add, and edit contents',
    admin: 'Full access including workspace management'
  }
  return descriptions[role.toLowerCase() as keyof typeof descriptions] || 'Unknown role'
}

export function calculateDaysUntilExpiration(expiresAt: string): number {
  const now = new Date()
  const expiry = new Date(expiresAt)
  const diffTime = expiry.getTime() - now.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  return Math.max(0, diffDays)
}

export function isInviteExpiringSoon(expiresAt: string, warningDays: number = 1): boolean {
  return calculateDaysUntilExpiration(expiresAt) <= warningDays
}
