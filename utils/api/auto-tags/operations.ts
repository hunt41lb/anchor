// @/utils/api/auto-tags/operations.ts

import { prisma } from "@/lib/prisma";
import type { AutoTagSettings } from "@prisma/client";
import { 
  CreateAutoTagSettings,
  UpdateAutoTagSettings,
  validateAutoTagSettings,
} from "@/schemas/auto-tag-settings";

// =====================================
// AutoTagSettings Operations
// =====================================

/**
 * Get auto-tag settings for a workspace
 */
export async function getAutoTagSettings(
  workspaceId: string
): Promise<AutoTagSettings | null> {
  return await prisma.autoTagSettings.findUnique({
    where: { workspaceId },
  });
}

/**
 * Create auto-tag settings for a workspace
 */
export async function createAutoTagSettings(
  workspaceId: string,
  data: CreateAutoTagSettings
): Promise<AutoTagSettings> {
  // Validate settings
  const validation = validateAutoTagSettings(data);
  if (!validation.isValid) {
    throw new Error(`Invalid settings: ${validation.errors.join(', ')}`);
  }

  return await prisma.autoTagSettings.create({
    data: {
      workspaceId,
      ...data,
    },
  });
}

/**
 * Update auto-tag settings for a workspace
 */
export async function updateAutoTagSettings(
  workspaceId: string,
  data: UpdateAutoTagSettings
): Promise<AutoTagSettings> {
  // Check if settings exist
  const existing = await getAutoTagSettings(workspaceId);
  if (!existing) {
    throw new Error("Auto-tag settings not found");
  }

  // Merge with existing for validation
  const merged = { ...existing, ...data };
  const validation = validateAutoTagSettings(merged);
  if (!validation.isValid) {
    throw new Error(`Invalid settings: ${validation.errors.join(', ')}`);
  }

  return await prisma.autoTagSettings.update({
    where: { workspaceId },
    data,
  });
}

/**
 * Delete auto-tag settings for a workspace
 */
export async function deleteAutoTagSettings(
  workspaceId: string
): Promise<void> {
  await prisma.autoTagSettings.delete({
    where: { workspaceId },
  });
}

// =====================================
// Auto-Tag Statistics
// =====================================

/**
 * Get auto-tag statistics for a workspace
 */
export async function getAutoTagStats(workspaceId: string) {
  const [
    totalBookmarks,
    totalAutoCreatedTags,
    totalAutoTaggedBookmarks,
    autoCreatedTagsList,
    lastAutoTaggedBookmark,
  ] = await Promise.all([
    // Count total bookmarks in workspace
    prisma.bookmark.count({
      where: {
        workspaceId,
      },
    }),

    // Count total auto-created tags
    prisma.tag.count({
      where: {
        workspaceId,
        isAutoCreated: true,
      },
    }),

    // Count bookmarks with auto-tags
    prisma.bookmark.count({
      where: {
        workspaceId,
        hasAutoTags: true,
      },
    }),

    // Get all auto-created tags to categorize them
    prisma.tag.findMany({
      where: {
        workspaceId,
        isAutoCreated: true,
      },
      select: {
        name: true,
      },
    }),

    // Get the most recently auto-tagged bookmark
    prisma.bookmark.findFirst({
      where: {
        workspaceId,
        hasAutoTags: true,
        lastAutoTaggedAt: {
          not: null,
        },
      },
      orderBy: {
        lastAutoTaggedAt: 'desc',
      },
      select: {
        lastAutoTaggedAt: true,
      },
    }),
  ]);

  // Categorize tags as domain or subdomain based on whether they contain dots
  let domainTags = 0;
  let subdomainTags = 0;
  
  for (const tag of autoCreatedTagsList) {
    // If tag name contains dots, it's likely a subdomain (e.g., "docs.github.com")
    // Otherwise it's a domain (e.g., "github", "google")
    if (tag.name.includes('.')) {
      subdomainTags++;
    } else {
      domainTags++;
    }
  }

  return {
    totalBookmarks,
    totalAutoCreatedTags,
    totalAutoTaggedBookmarks,
    domainTags,
    subdomainTags,
    lastAutoTaggedAt: lastAutoTaggedBookmark?.lastAutoTaggedAt || null,
  };
}

// =====================================
// Bulk Operations
// =====================================

/**
 * Re-tag all bookmarks in a workspace with current auto-tag settings
 */
export async function retagAllBookmarks(workspaceId: string) {
  // Get settings
  const settings = await getAutoTagSettings(workspaceId);
  if (!settings || !settings.enabled) {
    throw new Error("Auto-tagging is not enabled for this workspace");
  }

  // Get all bookmarks in workspace
  const bookmarks = await prisma.bookmark.findMany({
    where: {
      workspaceId,
      archivedAt: null,
    },
    select: {
      id: true,
      url: true,
    },
  });

  // Import V2 engine functions with multi-parent support (avoid circular dependency)
  const { autoTagBookmarkV2, applyAutoTagsToBookmarkV2 } = await import("./engine-v2");

  const results = {
    processed: 0,
    tagged: 0,
    errors: [] as string[],
  };

  // Process bookmarks in batches
  const batchSize = 50;
  for (let i = 0; i < bookmarks.length; i += batchSize) {
    const batch = bookmarks.slice(i, i + batchSize);
    
    await Promise.all(
      batch.map(async (bookmark) => {
        try {
          const tagResult = await autoTagBookmarkV2({
            workspaceId,
            url: bookmark.url,
            settings,
          });

          if (tagResult.tags.length > 0) {
            await applyAutoTagsToBookmarkV2(
              bookmark.id,
              tagResult.tags.map(t => t.id)
            );
            results.tagged++;
          }

          results.processed++;
        } catch (error) {
          results.errors.push(`Failed to tag bookmark ${bookmark.id}: ${error}`);
        }
      })
    );
  }

  return results;
}

/**
 * Remove all auto-created tags from a workspace
 */
export async function removeAllAutoTags(workspaceId: string) {
  // First, remove all bookmark-tag relationships for auto-created tags
  await prisma.$executeRaw`
    DELETE FROM "BookmarkTag"
    WHERE "tagId" IN (
      SELECT id FROM "Tag"
      WHERE "workspaceId" = ${workspaceId}
      AND "isAutoCreated" = true
    )
  `;

  // Then delete all auto-created tags
  const deleted = await prisma.tag.deleteMany({
    where: {
      workspaceId,
      isAutoCreated: true,
    },
  });

  // Update bookmarks to reflect removal
  await prisma.bookmark.updateMany({
    where: {
      workspaceId,
      hasAutoTags: true,
    },
    data: {
      hasAutoTags: false,
      autoTagCount: 0,
      lastAutoTaggedAt: null,
    },
  });

  return {
    deletedTags: deleted.count,
  };
}

// =====================================
// Domain/Subdomain Management
// =====================================

/**
 * Add a domain to the ignored list
 */
export async function addIgnoredDomain(
  workspaceId: string,
  domain: string
): Promise<AutoTagSettings> {
  const settings = await getAutoTagSettings(workspaceId);
  if (!settings) {
    throw new Error("Auto-tag settings not found");
  }

  // Check if already ignored
  if (settings.ignoredDomains.includes(domain)) {
    return settings;
  }

  return await updateAutoTagSettings(workspaceId, {
    ignoredDomains: [...settings.ignoredDomains, domain],
  });
}

/**
 * Remove a domain from the ignored list
 */
export async function removeIgnoredDomain(
  workspaceId: string,
  domain: string
): Promise<AutoTagSettings> {
  const settings = await getAutoTagSettings(workspaceId);
  if (!settings) {
    throw new Error("Auto-tag settings not found");
  }

  return await updateAutoTagSettings(workspaceId, {
    ignoredDomains: settings.ignoredDomains.filter(d => d !== domain),
  });
}

/**
 * Add a subdomain to the ignored list
 */
export async function addIgnoredSubdomain(
  workspaceId: string,
  subdomain: string
): Promise<AutoTagSettings> {
  const settings = await getAutoTagSettings(workspaceId);
  if (!settings) {
    throw new Error("Auto-tag settings not found");
  }

  // Check if already ignored
  if (settings.ignoredSubdomains.includes(subdomain)) {
    return settings;
  }

  return await updateAutoTagSettings(workspaceId, {
    ignoredSubdomains: [...settings.ignoredSubdomains, subdomain],
  });
}

/**
 * Remove a subdomain from the ignored list
 */
export async function removeIgnoredSubdomain(
  workspaceId: string,
  subdomain: string
): Promise<AutoTagSettings> {
  const settings = await getAutoTagSettings(workspaceId);
  if (!settings) {
    throw new Error("Auto-tag settings not found");
  }

  return await updateAutoTagSettings(workspaceId, {
    ignoredSubdomains: settings.ignoredSubdomains.filter(s => s !== subdomain),
  });
}