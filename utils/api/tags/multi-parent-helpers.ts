// @/utils/api/tags/multi-parent-helpers.ts

import { prisma } from "@/lib/prisma";
import type { Tag, TagRelationship } from "@prisma/client";

/**
 * Extended tag type with multiple parents and children
 */
export interface TagWithRelationships extends Tag {
  parents: Tag[];
  children: Tag[];
  // Legacy single parent for backward compatibility
  parent?: Tag | null;
}

/**
 * Get a tag with all its parent and child relationships
 */
export async function getTagWithRelationships(
  tagId: string
): Promise<TagWithRelationships | null> {
  const tag = await prisma.tag.findUnique({
    where: { id: tagId },
    include: {
      // Legacy single parent
      parent: true,
      // New multi-parent relationships
      parentRelations: {
        include: {
          parent: true,
        },
      },
      childRelations: {
        include: {
          child: true,
        },
      },
    },
  });

  if (!tag) return null;

  // Transform to include both legacy and new relationships
  const tagWithRelationships: TagWithRelationships = {
    ...tag,
    parents: tag.parentRelations.map((rel) => rel.parent),
    children: tag.childRelations.map((rel) => rel.child),
    parent: tag.parent,
  };

  return tagWithRelationships;
}

/**
 * Get all tags in a workspace with their relationships
 */
export async function getWorkspaceTagsWithRelationships(
  workspaceId: string
): Promise<TagWithRelationships[]> {
  const tags = await prisma.tag.findMany({
    where: { workspaceId },
    include: {
      parent: true,
      parentRelations: {
        include: {
          parent: true,
        },
      },
      childRelations: {
        include: {
          child: true,
        },
      },
    },
    orderBy: [
      { depth: 'asc' },
      { position: 'asc' },
      { name: 'asc' },
    ],
  });

  return tags.map(tag => ({
    ...tag,
    parents: tag.parentRelations.map((rel) => rel.parent),
    children: tag.childRelations.map((rel) => rel.child),
    parent: tag.parent,
  }));
}

/**
 * Build a hierarchical tree structure from tags with relationships
 */
export function buildTagHierarchy(
  tags: TagWithRelationships[]
): TagWithRelationships[] {
  // First, get all root tags (no parents)
  const rootTags = tags.filter(tag => 
    tag.parents.length === 0 && !tag.parentId
  );

  // Function to recursively attach children
  const attachChildren = (parent: TagWithRelationships): TagWithRelationships => {
    const children = tags.filter(tag => 
      tag.parents.some(p => p.id === parent.id) ||
      tag.parentId === parent.id
    );

    return {
      ...parent,
      children: children.map(attachChildren),
    };
  };

  return rootTags.map(attachChildren);
}

/**
 * Create a relationship between parent and child tags
 */
export async function createTagRelationship(
  parentId: string,
  childId: string
): Promise<TagRelationship> {
  // Verify both tags exist and are in the same workspace
  const [parent, child] = await Promise.all([
    prisma.tag.findUnique({ where: { id: parentId } }),
    prisma.tag.findUnique({ where: { id: childId } }),
  ]);

  if (!parent || !child) {
    throw new Error("Parent or child tag not found");
  }

  if (parent.workspaceId !== child.workspaceId) {
    throw new Error("Tags must be in the same workspace");
  }

  // Prevent circular relationships
  if (await hasCircularRelationship(parentId, childId)) {
    throw new Error("Creating this relationship would cause a circular dependency");
  }

  // Create the relationship
  return await prisma.tagRelationship.create({
    data: {
      parentId,
      childId,
    },
  });
}

/**
 * Remove a relationship between parent and child tags
 * Made robust to handle cases where the relationship might not exist
 */
export async function removeTagRelationship(
  parentId: string,
  childId: string
): Promise<void> {
  try {
    await prisma.tagRelationship.delete({
      where: {
        parentId_childId: {
          parentId,
          childId,
        },
      },
    });
  } catch (error) {
    // If the relationship doesn't exist (P2025), that's okay - it might be stored in legacy parent field
    if (error instanceof Error && 'code' in error && error.code === 'P2025') {
      // Relationship already doesn't exist, which is what we wanted
      return;
    }
    // Re-throw other errors
    throw error;
  }
}

/**
 * Check if creating a relationship would cause a circular dependency
 */
async function hasCircularRelationship(
  parentId: string,
  childId: string
): Promise<boolean> {
  // Check if childId is already an ancestor of parentId
  const visited = new Set<string>();
  const queue = [parentId];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    
    if (visited.has(currentId)) continue;
    visited.add(currentId);

    if (currentId === childId) {
      return true; // Found circular relationship
    }

    // Get all parents of current tag
    const relationships = await prisma.tagRelationship.findMany({
      where: { childId: currentId },
      select: { parentId: true },
    });

    queue.push(...relationships.map(r => r.parentId));
  }

  return false;
}

/**
 * Get all ancestors of a tag (all parents up the hierarchy)
 */
export async function getTagAncestors(tagId: string): Promise<Tag[]> {
  const ancestors: Tag[] = [];
  const visited = new Set<string>();
  const queue = [tagId];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    
    if (visited.has(currentId)) continue;
    visited.add(currentId);

    // Get all parents of current tag
    const relationships = await prisma.tagRelationship.findMany({
      where: { childId: currentId },
      include: { parent: true },
    });

    for (const rel of relationships) {
      if (rel.parentId !== tagId) { // Don't include the original tag
        ancestors.push(rel.parent);
        queue.push(rel.parentId);
      }
    }
  }

  return ancestors;
}

/**
 * Get all descendants of a tag (all children down the hierarchy)
 */
export async function getTagDescendants(tagId: string): Promise<Tag[]> {
  const descendants: Tag[] = [];
  const visited = new Set<string>();
  const queue = [tagId];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    
    if (visited.has(currentId)) continue;
    visited.add(currentId);

    // Get all children of current tag
    const relationships = await prisma.tagRelationship.findMany({
      where: { parentId: currentId },
      include: { child: true },
    });

    for (const rel of relationships) {
      if (rel.childId !== tagId) { // Don't include the original tag
        descendants.push(rel.child);
        queue.push(rel.childId);
      }
    }
  }

  return descendants;
}