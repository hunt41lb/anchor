// @/hooks/core/tags/use-tag-by-path.ts

"use client"

import { useQuery } from '@tanstack/react-query'
import { logger } from '@/utils/logging/logger'
import { tagQueryKeys } from './'
import type { TransformedTag } from '@/utils/api/tags/client-types'

// =====================================
// Types
// =====================================

export interface TagByPathResponse {
  tag: TransformedTag
  breadcrumbs: Array<{
    id: string
    name: string
    slug: string
  }>
}

// =====================================
// Main Hook
// =====================================

/**
 * Hook for fetching a tag by its hierarchical path
 * Supports nested tags up to 3 levels deep (parent/child/grandchild)
 *
 * @param workspaceSlug - The workspace slug
 * @param tagPath - Array of tag slugs representing the path (e.g., ['frontend', 'react', 'hooks'])
 * @param options - Additional query options
 * @returns Tag data with breadcrumbs for navigation
 */
export function useTagByPath(
  workspaceSlug: string,
  tagPath: string[],
  options?: { enabled?: boolean }
) {
  const enabled = options?.enabled !== undefined ? options.enabled : true

  return useQuery<TagByPathResponse>({
    queryKey: [...tagQueryKeys.detail(workspaceSlug, 'path'), ...tagPath],
    queryFn: async (): Promise<TagByPathResponse> => {
      if (!workspaceSlug || !tagPath.length) {
        throw new Error('Workspace slug and tag path are required')
      }

      if (tagPath.length > 3) {
        throw new Error('Tag depth cannot exceed 3 levels')
      }

      logger.info('Fetching tag by path', {
        workspaceSlug,
        tagPath,
        depth: tagPath.length
      })

      // For hierarchical paths, we only need the final slug since the API handles parent relationships
      const finalTagSlug = tagPath[tagPath.length - 1];
      const response = await fetch(
        `/api/core/workspaces/${encodeURIComponent(workspaceSlug)}/tags/${encodeURIComponent(finalTagSlug)}?includeParent=true&includeChildren=true`
      )

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = errorData.error || `Failed to fetch tag: ${response.status}`
        logger.error('Fetch tag by path failed', {
          workspaceSlug,
          tagPath,
          status: response.status,
          error: errorData
        })
        throw new Error(errorMessage)
      }

      const result = await response.json()

      // Handle the wrapped response from createSuccessResponse
      if (!result.success || !result.data) {
        throw new Error('Invalid response format')
      }

      const tagData = result.data

      console.log('API tagData structure:', JSON.stringify(tagData, null, 2));

      // For multi-parent tags, we need to validate against the provided path
      // rather than just the primary parent chain
      
      // Validate that the final tag slug matches
      if (tagData.tag.slug !== finalTagSlug) {
        logger.warn('Tag slug mismatch', {
          expectedSlug: finalTagSlug,
          actualSlug: tagData.tag.slug,
          workspaceSlug
        });
        throw new Error(`Tag slug mismatch. Expected: ${finalTagSlug}, Got: ${tagData.tag.slug}`);
      }

      // Build breadcrumbs based on the provided path for multi-parent support
      const breadcrumbs = [];
      
      if (tagPath.length === 1) {
        // Single tag - no parent
        breadcrumbs.push({
          id: tagData.tag.id,
          name: tagData.tag.name,
          slug: tagData.tag.slug
        });
      } else {
        // Multi-level path - validate that the parent exists and the child relationship is valid
        const parentSlug = tagPath[tagPath.length - 2]; // Second to last is the parent
        
        // Check if this parent relationship is valid (either primary parent or additional parent)
        let parentIsValid = false;
        let parentInfo = null;

        // Check primary parent
        if (tagData.tag.parent && tagData.tag.parent.slug === parentSlug) {
          parentIsValid = true;
          parentInfo = tagData.tag.parent;
        }

        // Check additional parents from TagRelationship
        if (!parentIsValid && tagData.tag.parentRelations) {
          for (const relation of tagData.tag.parentRelations) {
            if (relation.parent.slug === parentSlug) {
              parentIsValid = true;
              parentInfo = relation.parent;
              break;
            }
          }
        }

        if (!parentIsValid || !parentInfo) {
          throw new Error(`Invalid parent relationship. ${parentSlug} is not a parent of ${tagData.tag.slug}`);
        }

        // Build breadcrumbs for the validated path
        breadcrumbs.push({
          id: parentInfo.id,
          name: parentInfo.name,
          slug: parentInfo.slug
        });
        breadcrumbs.push({
          id: tagData.tag.id,
          name: tagData.tag.name,
          slug: tagData.tag.slug
        });
      }

      const data: TagByPathResponse = {
        tag: tagData.tag,
        breadcrumbs
      };

      logger.success('Tag fetched by path successfully', {
        workspaceSlug,
        tagPath,
        tagId: data.tag?.id,
        tagName: data.tag?.name,
        breadcrumbsCount: data.breadcrumbs?.length || 0
      })

      return data
    },
    enabled: enabled && !!(workspaceSlug && tagPath.length > 0 && tagPath.length <= 3),
    staleTime: 2 * 60 * 1000, // 2 minutes
    retry: 2,
  })
}
