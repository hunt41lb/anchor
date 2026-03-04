// @/types/workspace-forms.ts

import { z } from "zod"
import { CreateWorkspaceSchema, UpdateWorkspaceSchema } from "@/schemas/workspace"

export type CreateWorkspaceInput = z.input<typeof CreateWorkspaceSchema>
export type CreateWorkspaceOutput = z.output<typeof CreateWorkspaceSchema>

export type UpdateWorkspaceInput = z.input<typeof UpdateWorkspaceSchema>
export type UpdateWorkspaceOutput = z.output<typeof UpdateWorkspaceSchema>

// API Response Types (matching what the hooks return)
export interface WorkspaceListItem {
  id: string
  slug: string
  name: string
  description: string | null
  icon: string | null
  visibility: 'PUBLIC' | 'PRIVATE'
  createdBy: string
  createdAt: string
  updatedAt: string
  memberCount: number
  userRole: 'READ' | 'WRITE' | 'ADMIN'
  isCreator: boolean
}

// Individual workspace details (used in edit dialog)
export interface WorkspaceDetails {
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
  members?: Array<{
    id: string
    userId: string
    role: 'READ' | 'WRITE' | 'ADMIN'
    joinedAt: string
    user: {
      id: string
      name: string | null
      email: string | null
      image: string | null
    }
  }>
}

// Helper function to transform form input to API format (only needed for Create form)
export function transformCreateWorkspaceInput(input: CreateWorkspaceInput): CreateWorkspaceOutput {
  return {
    name: input.name,
    slug: input.slug,
    description: input.description,
    icon: input.icon,
    visibility: input.visibility || 'PRIVATE', // Ensure visibility is always set
  }
}
