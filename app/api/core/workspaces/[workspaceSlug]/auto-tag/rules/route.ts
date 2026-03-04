// @/app/api/core/workspaces/[workspaceSlug]/auto-tag/rules/route.ts

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  CreateAutoTagRuleSchema,
  AutoTagRuleFilterSchema
} from "@/schemas/auto-tag-rules";
import {
  validatePatterns,
  sanitizeString
} from "@/utils/api/auto-tag-rules/validators";
import { requireAuth } from "@/utils/api/auth-helpers";
import { requireWorkspaceAccess } from "@/utils/api/workspaces/workspace-access-helpers";
import { WorkspaceRole, AutoTagRuleType } from "@prisma/client";

// Type for Prisma result with includes
type AutoTagRuleWithIncludes = {
  id: string;
  name: string;
  description: string | null;
  type: AutoTagRuleType;
  pattern: string;
  matchType: string;
  isActive: boolean;
  priority: number;
  autoCreateTag: boolean;
  appliedCount: number;
  lastAppliedAt: Date | null;
  workspaceId: string;
  createdAt: Date;
  updatedAt: Date;
  primaryTag: {
    id: string;
    slug: string;
    name: string;
    color: string;
    isDefault: boolean;
  } | null;
  additionalTags: Array<{
    tag: {
      id: string;
      slug: string;
      name: string;
      color: string;
    };
  }>;
};

// GET /api/core/workspaces/[workspaceSlug]/auto-tag/rules - List auto-tag rules
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const { workspaceSlug } = await context.params;

    // Check workspace access (READ role can view auto-tag rules)
    const access = await requireWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.READ
    );
    const workspace = access.workspace;

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const querySchema = AutoTagRuleFilterSchema.omit({ workspaceSlug: true }).extend({
      isActive: z.coerce.boolean().optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(1000).default(50),
    });

    // Helper to get non-null query parameter
    const getParam = (key: string): string | undefined => {
      const value = searchParams.get(key)
      return value === null ? undefined : value
    }

    // Build query object, filtering out null values
    const queryData = {
      type: getParam('type'),
      isActive: getParam('isActive'),
      tagId: getParam('tagId'),
      tagSlug: getParam('tagSlug'),
      page: getParam('page') || '1',
      limit: getParam('limit') || '50',
    };

    const query = querySchema.parse(queryData);

    const { page = 1, limit = 50 } = query;
    const offset = (page - 1) * limit;

    // Build where clause for filtering
    const whereClause: {
      workspaceId: string;
      createdById: string;
      type?: AutoTagRuleType;
      isActive?: boolean;
      primaryTagId?: string;
    } = {
      workspaceId: workspace.id,
      createdById: userId,
    };

    if (query.type) {
      whereClause.type = query.type;
    }

    if (query.isActive !== undefined) {
      whereClause.isActive = query.isActive;
    }

    // Handle both tagId (new) and tagSlug (legacy) parameters
    if (query.tagId) {
      whereClause.primaryTagId = query.tagId;
    } else if (query.tagSlug) {
      // Legacy support: find tag by slug
      const tag = await prisma.tag.findFirst({
        where: {
          workspaceId: workspace.id,
          slug: query.tagSlug,
        },
      });
      if (tag) {
        whereClause.primaryTagId = tag.id;
      }
    }

    // Get auto-tag rules with tag information
    const [rules, total] = await Promise.all([
      prisma.autoTagRule.findMany({
        where: whereClause,
        include: {
          primaryTag: {
            select: {
              id: true,
              slug: true,
              name: true,
              color: true,
              isDefault: true,
            },
          },
          additionalTags: {
            include: {
              tag: {
                select: {
                  id: true,
                  slug: true,
                  name: true,
                  color: true,
                },
              },
            },
            orderBy: {
              position: 'asc',
            },
          },
        },
        orderBy: [
          { priority: 'desc' }, // Higher priority first
          { createdAt: 'desc' },
        ],
        skip: offset,
        take: limit,
      }),
      prisma.autoTagRule.count({ where: whereClause }),
    ]);

    // Transform the response for backward compatibility
    const transformedRules = rules.map((rule: AutoTagRuleWithIncludes) => {
      // Parse patterns - check if it's a JSON array or single string
      let patternsArray: string[];
      try {
        // Try to parse as JSON array first
        if (rule.pattern.startsWith('[')) {
          patternsArray = JSON.parse(rule.pattern);
        } else {
          // Single pattern
          patternsArray = [rule.pattern];
        }
      } catch {
        // Fallback to single pattern if JSON parse fails
        patternsArray = [rule.pattern];
      }

      return {
        id: rule.id,
        name: rule.name,
        description: rule.description,
        type: rule.type,
        pattern: rule.pattern,
        matchType: rule.matchType,
        // Support multiple patterns
        patterns: {
          patterns: patternsArray,
          caseSensitive: rule.matchType === 'EXACT',
          exactMatch: rule.matchType === 'EXACT',
        },
        isActive: rule.isActive,
      priority: rule.priority,
      autoCreateTag: rule.autoCreateTag,
      appliedCount: rule.appliedCount,
      lastAppliedAt: rule.lastAppliedAt,
      workspaceId: rule.workspaceId,
      workspaceSlug: workspace.slug, // Add for backward compatibility
      createdAt: rule.createdAt,
      updatedAt: rule.updatedAt,
      // Primary tag (main tag that gets applied)
      tag: rule.primaryTag ? {
        id: rule.primaryTag.id,
        slug: rule.primaryTag.slug,
        name: rule.primaryTag.name,
        color: rule.primaryTag.color,
        isDefault: rule.primaryTag.isDefault,
      } : null,
        // Additional tags
        additionalTags: rule.additionalTags.map((at) => at.tag),
      };
    });

    return NextResponse.json({
      success: true,
      data: transformedRules,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });

  } catch (error) {
    console.error('Error fetching auto-tag rules:', error);

    if (error instanceof Error) {
      if (error.message.includes('Unauthorized')) {
        return NextResponse.json(
          { success: false, error: 'Authentication required' },
          { status: 401 }
        );
      }
      if (error.message.includes('Workspace not found') || error.message.includes('Access denied')) {
        return NextResponse.json(
          { success: false, error: 'Workspace not found or access denied' },
          { status: 404 }
        );
      }
    }

    return NextResponse.json(
      { success: false, error: 'Failed to fetch auto-tag rules' },
      { status: 500 }
    );
  }
}

// POST /api/core/workspaces/[workspaceSlug]/auto-tag/rules - Create new auto-tag rule
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ workspaceSlug: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const { workspaceSlug } = await context.params;

    // Check workspace access (WRITE role required for creating auto-tag rules)
    const access = await requireWorkspaceAccess(
      workspaceSlug,
      userId,
      WorkspaceRole.WRITE
    );
    const workspace = access.workspace;

    // Parse and validate request body
    const body = await request.json();
    const validatedData = CreateAutoTagRuleSchema.parse(body);

    // Handle patterns - support multiple patterns stored as JSON
    let pattern: string;
    let patternsToValidate: string[];
    let matchType = validatedData.matchType;

    if (validatedData.patterns && validatedData.patterns.patterns.length > 0) {
      // Multiple patterns from patterns array
      const validPatterns = validatedData.patterns.patterns.filter(p => p.trim().length > 0);
      patternsToValidate = validPatterns;

      // Store as JSON array if multiple patterns, otherwise as single string
      pattern = validPatterns.length > 1
        ? JSON.stringify(validPatterns)
        : validPatterns[0];

      if (validatedData.patterns.exactMatch) {
        matchType = 'EXACT';
      } else if (validatedData.patterns.caseSensitive) {
        matchType = 'EXACT';
      }
    } else if (validatedData.pattern) {
      // Single pattern
      pattern = validatedData.pattern;
      patternsToValidate = [pattern];
    } else {
      return NextResponse.json(
        { success: false, error: 'Pattern is required' },
        { status: 400 }
      );
    }

    // Validate all patterns based on type
    const patternValidation = validatePatterns(
      validatedData.type,
      patternsToValidate
    );

    if (!patternValidation.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid patterns',
          details: patternValidation.errors,
        },
        { status: 400 }
      );
    }

    // Handle tag resolution (backward compatibility for tagSlug/tagWorkspaceSlug)
    let primaryTagId: string | null = validatedData.primaryTagId || null;

    if (!primaryTagId && validatedData.tagSlug) {
      // Legacy support: find or create tag by slug
      const tagWorkspaceId = validatedData.tagWorkspaceSlug
        ? (await prisma.workspace.findUnique({
            where: { slug: validatedData.tagWorkspaceSlug }
          }))?.id
        : workspace.id;

      if (tagWorkspaceId) {
        const existingTag = await prisma.tag.findFirst({
          where: {
            workspaceId: tagWorkspaceId,
            slug: validatedData.tagSlug,
          },
        });

        if (existingTag) {
          primaryTagId = existingTag.id;
        } else if (validatedData.autoCreateTag !== false) {
          // Auto-create tag if it doesn't exist
          const newTag = await prisma.tag.create({
            data: {
              workspaceId: tagWorkspaceId,
              slug: validatedData.tagSlug,
              name: validatedData.tagSlug,
              color: '#3B82F6', // Default color
              isAutoCreated: true,
            },
          });
          primaryTagId = newTag.id;
        }
      }
    }

    // Sanitize inputs
    const sanitizedData = {
      name: sanitizeString(validatedData.name),
      description: validatedData.description ? sanitizeString(validatedData.description) : null,
      pattern,
      matchType,
      isActive: validatedData.isActive !== undefined ? validatedData.isActive : true,
      priority: validatedData.priority || 0,
      autoCreateTag: validatedData.autoCreateTag !== undefined ? validatedData.autoCreateTag : true,
    };

    // Check if rule name already exists for this user in this workspace
    const existingRule = await prisma.autoTagRule.findFirst({
      where: {
        name: sanitizedData.name,
        workspaceId: workspace.id,
        createdById: userId,
      },
    });

    if (existingRule) {
      return NextResponse.json(
        {
          success: false,
          error: 'An auto-tag rule with this name already exists in this workspace',
        },
        { status: 409 }
      );
    }

    // Create the auto-tag rule
    const rule = await prisma.autoTagRule.create({
      data: {
        name: sanitizedData.name,
        description: sanitizedData.description,
        type: validatedData.type,
        pattern: sanitizedData.pattern,
        matchType: sanitizedData.matchType,
        primaryTagId,
        isActive: sanitizedData.isActive,
        priority: sanitizedData.priority,
        autoCreateTag: sanitizedData.autoCreateTag,
        workspaceId: workspace.id,
        createdById: userId,
        // Handle additional tags if provided
        additionalTags: validatedData.additionalTagIds ? {
          create: validatedData.additionalTagIds.map((tagId, index) => ({
            tagId,
            position: index,
          })),
        } : undefined,
      },
      include: {
        primaryTag: {
          select: {
            id: true,
            slug: true,
            name: true,
            color: true,
            isDefault: true,
          },
        },
        additionalTags: {
          include: {
            tag: {
              select: {
                id: true,
                slug: true,
                name: true,
                color: true,
              },
            },
          },
          orderBy: {
            position: 'asc',
          },
        },
      },
    });

    // Parse patterns for response
    let patternsArray: string[];
    try {
      // Try to parse as JSON array first
      if (rule.pattern.startsWith('[')) {
        patternsArray = JSON.parse(rule.pattern);
      } else {
        // Single pattern
        patternsArray = [rule.pattern];
      }
    } catch {
      // Fallback to single pattern if JSON parse fails
      patternsArray = [rule.pattern];
    }

    // Transform response for backward compatibility
    const responseData = {
      id: rule.id,
      name: rule.name,
      description: rule.description,
      type: rule.type,
      pattern: rule.pattern,
      matchType: rule.matchType,
      patterns: {
        patterns: patternsArray,
        caseSensitive: rule.matchType === 'EXACT',
        exactMatch: rule.matchType === 'EXACT',
      },
      isActive: rule.isActive,
      priority: rule.priority,
      autoCreateTag: rule.autoCreateTag,
      workspaceId: rule.workspaceId,
      workspaceSlug: workspace.slug,
      createdAt: rule.createdAt,
      updatedAt: rule.updatedAt,
      tag: rule.primaryTag,
      additionalTags: rule.additionalTags.map((at) => at.tag),
    };

    return NextResponse.json(
      {
        success: true,
        message: 'Auto-tag rule created successfully!',
        data: responseData,
      },
      { status: 201 }
    );

  } catch (error) {
    console.error('Error creating auto-tag rule:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid input data',
          details: error.issues,
        },
        { status: 400 }
      );
    }

    if (error instanceof Error) {
      if (error.message.includes('Unauthorized')) {
        return NextResponse.json(
          { success: false, error: 'Authentication required' },
          { status: 401 }
        );
      }
      if (error.message.includes('Workspace not found') || error.message.includes('Access denied')) {
        return NextResponse.json(
          { success: false, error: 'Workspace not found or access denied' },
          { status: 404 }
        );
      }
    }

    return NextResponse.json(
      { success: false, error: 'Failed to create auto-tag rule' },
      { status: 500 }
    );
  }
}
