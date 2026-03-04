// @/app/api/core/workspaces/[workspaceSlug]/auto-tag/rules/[ruleId]/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { UpdateAutoTagRuleSchema } from '@/schemas/auto-tag-rules';
import {
  sanitizeString,
  validatePatterns
} from '@/utils/api/auto-tag-rules/validators';
import { requireAuth } from '@/utils/api/auth-helpers';
import { requireWorkspaceAccess } from '@/utils/api/workspaces/workspace-access-helpers';
import { WorkspaceRole, MatchType, AutoTagRuleType } from '@prisma/client';

// Type for Prisma result with includes
type AutoTagRuleWithIncludes = {
  id: string;
  name: string;
  description: string | null;
  type: AutoTagRuleType;
  pattern: string;
  matchType: MatchType;
  isActive: boolean;
  priority: number;
  autoCreateTag: boolean;
  appliedCount: number;
  lastAppliedAt: Date | null;
  workspaceId: string;
  createdById: string;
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
  workspace: {
    id: string;
    slug: string;
  };
};

/**
 * Helper function to get auto-tag rule with validation
 */
async function getAutoTagRuleWithValidation(
  ruleId: string,
  workspaceId: string,
  userId: string
): Promise<AutoTagRuleWithIncludes> {
  const rule = await prisma.autoTagRule.findUnique({
    where: { id: ruleId },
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
      workspace: {
        select: {
          id: true,
          slug: true,
        },
      },
    },
  });

  if (!rule) {
    throw new Error('Auto-tag rule not found');
  }

  if (rule.workspaceId !== workspaceId) {
    throw new Error('Auto-tag rule does not belong to this workspace');
  }

  if (rule.createdById !== userId) {
    throw new Error('Auto-tag rule does not belong to this user');
  }

  return rule;
}

/**
 * GET /api/core/workspaces/[workspaceSlug]/auto-tag/rules/[ruleId]
 * Get specific auto-tag rule details
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ workspaceSlug: string; ruleId: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const params = await context.params;

    // Check workspace access (READ role can view auto-tag rules)
    const access = await requireWorkspaceAccess(
      params.workspaceSlug,
      userId,
      WorkspaceRole.READ
    );
    const workspace = access.workspace;

    // Get the auto-tag rule
    const rule = await getAutoTagRuleWithValidation(
      params.ruleId,
      workspace.id,
      userId
    );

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

    // Transform response for backward compatibility
    const responseData = {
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
      workspaceSlug: rule.workspace.slug,
      createdAt: rule.createdAt,
      updatedAt: rule.updatedAt,
      tag: rule.primaryTag,
      additionalTags: rule.additionalTags.map((at) => at.tag),
    };

    return NextResponse.json({
      success: true,
      data: responseData
    });

  } catch (error) {
    console.error('Error fetching auto-tag rule:', error);

    if (error instanceof Error) {
      if (error.message.includes('Unauthorized')) {
        return NextResponse.json(
          { success: false, error: 'Authentication required' },
          { status: 401 }
        );
      }
      if (error.message.includes('Workspace not found') || error.message.includes('Access denied')) {
        return NextResponse.json(
          { success: false, error: 'Workspace not found' },
          { status: 404 }
        );
      }
      if (error.message.includes('Auto-tag rule not found') || error.message.includes('does not belong')) {
        return NextResponse.json(
          { success: false, error: 'Auto-tag rule not found' },
          { status: 404 }
        );
      }
    }

    return NextResponse.json(
      { success: false, error: 'Failed to fetch auto-tag rule' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/core/workspaces/[workspaceSlug]/auto-tag/rules/[ruleId]
 * Update auto-tag rule details
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ workspaceSlug: string; ruleId: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const params = await context.params;

    // Check workspace access (WRITE role required for updating auto-tag rules)
    const access = await requireWorkspaceAccess(
      params.workspaceSlug,
      userId,
      WorkspaceRole.WRITE
    );
    const workspace = access.workspace;

    // Validate request body
    const body = await request.json();
    const validatedFields = UpdateAutoTagRuleSchema.safeParse(body);

    if (!validatedFields.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid input data',
          details: validatedFields.error.format()
        },
        { status: 400 }
      );
    }

    // Check if auto-tag rule exists and belongs to user/workspace
    const existingRule = await getAutoTagRuleWithValidation(
      params.ruleId,
      workspace.id,
      userId
    );

    const { patterns, additionalTagIds, ...otherData } = validatedFields.data;

    // Handle pattern updates - support multiple patterns stored as JSON
    let updatePattern: string | undefined;
    let updateMatchType = otherData.matchType;

    if (patterns && patterns.patterns.length > 0) {
      // Store multiple patterns as JSON array in the pattern field
      const validPatterns = patterns.patterns.filter(p => p.trim().length > 0);

      // Validate all patterns
      const patternValidation = validatePatterns(existingRule.type, validPatterns);
      if (!patternValidation.isValid) {
        return NextResponse.json(
          {
            success: false,
            error: 'Invalid patterns',
            details: patternValidation.errors
          },
          { status: 400 }
        );
      }

      // Store as JSON array if multiple patterns, otherwise as single string
      updatePattern = validPatterns.length > 1
        ? JSON.stringify(validPatterns)
        : validPatterns[0];

      if (patterns.exactMatch) {
        updateMatchType = 'EXACT';
      } else if (patterns.caseSensitive) {
        updateMatchType = 'EXACT';
      }
    } else if (otherData.pattern) {
      // New format: use pattern directly
      updatePattern = otherData.pattern;

      // Validate single pattern
      const patternValidation = validatePatterns(existingRule.type, [updatePattern]);
      if (!patternValidation.isValid) {
        return NextResponse.json(
          {
            success: false,
            error: 'Invalid patterns',
            details: patternValidation.errors
          },
          { status: 400 }
        );
      }
    }

    // Filter and sanitize data
    const updateData: {
      name?: string;
      description?: string | null;
      pattern?: string;
      matchType?: MatchType;
      isActive?: boolean;
      priority?: number;
      autoCreateTag?: boolean;
      primaryTagId?: string | null;
    } = {};

    if (otherData.name !== undefined) {
      updateData.name = sanitizeString(otherData.name);
    }
    if (otherData.description !== undefined) {
      updateData.description = otherData.description ? sanitizeString(otherData.description) : null;
    }
    if (otherData.isActive !== undefined) {
      updateData.isActive = otherData.isActive;
    }
    if (otherData.priority !== undefined) {
      updateData.priority = otherData.priority;
    }
    if (otherData.autoCreateTag !== undefined) {
      updateData.autoCreateTag = otherData.autoCreateTag;
    }
    if (updatePattern !== undefined) {
      updateData.pattern = updatePattern;
    }
    if (updateMatchType !== undefined) {
      updateData.matchType = updateMatchType;
    }
    if (otherData.primaryTagId !== undefined) {
      updateData.primaryTagId = otherData.primaryTagId;
    }

    // If updating name, check for uniqueness within workspace/user
    if (updateData.name && updateData.name !== existingRule.name) {
      const duplicateRule = await prisma.autoTagRule.findFirst({
        where: {
          name: updateData.name,
          workspaceId: workspace.id,
          createdById: userId,
          id: { not: params.ruleId },
        },
      });

      if (duplicateRule) {
        return NextResponse.json(
          {
            success: false,
            error: 'An auto-tag rule with this name already exists in this workspace'
          },
          { status: 409 }
        );
      }
    }

    // Handle additional tags update if provided
    if (additionalTagIds !== undefined) {
      // Delete existing additional tags
      await prisma.autoTagRuleTag.deleteMany({
        where: { ruleId: params.ruleId },
      });

      // Create new additional tags
      if (additionalTagIds.length > 0) {
        await prisma.autoTagRuleTag.createMany({
          data: additionalTagIds.map((tagId, index) => ({
            ruleId: params.ruleId,
            tagId,
            position: index,
          })),
        });
      }
    }

    // Update the auto-tag rule
    const updatedRule = await prisma.autoTagRule.update({
      where: { id: params.ruleId },
      data: updateData,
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
        workspace: {
          select: {
            slug: true,
          },
        },
      },
    });

    // Parse patterns - check if it's a JSON array or single string
    let patternsArray: string[];
    try {
      // Try to parse as JSON array first
      if (updatedRule.pattern.startsWith('[')) {
        patternsArray = JSON.parse(updatedRule.pattern);
      } else {
        // Single pattern
        patternsArray = [updatedRule.pattern];
      }
    } catch {
      // Fallback to single pattern if JSON parse fails
      patternsArray = [updatedRule.pattern];
    }

    // Transform response for backward compatibility
    const responseData = {
      id: updatedRule.id,
      name: updatedRule.name,
      description: updatedRule.description,
      type: updatedRule.type,
      pattern: updatedRule.pattern,
      matchType: updatedRule.matchType,
      patterns: {
        patterns: patternsArray,
        caseSensitive: updatedRule.matchType === 'EXACT',
        exactMatch: updatedRule.matchType === 'EXACT',
      },
      isActive: updatedRule.isActive,
      priority: updatedRule.priority,
      autoCreateTag: updatedRule.autoCreateTag,
      appliedCount: updatedRule.appliedCount,
      lastAppliedAt: updatedRule.lastAppliedAt,
      workspaceId: updatedRule.workspaceId,
      workspaceSlug: updatedRule.workspace.slug,
      createdAt: updatedRule.createdAt,
      updatedAt: updatedRule.updatedAt,
      tag: updatedRule.primaryTag,
      additionalTags: updatedRule.additionalTags.map((at) => at.tag),
    };

    return NextResponse.json({
      success: true,
      message: 'Auto-tag rule updated successfully',
      data: responseData
    });

  } catch (error) {
    console.error('Error updating auto-tag rule:', error);

    if (error instanceof Error) {
      if (error.message.includes('Unauthorized')) {
        return NextResponse.json(
          { success: false, error: 'Authentication required' },
          { status: 401 }
        );
      }
      if (error.message.includes('Workspace not found') || error.message.includes('Access denied')) {
        return NextResponse.json(
          { success: false, error: 'Workspace not found' },
          { status: 404 }
        );
      }
      if (error.message.includes('Auto-tag rule not found') || error.message.includes('does not belong')) {
        return NextResponse.json(
          { success: false, error: 'Auto-tag rule not found' },
          { status: 404 }
        );
      }
    }

    return NextResponse.json(
      { success: false, error: 'Failed to update auto-tag rule' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/core/workspaces/[workspaceSlug]/auto-tag/rules/[ruleId]
 * Delete auto-tag rule
 */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ workspaceSlug: string; ruleId: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const params = await context.params;

    // Check workspace access (WRITE role required for deleting auto-tag rules)
    const access = await requireWorkspaceAccess(
      params.workspaceSlug,
      userId,
      WorkspaceRole.WRITE
    );
    const workspace = access.workspace;

    // Check if auto-tag rule exists and belongs to user/workspace
    await getAutoTagRuleWithValidation(
      params.ruleId,
      workspace.id,
      userId
    );

    // Delete the auto-tag rule (cascade will handle AutoTagRuleTag deletions)
    await prisma.autoTagRule.delete({
      where: { id: params.ruleId },
    });

    return NextResponse.json({
      success: true,
      message: 'Auto-tag rule deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting auto-tag rule:', error);

    if (error instanceof Error) {
      if (error.message.includes('Unauthorized')) {
        return NextResponse.json(
          { success: false, error: 'Authentication required' },
          { status: 401 }
        );
      }
      if (error.message.includes('Workspace not found') || error.message.includes('Access denied')) {
        return NextResponse.json(
          { success: false, error: 'Workspace not found' },
          { status: 404 }
        );
      }
      if (error.message.includes('Auto-tag rule not found') || error.message.includes('does not belong')) {
        return NextResponse.json(
          { success: false, error: 'Auto-tag rule not found' },
          { status: 404 }
        );
      }
    }

    return NextResponse.json(
      { success: false, error: 'Failed to delete auto-tag rule' },
      { status: 500 }
    );
  }
}
