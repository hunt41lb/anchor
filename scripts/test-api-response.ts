#!/usr/bin/env tsx

// Script to test what the API actually returns for tags

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// Simulate the lightweight tags API call
async function testApiResponse() {
  console.log('🔍 Testing lightweight tags API response...\n')
  
  try {
    const workspaceSlug = 'personal'
    
    // Find the workspace
    const workspace = await prisma.workspace.findUnique({
      where: { slug: workspaceSlug }
    })
    
    if (!workspace) {
      console.log('❌ Workspace not found')
      return
    }

    // Simulate the exact query from the API
    const tags = await prisma.tag.findMany({
      where: {
        workspaceId: workspace.id,
      },
      select: {
        id: true,
        slug: true,
        name: true,
        color: true,
        position: true,
        depth: true,
        isDefault: true,
        // Only basic parent info for hierarchy
        parent: {
          select: {
            id: true,
            name: true,
          }
        },
        // Get additional parents from TagRelationship
        parentRelations: {
          select: {
            parent: {
              select: {
                id: true,
                name: true,
              }
            }
          }
        },
        // Check if has children without loading them (both legacy and new relationships)
        _count: {
          select: {
            children: true,
            childRelations: true,
          }
        }
      },
      orderBy: { position: 'asc' },
    })

    console.log(`Found ${tags.length} tags:\n`)

    // Transform to lightweight format (like the API does)
    const lightweightTags = tags.map(tag => {
      // Extract additional parents from parentRelations
      const additionalParents = tag.parentRelations
        .map(rel => rel.parent)
        .filter(p => !tag.parent || p.id !== tag.parent.id) // Exclude the primary parent
      
      return {
        id: tag.id,
        slug: tag.slug,
        name: tag.name,
        color: tag.color,
        position: tag.position,
        depth: tag.depth,
        isDefault: tag.isDefault,
        parent: tag.parent,
        additionalParents: additionalParents.length > 0 ? additionalParents : undefined,
        hasChildren: tag._count.children > 0 || tag._count.childRelations > 0,
      }
    })

    // Show each tag and its parent info
    lightweightTags.forEach(tag => {
      console.log(`📄 Tag: "${tag.name}" (${tag.slug})`)
      console.log(`   Primary Parent: ${tag.parent ? tag.parent.name : 'None'}`)
      console.log(`   Additional Parents: ${tag.additionalParents ? tag.additionalParents.map(p => p.name).join(', ') : 'None'}`)
      console.log(`   Has Children: ${tag.hasChildren}`)
      console.log('')
    })

  } catch (error) {
    console.error('❌ Failed to test API response:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

testApiResponse()