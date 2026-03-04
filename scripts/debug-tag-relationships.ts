#!/usr/bin/env tsx

// Script to debug tag relationships and multi-parent setup

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function debugTagRelationships() {
  console.log('🔍 Debugging tag relationships...\n')
  
  try {
    // Find Documentation tags
    const documentationTags = await prisma.tag.findMany({
      where: {
        name: {
          contains: 'Documentation',
          mode: 'insensitive',
        },
      },
      include: {
        workspace: {
          select: {
            name: true,
            slug: true,
          },
        },
        // Legacy parent
        parent: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        // Legacy children
        children: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        // New multi-parent relationships (this tag as child)
        parentRelations: {
          include: {
            parent: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
        // New multi-parent relationships (this tag as parent)
        childRelations: {
          include: {
            child: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
      },
    })

    console.log(`Found ${documentationTags.length} Documentation-related tags:\n`)

    for (const tag of documentationTags) {
      console.log(`📄 Tag: "${tag.name}" (ID: ${tag.id})`)
      console.log(`   Workspace: ${tag.workspace.name} (${tag.workspace.slug})`)
      console.log(`   Slug: ${tag.slug}`)
      console.log(`   Is Auto-created: ${tag.isAutoCreated}`)
      console.log(`   Depth: ${tag.depth}`)
      
      // Legacy parent
      if (tag.parent) {
        console.log(`   📋 Legacy Parent: "${tag.parent.name}" (ID: ${tag.parent.id})`)
      } else {
        console.log(`   📋 Legacy Parent: None`)
      }
      
      // Multi-parent relationships
      console.log(`   🔗 Parent Relationships: ${tag.parentRelations.length}`)
      tag.parentRelations.forEach((rel, index) => {
        console.log(`      ${index + 1}. "${rel.parent.name}" (ID: ${rel.parent.id})`)
      })
      
      // Children
      console.log(`   👶 Legacy Children: ${tag.children.length}`)
      tag.children.forEach((child, index) => {
        console.log(`      ${index + 1}. "${child.name}" (ID: ${child.id})`)
      })
      
      console.log(`   🔗 Child Relationships: ${tag.childRelations.length}`)
      tag.childRelations.forEach((rel, index) => {
        console.log(`      ${index + 1}. "${rel.child.name}" (ID: ${rel.child.id})`)
      })
      
      console.log('')
    }

    // Check auto-tag settings
    console.log('⚙️  Auto-tag settings:')
    const autoTagSettings = await prisma.autoTagSettings.findMany({
      include: {
        workspace: {
          select: {
            name: true,
            slug: true,
          },
        },
      },
    })

    autoTagSettings.forEach(settings => {
      console.log(`   Workspace: ${settings.workspace.name}`)
      console.log(`   Cross-tag hierarchy enabled: ${settings.enableCrossTagHierarchy}`)
      console.log(`   Auto hierarchy enabled: ${settings.enableAutoHierarchy}`)
      console.log(`   Domain tags enabled: ${settings.autoCreateDomainTags}`)
      console.log(`   Subdomain tags enabled: ${settings.autoCreateSubdomainTags}`)
      console.log('')
    })

    // Check all tag relationships in the TagRelationship table
    console.log('🔗 All TagRelationship entries:')
    const allRelationships = await prisma.tagRelationship.findMany({
      include: {
        parent: {
          select: {
            name: true,
            slug: true,
          },
        },
        child: {
          select: {
            name: true,
            slug: true,
          },
        },
      },
    })

    console.log(`Found ${allRelationships.length} relationships:`)
    allRelationships.forEach((rel, index) => {
      console.log(`   ${index + 1}. "${rel.parent.name}" -> "${rel.child.name}"`)
    })

  } catch (error) {
    console.error('❌ Failed to debug tag relationships:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

debugTagRelationships()