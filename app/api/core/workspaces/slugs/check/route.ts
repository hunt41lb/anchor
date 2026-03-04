// @/app/api/core/workspaces/slugs/check/route.ts

import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import {
  WORKSPACE_SLUG_REGEX,
  WORKSPACE_VALIDATION_CONSTRAINTS,
  WORKSPACE_VALIDATION_MESSAGES,
  isSlugReserved,
  generateSlugFromName
} from '@/schemas/workspace'
import { logger } from '@/utils/logging/logger'

// Schema for slug check request
const SlugCheckSchema = z.object({
  slug: z.string()
    .min(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.slug.min, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.min,
    })
    .max(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.slug.max, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.max,
    })
    .regex(WORKSPACE_SLUG_REGEX, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.invalid,
    }),
  // Optional: exclude this workspace ID from uniqueness check (for updates)
  excludeWorkspaceId: z.string().optional(),
  // Optional: generate slug from name if provided
  generateFromName: z.string().optional()
})

// POST /api/core/workspaces/slugs/check - Check slug availability
export async function POST(request: Request) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      logger.warn("Unauthorized access to slug check")
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = session.user.id

    // Parse and validate the request body
    const body = await request.json()

    // If generateFromName is provided, generate slug first
    let requestData = body
    if (body.generateFromName && !body.slug) {
      requestData = {
        ...body,
        slug: generateSlugFromName(body.generateFromName)
      }
    }

    const validation = SlugCheckSchema.safeParse(requestData)

    if (!validation.success) {
      logger.warn("Invalid slug check data", {
        userId,
        errors: validation.error.format()
      })

      return NextResponse.json({
        available: false,
        error: 'Invalid slug format',
        details: validation.error.format(),
        suggestions: []
      }, { status: 400 })
    }

    const { slug, excludeWorkspaceId } = validation.data

    // Check if slug is reserved
    if (isSlugReserved(slug)) {
      logger.info("Slug check - reserved slug attempted", { userId, slug })

      return NextResponse.json({
        available: false,
        error: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.reserved,
        reason: 'reserved',
        suggestions: await generateSlugSuggestions(slug)
      })
    }

    // Check if slug exists in database
    const whereClause: {
      slug: string;
      NOT?: { id: string };
    } = { slug }

    if (excludeWorkspaceId) {
      whereClause.NOT = { id: excludeWorkspaceId }
    }

    const existingWorkspace = await prisma.workspace.findFirst({
      where: whereClause,
      select: { id: true, name: true }
    })

    if (existingWorkspace) {
      logger.info("Slug check - slug already exists", { userId, slug })

      return NextResponse.json({
        available: false,
        error: 'Slug already exists',
        reason: 'exists',
        suggestions: await generateSlugSuggestions(slug)
      })
    }

    // Slug is available
    logger.info("Slug check - slug available", { userId, slug })

    return NextResponse.json({
      available: true,
      slug: slug,
      message: 'Slug is available'
    })

  } catch (error) {
    logger.error('Failed to check slug availability', error)
    return NextResponse.json({
      available: false,
      error: 'Failed to check slug availability',
      suggestions: []
    }, { status: 500 })
  }
}

// Helper function to generate alternative slug suggestions
async function generateSlugSuggestions(baseSlug: string, maxSuggestions: number = 5): Promise<string[]> {
  const suggestions: string[] = []

  try {
    // Generate numbered variations
    for (let i = 1; suggestions.length < maxSuggestions && i <= 10; i++) {
      const candidate = `${baseSlug}-${i}`

      // Skip if reserved
      if (isSlugReserved(candidate)) continue

      // Check if available
      const exists = await prisma.workspace.findUnique({
        where: { slug: candidate },
        select: { id: true }
      })

      if (!exists) {
        suggestions.push(candidate)
      }
    }

    // If we still need more suggestions, try some variations
    if (suggestions.length < maxSuggestions) {
      const variations = [
        `${baseSlug}-team`,
        `${baseSlug}-workspace`,
        `${baseSlug}-group`,
        `my-${baseSlug}`,
        `${baseSlug}-hub`
      ]

      for (const variation of variations) {
        if (suggestions.length >= maxSuggestions) break

        // Skip if reserved or already suggested
        if (isSlugReserved(variation) || suggestions.includes(variation)) continue

        // Check if available
        const exists = await prisma.workspace.findUnique({
          where: { slug: variation },
          select: { id: true }
        })

        if (!exists) {
          suggestions.push(variation)
        }
      }
    }

    return suggestions
  } catch (error) {
    logger.error('Failed to generate slug suggestions', error)
    return [] // Return empty array on error
  }
}

// GET /api/core/workspaces/slugs/check?slug=example - Quick check via query params
export async function GET(request: Request) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const slug = searchParams.get('slug')
    const excludeWorkspaceId = searchParams.get('excludeWorkspaceId')

    if (!slug) {
      return NextResponse.json({
        available: false,
        error: 'Slug parameter is required'
      }, { status: 400 })
    }

    // Reuse POST logic by calling it internally
    const postResponse = await POST(new Request(request.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug,
        excludeWorkspaceId: excludeWorkspaceId || undefined
      })
    }))

    return postResponse

  } catch (error) {
    logger.error('Failed to check slug availability via GET', error)
    return NextResponse.json({
      available: false,
      error: 'Failed to check slug availability'
    }, { status: 500 })
  }
}
