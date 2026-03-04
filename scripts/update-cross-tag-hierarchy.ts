#!/usr/bin/env tsx

// Script to enable cross-tag hierarchy for existing workspaces
// This ensures that existing auto-tag settings get the new default

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function updateCrossTagHierarchy() {
  console.log('🔄 Updating existing auto-tag settings to enable cross-tag hierarchy...')
  
  try {
    // Update all existing AutoTagSettings to enable cross-tag hierarchy
    const result = await prisma.autoTagSettings.updateMany({
      where: {
        enableCrossTagHierarchy: false,
      },
      data: {
        enableCrossTagHierarchy: true,
      },
    })

    console.log(`✅ Updated ${result.count} auto-tag settings to enable cross-tag hierarchy`)
    
    // Also check how many workspaces don't have auto-tag settings yet
    const workspacesWithoutSettings = await prisma.workspace.count({
      where: {
        autoTagSettings: null,
      },
    })

    if (workspacesWithoutSettings > 0) {
      console.log(`ℹ️  Found ${workspacesWithoutSettings} workspaces without auto-tag settings`)
      console.log('   These will automatically use the new defaults when auto-tagging is first used')
    }

    console.log('✅ Cross-tag hierarchy update complete!')
  } catch (error) {
    console.error('❌ Failed to update cross-tag hierarchy:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

updateCrossTagHierarchy()