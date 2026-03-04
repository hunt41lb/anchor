// @/scripts/test-multi-parent-tags.ts

import { prisma } from "@/lib/prisma";
import { autoTagBookmarkV2 } from "@/utils/api/auto-tags/engine-v2";
import { getTagWithRelationships } from "@/utils/api/tags/multi-parent-helpers";

async function testMultiParentTags() {
  console.log("🧪 Testing Multi-Parent Tag Support\n");
  console.log("=" .repeat(50));

  // Test workspace ID - you'll need to replace this with an actual workspace ID
  const workspaceId = process.env.TEST_WORKSPACE_ID || "YOUR_WORKSPACE_ID";
  
  if (workspaceId === "YOUR_WORKSPACE_ID") {
    console.error("❌ Please set TEST_WORKSPACE_ID environment variable");
    process.exit(1);
  }

  // Test URLs
  const testUrls = [
    "https://docker.com",
    "https://docs.docker.com/get-started",
    "https://docs.paloaltonetworks.com/prisma",
    "https://api.github.com/v3",
    "https://docs.github.com/en/rest",
  ];

  console.log(`\n📍 Testing with workspace: ${workspaceId}\n`);

  for (const url of testUrls) {
    console.log(`\n🔗 Processing URL: ${url}`);
    console.log("-".repeat(40));

    try {
      // Run auto-tagging
      const result = await autoTagBookmarkV2({
        workspaceId,
        url,
        skipAutoTagging: false,
      });

      console.log(`✅ Created/Found ${result.tags.length} tags:`);
      
      for (const tag of result.tags) {
        console.log(`   - ${tag.name} (${tag.slug})`);
        
        // Get the tag with all its relationships
        const tagWithRels = await getTagWithRelationships(tag.id);
        
        if (tagWithRels && tagWithRels.parents.length > 0) {
          console.log(`     Parents: ${tagWithRels.parents.map(p => p.name).join(", ")}`);
        }
      }

      if (result.relationships.length > 0) {
        console.log(`\n📊 Created ${result.relationships.length} relationships`);
      }

      if (result.errors.length > 0) {
        console.log(`\n⚠️  Errors: ${result.errors.join(", ")}`);
      }
    } catch (error) {
      console.error(`❌ Error processing ${url}:`, error);
    }
  }

  // Check the final state of "docs" tag
  console.log("\n" + "=".repeat(50));
  console.log("📋 Final State of 'docs' tag:");
  console.log("-".repeat(40));

  const docsTag = await prisma.tag.findFirst({
    where: {
      workspaceId,
      slug: "docs",
    },
  });

  if (docsTag) {
    const docsWithRels = await getTagWithRelationships(docsTag.id);
    
    if (docsWithRels) {
      console.log(`\n✨ Tag: ${docsWithRels.name}`);
      console.log(`   Slug: ${docsWithRels.slug}`);
      console.log(`   Auto-created: ${docsWithRels.isAutoCreated}`);
      console.log(`   Usage count: ${docsWithRels.autoTagCount}`);
      
      if (docsWithRels.parents.length > 0) {
        console.log(`\n   Has ${docsWithRels.parents.length} parent(s):`);
        for (const parent of docsWithRels.parents) {
          console.log(`   - ${parent.name} (${parent.slug})`);
        }
      }
      
      if (docsWithRels.children.length > 0) {
        console.log(`\n   Has ${docsWithRels.children.length} child(ren):`);
        for (const child of docsWithRels.children) {
          console.log(`   - ${child.name} (${child.slug})`);
        }
      }
    }
  } else {
    console.log("❌ 'docs' tag not found");
  }

  console.log("\n" + "=".repeat(50));
  console.log("✅ Test completed!\n");
}

// Run the test
testMultiParentTags()
  .catch(console.error)
  .finally(() => prisma.$disconnect());