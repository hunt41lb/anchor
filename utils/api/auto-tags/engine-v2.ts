// @/utils/api/auto-tags/engine-v2.ts

import { prisma } from "@/lib/prisma";
import type { Tag, AutoTagSettings, AutoTagRule, AutoTagRuleType, MatchType } from "@prisma/client";
import {
  extractDomainParts,
  generateTagFromDomain,
  generateTagFromSubdomain,
  generateSlugFromTag,
  getTagColorForUrl,
  isLocalUrl,
  isDomainIgnored,
  isSubdomainIgnored,
} from "@/schemas/auto-tag-settings";

// =====================================
// Types
// =====================================

export interface AutoTagResult {
  tags: Tag[];
  createdTags: Tag[];
  existingTags: Tag[];
  relationships: Array<{ parentId: string; childId: string }>;
  errors: string[];
}

export interface AutoTagOptions {
  workspaceId: string;
  url: string;
  skipAutoTagging?: boolean;
  settings?: AutoTagSettings | null;
}

export interface TagToCreate {
  name: string;
  slug: string;
  color: string;
  isAutoCreated: boolean;
  depth: number;
  parentSlugs?: string[]; // Multiple potential parent slugs
}

// =====================================
// Core Auto-Tagging Engine V2
// =====================================

/**
 * Main auto-tagging engine with multi-parent support
 * Generates and creates tags based on URL and workspace settings
 */
export async function autoTagBookmarkV2(options: AutoTagOptions): Promise<AutoTagResult> {
  const { workspaceId, url, skipAutoTagging = false } = options;

  const result: AutoTagResult = {
    tags: [],
    createdTags: [],
    existingTags: [],
    relationships: [],
    errors: [],
  };

  // Skip if explicitly disabled
  if (skipAutoTagging) {
    return result;
  }

  // Skip local URLs
  if (isLocalUrl(url)) {
    return result;
  }

  try {
    // Get or create default auto-tag settings
    let settings = options.settings;
    if (!settings) {
      settings = await getOrCreateAutoTagSettings(workspaceId);
    }

    // Check if auto-tagging is enabled
    if (!settings.enabled) {
      return result;
    }

    // Extract domain parts
    const domainParts = extractDomainParts(url);
    if (!domainParts) {
      result.errors.push("Could not extract domain from URL");
      return result;
    }

    // Check if domain is ignored (we'll pass this to tag generation instead of early return)
    const isDomainIgnoredForTagging = isDomainIgnored(domainParts.domain, settings.ignoredDomains);

    // INTEGRATION: Check which rule types have existing matches
    const matchedRuleTypes = await getMatchedRuleTypes(workspaceId, url, domainParts);

    // Apply existing AutoTagRules and collect matched tags with their types
    const ruleResults = await applyExistingAutoTagRules(workspaceId, url, domainParts);
    const existingRuleTags = ruleResults.tags;
    const rulesByType = ruleResults.rulesByType;

    for (const tag of existingRuleTags) {
      result.tags.push(tag);
      result.existingTags.push(tag);
    }

    // Only generate new tags for types that DON'T have existing rules
    // This prevents duplicate tag/rule creation
    const tagsToCreate = await generateTagsForUrlV2(
      workspaceId,
      url,
      domainParts,
      settings,
      matchedRuleTypes, // Pass matched types to skip them
      isDomainIgnoredForTagging // Pass domain ignore status
    );

    // Create or find tags and establish relationships
    const createdTags = new Map<string, Tag>();

    for (const tagData of tagsToCreate) {
      try {
        const tag = await findOrCreateTagV2(workspaceId, tagData);
        createdTags.set(tag.slug, tag);
        result.tags.push(tag);

        if (tag.isAutoCreated) {
          result.createdTags.push(tag);

          // Create or update AutoTagRule for this auto-created tag
          const autoTagRule = await createOrUpdateAutoTagRule(
            workspaceId,
            tagData,
            domainParts,
            tag
          );

          if (autoTagRule) {
            console.log(`Created/updated AutoTagRule: ${autoTagRule.name} (ID: ${autoTagRule.id})`);
          }
        } else {
          result.existingTags.push(tag);
        }
      } catch (error) {
        result.errors.push(`Failed to create tag ${tagData.name}: ${error}`);
      }
    }

    // Create relationships for tags with multiple parents
    if (settings.enableAutoHierarchy) {
      for (const tagData of tagsToCreate) {
        if (tagData.parentSlugs && tagData.parentSlugs.length > 0) {
          const childTag = createdTags.get(tagData.slug);
          if (!childTag) continue;

          for (const parentSlug of tagData.parentSlugs) {
            const parentTag = createdTags.get(parentSlug);
            if (!parentTag) continue;

            try {
              // Create the relationship if it doesn't exist
              await prisma.tagRelationship.upsert({
                where: {
                  parentId_childId: {
                    parentId: parentTag.id,
                    childId: childTag.id,
                  },
                },
                create: {
                  parentId: parentTag.id,
                  childId: childTag.id,
                },
                update: {}, // No update needed if it exists
              });

              result.relationships.push({
                parentId: parentTag.id,
                childId: childTag.id,
              });

              // Update the legacy parentId for backward compatibility (use first parent)
              if (!childTag.parentId && parentSlug === tagData.parentSlugs[0]) {
                await prisma.tag.update({
                  where: { id: childTag.id },
                  data: {
                    parentId: parentTag.id,
                    depth: parentTag.depth + 1,
                  },
                });
              }
            } catch (error) {
              result.errors.push(`Failed to create relationship between ${parentTag.name} and ${childTag.name}: ${error}`);
            }
          }
        }
      }
    }

    // Create relationships between tags from existing rules
    // DOMAIN tags should be parents of SUBDOMAIN tags when both are applied
    if (settings.enableAutoHierarchy) {
      const domainTags = rulesByType.get('DOMAIN') || [];
      const subdomainTags = rulesByType.get('SUBDOMAIN') || [];

      // Create relationships between domain and subdomain tags
      for (const domainTag of domainTags) {
        for (const subdomainTag of subdomainTags) {
          try {
            // Check if relationship already exists
            const existingRelationship = await prisma.tagRelationship.findFirst({
              where: {
                parentId: domainTag.id,
                childId: subdomainTag.id,
              },
            });

            if (!existingRelationship) {
              // Create the relationship
              await prisma.tagRelationship.create({
                data: {
                  parentId: domainTag.id,
                  childId: subdomainTag.id,
                },
              });

              result.relationships.push({
                parentId: domainTag.id,
                childId: subdomainTag.id,
              });

              console.log(`Created hierarchy: ${domainTag.name} -> ${subdomainTag.name}`);
            }
          } catch (error) {
            result.errors.push(`Failed to create relationship between ${domainTag.name} and ${subdomainTag.name}: ${error}`);
          }
        }
      }

      // Also create relationships between newly created tags and existing rule tags
      // For example, if Okta tag is newly created but Documentation exists from a rule
      for (const tagData of tagsToCreate) {
        const childTag = createdTags.get(tagData.slug);
        if (!childTag) continue;

        // If this is a domain tag, make it parent of any subdomain tags from rules
        if (tagData.depth === 0 && subdomainTags.length > 0) {
          for (const subdomainTag of subdomainTags) {
            try {
              const existingRelationship = await prisma.tagRelationship.findFirst({
                where: {
                  parentId: childTag.id,
                  childId: subdomainTag.id,
                },
              });

              if (!existingRelationship) {
                await prisma.tagRelationship.create({
                  data: {
                    parentId: childTag.id,
                    childId: subdomainTag.id,
                  },
                });

                result.relationships.push({
                  parentId: childTag.id,
                  childId: subdomainTag.id,
                });

                console.log(`Created hierarchy: ${childTag.name} -> ${subdomainTag.name}`);
              }
            } catch (error) {
              result.errors.push(`Failed to create relationship between ${childTag.name} and ${subdomainTag.name}: ${error}`);
            }
          }
        }

        // If this is a subdomain tag, make any domain tags from rules its parent
        if (tagData.depth === 1 && domainTags.length > 0) {
          for (const domainTag of domainTags) {
            try {
              const existingRelationship = await prisma.tagRelationship.findFirst({
                where: {
                  parentId: domainTag.id,
                  childId: childTag.id,
                },
              });

              if (!existingRelationship) {
                await prisma.tagRelationship.create({
                  data: {
                    parentId: domainTag.id,
                    childId: childTag.id,
                  },
                });

                result.relationships.push({
                  parentId: domainTag.id,
                  childId: childTag.id,
                });

                console.log(`Created hierarchy: ${domainTag.name} -> ${childTag.name}`);
              }
            } catch (error) {
              result.errors.push(`Failed to create relationship between ${domainTag.name} and ${childTag.name}: ${error}`);
            }
          }
        }
      }

      // Check if any subdomain tags now have multiple parents and need a standalone parent tag
      await createStandaloneParentTagsForMultiParentTags(workspaceId, result);
    }

    return result;
  } catch (error) {
    result.errors.push(`Auto-tagging failed: ${error}`);
    return result;
  }
}

/**
 * Generate tags for a URL with multi-parent support
 */
async function generateTagsForUrlV2(
  workspaceId: string,
  url: string,
  domainParts: { domain: string; subdomain: string | null; fullDomain: string },
  settings: AutoTagSettings,
  matchedRuleTypes?: Set<AutoTagRuleType>,
  isDomainIgnored?: boolean
): Promise<TagToCreate[]> {
  const tagsToCreate: TagToCreate[] = [];

  // Skip domain tag generation if DOMAIN rules already matched or domain is ignored
  if (settings.autoCreateDomainTags && !matchedRuleTypes?.has('DOMAIN') && !isDomainIgnored) {
    const domainName = generateTagFromDomain(domainParts.domain);
    const domainSlug = generateSlugFromTag(domainName);
    const domainColor = getTagColorForUrl(url);

    tagsToCreate.push({
      name: domainName,
      slug: domainSlug,
      color: domainColor,
      isAutoCreated: true,
      depth: 0,
    });
  }

  // Skip subdomain tag generation if SUBDOMAIN rules already matched
  if (
    settings.autoCreateSubdomainTags &&
    domainParts.subdomain &&
    !isSubdomainIgnored(domainParts.subdomain, settings.ignoredSubdomains) &&
    !matchedRuleTypes?.has('SUBDOMAIN')
  ) {
    const subdomainName = generateTagFromSubdomain(domainParts.subdomain);
    const subdomainSlug = generateSlugFromTag(subdomainName);
    const subdomainColor = getTagColorForUrl(url);

    // Subdomain tag can have multiple parents
    const parentSlugs: string[] = [];

    if (settings.enableAutoHierarchy && settings.autoCreateDomainTags) {
      // Add the current domain as a parent (only if domain tag is being created and not ignored)
      if (!matchedRuleTypes?.has('DOMAIN') && !isDomainIgnored) {
        const domainSlug = generateSlugFromTag(generateTagFromDomain(domainParts.domain));
        parentSlugs.push(domainSlug);
      }

      // If cross-tag hierarchy is enabled, check for existing subdomain tags
      // with the same name and include their parents as well
      if (settings.enableCrossTagHierarchy) {
        await addExistingParentsForSubdomain(workspaceId, subdomainSlug,
          parentSlugs.length > 0 ? parentSlugs[0] : '', parentSlugs);
      }
    }

    tagsToCreate.push({
      name: subdomainName,
      slug: subdomainSlug,
      color: subdomainColor,
      isAutoCreated: true,
      depth: parentSlugs.length > 0 ? 1 : 0,
      parentSlugs,
    });
  }

  return tagsToCreate;
}

/**
 * Helper function to add existing parents for subdomain tags when cross-tag hierarchy is enabled
 */
async function addExistingParentsForSubdomain(
  workspaceId: string,
  subdomainSlug: string,
  currentDomainSlug: string,
  parentSlugs: string[]
): Promise<void> {
  // Find existing subdomain tag with this slug
  const existingSubdomainTag = await prisma.tag.findUnique({
    where: {
      workspaceId_slug: {
        workspaceId,
        slug: subdomainSlug,
      },
    },
    include: {
      // Get existing parent relationships
      parentRelations: {
        include: {
          parent: {
            select: {
              slug: true,
            },
          },
        },
      },
      // Also include legacy parent for backward compatibility
      parent: {
        select: {
          slug: true,
        },
      },
    },
  });

  if (existingSubdomainTag) {
    // Add all existing parent slugs (from both legacy parent and new relationships)
    if (existingSubdomainTag.parent) {
      const parentSlug = existingSubdomainTag.parent.slug;
      if (parentSlug !== currentDomainSlug && !parentSlugs.includes(parentSlug)) {
        parentSlugs.push(parentSlug);
      }
    }

    // Add parent relationships
    existingSubdomainTag.parentRelations.forEach(relation => {
      const parentSlug = relation.parent.slug;
      if (parentSlug !== currentDomainSlug && !parentSlugs.includes(parentSlug)) {
        parentSlugs.push(parentSlug);
      }
    });
  }
}

/**
 * Find or create a tag with multi-parent support
 */
async function findOrCreateTagV2(
  workspaceId: string,
  tagData: TagToCreate
): Promise<Tag> {
  // Check if tag already exists
  const existingTag = await prisma.tag.findUnique({
    where: {
      workspaceId_slug: {
        workspaceId,
        slug: tagData.slug,
      },
    },
  });

  if (existingTag) {
    // Update auto tag count if it's already auto-created
    if (existingTag.isAutoCreated) {
      await prisma.tag.update({
        where: { id: existingTag.id },
        data: {
          autoTagCount: {
            increment: 1,
          },
        },
      });
    }
    return existingTag;
  }

  // Create new tag (without parent relationships initially)
  const newTag = await prisma.tag.create({
    data: {
      workspaceId,
      name: tagData.name,
      slug: tagData.slug,
      color: tagData.color,
      isAutoCreated: tagData.isAutoCreated,
      autoTagCount: 1,
      depth: tagData.depth,
      position: await getNextTagPosition(workspaceId, null),
    },
  });

  return newTag;
}

/**
 * Get the next position for a tag
 */
async function getNextTagPosition(
  workspaceId: string,
  parentId: string | null
): Promise<number> {
  const lastTag = await prisma.tag.findFirst({
    where: {
      workspaceId,
      parentId,
    },
    orderBy: {
      position: 'desc',
    },
    select: {
      position: true,
    },
  });

  return lastTag ? lastTag.position + 1 : 0;
}

/**
 * Get or create default auto-tag settings for a workspace
 */
export async function getOrCreateAutoTagSettings(
  workspaceId: string
): Promise<AutoTagSettings> {
  // Check if settings exist
  let settings = await prisma.autoTagSettings.findUnique({
    where: { workspaceId },
  });

  if (!settings) {
    // Create default settings
    settings = await prisma.autoTagSettings.create({
      data: {
        workspaceId,
        enabled: true,
        autoCreateDomainTags: true,
        autoCreateSubdomainTags: true,
        enableAutoHierarchy: true,
        enableCrossTagHierarchy: true,
        ignoredDomains: ["localhost", "127.0.0.1", "0.0.0.0"],
        ignoredSubdomains: [
          "www", "www2", "www3",
          "cdn", "static", "assets",
          "img", "images", "cache",
          "media", "content", "ssl",
          "secure"
        ],
      },
    });
  }

  return settings;
}

/**
 * Apply auto-tags to a bookmark
 */
export async function applyAutoTagsToBookmarkV2(
  bookmarkId: string,
  tagIds: string[]
): Promise<void> {
  if (tagIds.length === 0) return;

  // Create bookmark-tag relationships
  const bookmarkTags = tagIds.map(tagId => ({
    bookmarkId,
    tagId,
  }));

  await prisma.bookmarkTag.createMany({
    data: bookmarkTags,
    skipDuplicates: true,
  });

  // Update bookmark auto-tag status
  await prisma.bookmark.update({
    where: { id: bookmarkId },
    data: {
      hasAutoTags: true,
      autoTagCount: tagIds.length,
      lastAutoTaggedAt: new Date(),
    },
  });
}

/**
 * Get all parent tags for a given tag (traversing the relationships)
 */
export async function getTagParents(tagId: string): Promise<Tag[]> {
  const relationships = await prisma.tagRelationship.findMany({
    where: { childId: tagId },
    include: { parent: true },
  });

  return relationships.map(rel => rel.parent);
}

/**
 * Get all child tags for a given tag (traversing the relationships)
 */
export async function getTagChildren(tagId: string): Promise<Tag[]> {
  const relationships = await prisma.tagRelationship.findMany({
    where: { parentId: tagId },
    include: { child: true },
  });

  return relationships.map(rel => rel.child);
}

/**
 * Preview tags that would be created for a URL
 * Shows which tags would be created or matched without actually creating them
 */
export async function previewAutoTags(
  workspaceId: string,
  url: string
): Promise<{
  tags: Array<{
    name: string;
    slug: string;
    color: string;
    isNew: boolean;
    parentTags?: string[];
  }>;
  relationships: Array<{
    parent: string;
    child: string;
    isNew: boolean;
  }>;
  errors: string[];
}> {
  const result = {
    tags: [] as Array<{
      name: string;
      slug: string;
      color: string;
      isNew: boolean;
      parentTags?: string[];
    }>,
    relationships: [] as Array<{
      parent: string;
      child: string;
      isNew: boolean;
    }>,
    errors: [] as string[],
  };

  try {
    // Skip local URLs
    if (isLocalUrl(url)) {
      return result;
    }

    // Get settings
    const settings = await getOrCreateAutoTagSettings(workspaceId);

    if (!settings.enabled) {
      return result;
    }

    // Extract domain parts
    const domainParts = extractDomainParts(url);
    if (!domainParts) {
      result.errors.push("Could not extract domain from URL");
      return result;
    }

    // Check if domain is ignored (we'll pass this to tag generation instead of early return)
    const isDomainIgnoredForTagging = isDomainIgnored(domainParts.domain, settings.ignoredDomains);

    // Check which rule types have existing matches
    const matchedRuleTypes = await getMatchedRuleTypes(workspaceId, url, domainParts);

    // Apply existing rules to get their tags for preview
    const ruleResults = await applyExistingAutoTagRules(workspaceId, url, domainParts);
    const existingRuleTags = ruleResults.tags;

    // Add existing rule tags to the preview
    for (const tag of existingRuleTags) {
      result.tags.push({
        name: tag.name,
        slug: tag.slug,
        color: tag.color,
        isNew: false,
        // We could add parent tags here if needed
      });
    }

    // Generate tags that would be created (skipping types with existing rules)
    const tagsToCreate = await generateTagsForUrlV2(
      workspaceId,
      url,
      domainParts,
      settings,
      matchedRuleTypes, // Pass matched types to skip them
      isDomainIgnoredForTagging // Pass domain ignore status
    );

    // Check which tags exist and build preview
    const tagMap = new Map<string, { name: string; isNew: boolean }>();

    for (const tagData of tagsToCreate) {
      const existingTag = await prisma.tag.findUnique({
        where: {
          workspaceId_slug: {
            workspaceId,
            slug: tagData.slug,
          },
        },
        include: {
          parentRelations: {
            include: {
              parent: {
                select: {
                  name: true,
                  slug: true,
                },
              },
            },
          },
          parent: {
            select: {
              name: true,
              slug: true,
            },
          },
        },
      });

      const isNew = !existingTag;
      tagMap.set(tagData.slug, { name: tagData.name, isNew });

      // Build parent tags list
      const parentTags: string[] = [];
      if (existingTag) {
        // Add existing parent relationships
        if (existingTag.parent) {
          parentTags.push(existingTag.parent.name);
        }
        existingTag.parentRelations.forEach(rel => {
          if (!parentTags.includes(rel.parent.name)) {
            parentTags.push(rel.parent.name);
          }
        });
      }

      // Add potential new parent relationships
      if (tagData.parentSlugs && settings.enableAutoHierarchy) {
        for (const parentSlug of tagData.parentSlugs) {
          const parentTagInfo = tagMap.get(parentSlug) ||
            await prisma.tag.findUnique({
              where: {
                workspaceId_slug: {
                  workspaceId,
                  slug: parentSlug,
                },
              },
              select: {
                name: true,
              },
            });

          if (parentTagInfo && !parentTags.includes(parentTagInfo.name)) {
            parentTags.push(parentTagInfo.name);
          }
        }
      }

      result.tags.push({
        name: tagData.name,
        slug: tagData.slug,
        color: tagData.color,
        isNew,
        parentTags: parentTags.length > 0 ? parentTags : undefined,
      });

      // Check for relationships that would be created
      if (tagData.parentSlugs && settings.enableAutoHierarchy) {
        for (const parentSlug of tagData.parentSlugs) {
          const parentTagInfo = tagMap.get(parentSlug);
          if (parentTagInfo) {
            // Check if this relationship already exists
            let relationshipExists = false;
            if (existingTag) {
              const existingRelationship = await prisma.tagRelationship.findFirst({
                where: {
                  parent: {
                    slug: parentSlug,
                    workspaceId,
                  },
                  childId: existingTag.id,
                },
              });
              relationshipExists = !!existingRelationship;
            }

            result.relationships.push({
              parent: parentTagInfo.name,
              child: tagData.name,
              isNew: !relationshipExists,
            });
          }
        }
      }
    }

    return result;
  } catch (error) {
    result.errors.push(`Preview failed: ${error}`);
    return result;
  }
}

// =====================================
// AutoTagRule Integration Functions
// =====================================

/**
 * Get the first admin user ID from a workspace for system-created rules
 */
async function getSystemUserId(workspaceId: string): Promise<string | null> {
  try {
    const adminMember = await prisma.workspaceMember.findFirst({
      where: {
        workspaceId,
        role: 'ADMIN',
      },
      select: {
        userId: true,
      },
    });
    return adminMember?.userId || null;
  } catch (error) {
    console.error('Failed to get system user ID:', error);
    return null;
  }
}

/**
 * Create or update an AutoTagRule when auto-creating tags
 */
async function createOrUpdateAutoTagRule(
  workspaceId: string,
  tagData: TagToCreate,
  domainParts: { domain: string; subdomain: string | null; fullDomain: string },
  tag: Tag
): Promise<AutoTagRule | null> {
  try {
    // Determine rule type and pattern based on tag type
    let ruleType: AutoTagRuleType;
    let pattern: string;
    let ruleName: string;

    if (tagData.depth === 0) {
      // Domain tag
      ruleType = 'DOMAIN';
      pattern = domainParts.domain;
      ruleName = `Auto-created: ${tagData.name} Domain Rule`;
    } else if (tagData.depth === 1 && domainParts.subdomain) {
      // Subdomain tag
      ruleType = 'SUBDOMAIN';
      pattern = domainParts.subdomain;
      ruleName = `Auto-created: ${tagData.name} Subdomain Rule`;
    } else {
      // Skip other types for now
      return null;
    }

    // Check if a similar rule already exists
    const existingRule = await prisma.autoTagRule.findFirst({
      where: {
        workspaceId,
        type: ruleType,
        pattern,
        primaryTagId: tag.id,
      },
    });

    if (existingRule) {
      // Rule already exists, increment applied count
      return await prisma.autoTagRule.update({
        where: { id: existingRule.id },
        data: {
          appliedCount: { increment: 1 },
          lastAppliedAt: new Date(),
        },
      });
    }

    // Create new AutoTagRule
    const newRule = await prisma.autoTagRule.create({
      data: {
        workspaceId,
        name: ruleName,
        description: `Automatically created rule for ${tagData.name} tags based on ${ruleType.toLowerCase()} pattern: ${pattern}`,
        type: ruleType,
        pattern,
        matchType: 'EXACT' as MatchType,
        isActive: true,
        priority: 0,
        autoCreateTag: true,
        primaryTagId: tag.id,
        appliedCount: 1,
        lastAppliedAt: new Date(),
        createdById: (await getSystemUserId(workspaceId)) || workspaceId, // Get system user or fallback
      },
    });

    return newRule;
  } catch (error) {
    console.error('Failed to create AutoTagRule:', error);
    return null;
  }
}

/**
 * Create standalone parent tags for subdomain tags that have multiple parents
 * This allows users to view all bookmarks with a common subdomain tag (e.g., "Documentation")
 * across all parent domains
 */
async function createStandaloneParentTagsForMultiParentTags(
  workspaceId: string,
  result: AutoTagResult
): Promise<void> {
  try {
    // Get all subdomain-type tags in the workspace that have multiple parents
    const subdomainTagsWithMultipleParents = await prisma.tag.findMany({
      where: {
        workspaceId,
        depth: { gt: 0 }, // Not a top-level tag
        OR: [
          {
            // Has parent relationships
            parentRelations: {
              some: {}
            }
          },
          {
            // Has a legacy parent
            parentId: { not: null }
          }
        ]
      },
      include: {
        parentRelations: {
          include: {
            parent: true
          }
        },
        parent: true
      }
    });

    // Process each subdomain tag to check if it needs a standalone parent
    for (const subdomainTag of subdomainTagsWithMultipleParents) {
      // Collect all parent IDs (both legacy and relationships)
      const parentIds = new Set<string>();

      if (subdomainTag.parent) {
        parentIds.add(subdomainTag.parent.id);
      }

      for (const rel of subdomainTag.parentRelations) {
        parentIds.add(rel.parent.id);
      }

      // If this tag has 2 or more parents, it needs a standalone parent tag
      if (parentIds.size >= 2) {
        // Check if a standalone parent tag already exists for this subdomain pattern
        const standaloneSlug = subdomainTag.slug; // Use the same slug for the standalone version
        const standaloneTag = await prisma.tag.findFirst({
          where: {
            workspaceId,
            slug: standaloneSlug,
            parentId: null,
            depth: 0,
            // Ensure it's not one of the domain tags
            id: {
              notIn: Array.from(parentIds)
            }
          }
        });

        if (!standaloneTag) {
          // Check if we should create one (only if the tag name is generic enough)
          const genericSubdomainPatterns = [
            'documentation', 'docs', 'doc',
            'api', 'apis',
            'help', 'support',
            'blog', 'blogs',
            'dev', 'developer', 'developers',
            'staging', 'stage',
            'test', 'testing',
            'demo', 'demos',
            'app', 'apps', 'application',
            'admin', 'administration',
            'portal', 'portals',
            'console', 'dashboard'
          ];

          const tagNameLower = subdomainTag.name.toLowerCase();
          const isGenericPattern = genericSubdomainPatterns.some(pattern =>
            tagNameLower === pattern || tagNameLower.includes(pattern)
          );

          if (isGenericPattern) {
            // Create the standalone parent tag
            const newStandaloneTag = await prisma.tag.create({
              data: {
                workspaceId,
                name: subdomainTag.name, // Keep the same clean name
                slug: `all-${subdomainTag.slug}`, // Prefix slug with "all-" to differentiate in database
                color: subdomainTag.color,
                depth: 0,
                parentId: null,
                isDefault: false,
                isAutoCreated: true,
                position: await prisma.tag.count({
                  where: {
                    workspaceId,
                    parentId: null,
                    depth: 0
                  }
                }) // Position at the end of top-level tags
              }
            });

            console.log(`Created standalone parent tag: ${newStandaloneTag.name} (${newStandaloneTag.slug}) for multi-parent subdomain tag`);

            // Add all bookmarks that have the subdomain tag to also have the standalone tag
            const bookmarksWithSubdomainTag = await prisma.bookmarkTag.findMany({
              where: {
                tagId: subdomainTag.id
              },
              select: {
                bookmarkId: true
              }
            });

            // Add the standalone tag to these bookmarks
            const bookmarkTagsToCreate = bookmarksWithSubdomainTag.map(bt => ({
              bookmarkId: bt.bookmarkId,
              tagId: newStandaloneTag.id
            }));

            if (bookmarkTagsToCreate.length > 0) {
              await prisma.bookmarkTag.createMany({
                data: bookmarkTagsToCreate,
                skipDuplicates: true
              });

              console.log(`Added standalone tag to ${bookmarkTagsToCreate.length} bookmarks`);
            }

            result.createdTags.push(newStandaloneTag);
          }
        }
      }
    }
  } catch (error) {
    console.error('Failed to create standalone parent tags:', error);
    result.errors.push(`Failed to create standalone parent tags: ${error}`);
  }
}

/**
 * Get which rule types have matches for this URL
 * Returns a Set of AutoTagRuleType that have matching rules
 */
async function getMatchedRuleTypes(
  workspaceId: string,
  url: string,
  domainParts: { domain: string; subdomain: string | null; fullDomain: string }
): Promise<Set<AutoTagRuleType>> {
  const matchedTypes = new Set<AutoTagRuleType>();

  try {
    // Get active rules for this workspace
    const activeRules = await prisma.autoTagRule.findMany({
      where: {
        workspaceId,
        isActive: true,
      },
      select: {
        type: true,
        pattern: true,
        matchType: true,
      },
    });

    for (const rule of activeRules) {
      let isMatch = false;

      // Check if rule matches the URL
      switch (rule.type) {
        case 'DOMAIN':
          isMatch = matchPattern(domainParts.domain, rule.pattern, rule.matchType);
          break;
        case 'SUBDOMAIN':
          if (domainParts.subdomain) {
            isMatch = matchPattern(domainParts.subdomain, rule.pattern, rule.matchType);
          }
          break;
        case 'FULL_DOMAIN':
          isMatch = matchPattern(domainParts.fullDomain, rule.pattern, rule.matchType);
          break;
        case 'URL_PATTERN':
          isMatch = matchPattern(url, rule.pattern, rule.matchType);
          break;
        case 'KEYWORD':
          // For keywords, we'd need the page title or content - skip for now
          break;
      }

      if (isMatch) {
        matchedTypes.add(rule.type);
      }
    }

    return matchedTypes;
  } catch (error) {
    console.error('Failed to check matched rule types:', error);
    return new Set();
  }
}

/**
 * Check if any AutoTagRules should be applied to this URL
 */
async function applyExistingAutoTagRules(
  workspaceId: string,
  url: string,
  domainParts: { domain: string; subdomain: string | null; fullDomain: string }
): Promise<{ tags: Tag[], rulesByType: Map<AutoTagRuleType, Tag[]> }> {
  try {
    // Get active rules for this workspace
    const activeRules = await prisma.autoTagRule.findMany({
      where: {
        workspaceId,
        isActive: true,
      },
      include: {
        primaryTag: true,
      },
      orderBy: {
        priority: 'desc',
      },
    });

    const matchedTags: Tag[] = [];
    const appliedRuleIds: string[] = [];
    const rulesByType = new Map<AutoTagRuleType, Tag[]>();

    for (const rule of activeRules) {
      let isMatch = false;

      // Check if rule matches the URL
      switch (rule.type) {
        case 'DOMAIN':
          isMatch = matchPattern(domainParts.domain, rule.pattern, rule.matchType);
          break;
        case 'SUBDOMAIN':
          if (domainParts.subdomain) {
            isMatch = matchPattern(domainParts.subdomain, rule.pattern, rule.matchType);
          }
          break;
        case 'FULL_DOMAIN':
          isMatch = matchPattern(domainParts.fullDomain, rule.pattern, rule.matchType);
          break;
        case 'URL_PATTERN':
          isMatch = matchPattern(url, rule.pattern, rule.matchType);
          break;
        case 'KEYWORD':
          // For keywords, we'd need the page title or content - skip for now
          break;
      }

      if (isMatch && rule.primaryTag) {
        matchedTags.push(rule.primaryTag);
        appliedRuleIds.push(rule.id);

        // Track which tags come from which rule types
        if (!rulesByType.has(rule.type)) {
          rulesByType.set(rule.type, []);
        }
        rulesByType.get(rule.type)!.push(rule.primaryTag);
      }
    }

    // Update applied counts for matched rules
    if (appliedRuleIds.length > 0) {
      await prisma.autoTagRule.updateMany({
        where: {
          id: { in: appliedRuleIds },
        },
        data: {
          appliedCount: { increment: 1 },
          lastAppliedAt: new Date(),
        },
      });
    }

    return { tags: matchedTags, rulesByType };
  } catch (error) {
    console.error('Failed to apply existing AutoTagRules:', error);
    return { tags: [], rulesByType: new Map() };
  }
}

/**
 * Helper function to match a value against a pattern
 */
function matchPattern(
  value: string,
  pattern: string,
  matchType: MatchType
): boolean {
  // Parse pattern - check if it's a JSON array of multiple patterns
  let patterns: string[];
  try {
    if (pattern.startsWith('[')) {
      patterns = JSON.parse(pattern);
    } else {
      patterns = [pattern];
    }
  } catch {
    patterns = [pattern];
  }

  // Check if any pattern matches
  for (const singlePattern of patterns) {
    // For now, use case-insensitive matching (can be made configurable later)
    const compareValue = value.toLowerCase();
    const comparePattern = singlePattern.toLowerCase();

    let isMatch = false;
    switch (matchType) {
      case 'EXACT':
        isMatch = compareValue === comparePattern;
        break;
      case 'CONTAINS':
        isMatch = compareValue.includes(comparePattern);
        break;
      case 'STARTS_WITH':
        isMatch = compareValue.startsWith(comparePattern);
        break;
      case 'ENDS_WITH':
        isMatch = compareValue.endsWith(comparePattern);
        break;
      case 'REGEX':
        try {
          const regex = new RegExp(comparePattern, 'gi');
          isMatch = regex.test(compareValue);
        } catch (error) {
          console.error('Invalid regex pattern:', comparePattern, error);
          isMatch = false;
        }
        break;
      default:
        isMatch = false;
    }

    // If any pattern matches, return true
    if (isMatch) {
      return true;
    }
  }

  // No patterns matched
  return false;
}
