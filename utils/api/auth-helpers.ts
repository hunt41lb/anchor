// @/utils/api/auth-helpers.ts

import { auth } from '@/auth'
import { NextResponse } from 'next/server'
import { logger } from '@/utils/logging/logger'
import type { Session } from 'next-auth'

// =====================================
// Core Authentication Utilities
// =====================================

/**
 * Standard authentication result interface
 */
interface AuthResult {
  session: Session
  userId: string
  userEmail: string
}

/**
 * Require authentication for API routes
 * Throws NextResponse on failure (can be returned directly)
 *
 * @param context - Optional context for logging (e.g., "workspace invite", "member management")
 * @returns Promise<AuthResult> - Session data and user info
 *
 * @example
 * ```typescript
 * // In any API route:
 * const { userId, userEmail } = await requireAuth("send workspace invite")
 * ```
 */
export async function requireAuth(context?: string): Promise<AuthResult> {
  const session = await auth()

  if (!session?.user?.id) {
    const message = context ? `Unauthorized access to ${context}` : "Unauthorized access"
    logger.warn(message, { context })

    throw new NextResponse(
      JSON.stringify({ error: 'Unauthorized' }),
      {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      }
    )
  }

  // Ensure we have email (required for some operations)
  if (!session.user.email) {
    const message = context ? `Missing email for ${context}` : "Missing user email"
    logger.warn(message, { userId: session.user.id, context })

    throw new NextResponse(
      JSON.stringify({ error: 'User email required' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      }
    )
  }

  return {
    session,
    userId: session.user.id,
    userEmail: session.user.email
  }
}

/**
 * Create standardized error responses
 */
export class ApiError extends Error {
  constructor(
    public message: string,
    public status: number = 500,
    public code?: string
  ) {
    super(message)
    this.name = 'ApiError'
  }

  toResponse(): NextResponse {
    return new NextResponse(
      JSON.stringify({
        error: this.message,
        ...(this.code && { code: this.code })
      }),
      {
        status: this.status,
        headers: { 'Content-Type': 'application/json' }
      }
    )
  }
}

/**
 * Handle API errors consistently
 */
export function handleApiError(error: unknown, defaultMessage: string = 'Internal server error'): NextResponse {
  if (error instanceof ApiError) {
    return error.toResponse()
  }

  if (error instanceof NextResponse) {
    return error
  }

  // Log unexpected errors
  logger.error('Unexpected API error', error)

  return new NextResponse(
    JSON.stringify({ error: defaultMessage }),
    {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    }
  )
}

/**
 * Common API error factories
 */
export const ApiErrors = {
  unauthorized: (context?: string) => new ApiError(
    context ? `Unauthorized access to ${context}` : 'Unauthorized',
    401,
    'UNAUTHORIZED'
  ),

  forbidden: (context?: string) => new ApiError(
    context ? `Insufficient permissions for ${context}` : 'Insufficient permissions',
    403,
    'FORBIDDEN'
  ),

  notFound: (resource?: string) => new ApiError(
    resource ? `${resource} not found` : 'Resource not found',
    404,
    'NOT_FOUND'
  ),

  conflict: (message: string) => new ApiError(
    message,
    409,
    'CONFLICT'
  ),

  validation: (message: string) => new ApiError(
    message,
    400,
    'VALIDATION_ERROR'
  )
} as const
