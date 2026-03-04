// @/lib/prisma.ts

import { PrismaClient } from "@prisma/client"
// import type { Prisma } from "@prisma/client"

// Type definitions for better TypeScript support
interface DatabaseInfo {
  database_name: string
  current_user: string
  version: string
}

interface ConnectionResult {
  status: 'connected' | 'disconnected'
  error: string | null
}

interface DatabaseInfoResult {
  connected: boolean
  info?: DatabaseInfo | string
  error?: string
  timestamp: string
}

// Enhanced Prisma client creation with middleware-based logging
const createPrismaClient = () => {
  const client = new PrismaClient({
    // Simple logging for development
    ...(process.env.NODE_ENV === 'development' && {
      log: ['warn', 'error'],
    }),

    datasources: {
      db: {
        url: process.env.DATABASE_URL
      }
    },

    errorFormat: 'minimal',
  })

  // Add middleware for detailed query timing (no TypeScript issues)
  if (process.env.NODE_ENV === 'development') {
    client.$use(async (params, next) => {
      const start = Date.now()
      const result = await next(params)
      const duration = Date.now() - start

      // Only log slow queries or if explicitly enabled
      if (duration > 100 || process.env.PRISMA_LOG_ALL_QUERIES === 'true') {
        const emoji = duration > 100 ? '🐌' : '⚡'
        console.log(`${emoji} ${params.model}.${params.action} (${duration}ms)`)

        if (process.env.PRISMA_LOG_ALL_QUERIES === 'true') {
          console.log('   Args:', JSON.stringify(params.args, null, 2))
        }
      }

      return result
    })
  }

  return client
}

// Keep your exact same global type definition
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient
  prismaListenersAdded?: boolean // Track if listeners are already added
}

// Use the optimized client creator, but maintain same interface
export const prisma = globalForPrisma.prisma || createPrismaClient()

// Keep your exact same singleton logic
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma

// OPTIMIZED: Minimal cleanup only for true process termination
if (process.env.NODE_ENV !== "production" && !globalForPrisma.prismaListenersAdded) {
  // Mark that we've added listeners to prevent duplication
  globalForPrisma.prismaListenersAdded = true

  // Only cleanup on true process termination - not on normal request completion
  const cleanup = async () => {
    try {
      await prisma.$disconnect()
      console.log('✅ Prisma client disconnected on process exit')
    } catch {
      // Silent cleanup - don't spam console
    }
  }

  // ONLY handle true process termination (not normal request flow)
  process.on('SIGTERM', cleanup)
  process.on('SIGINT', cleanup)

  // Handle uncaught exceptions (but don't force disconnect on every error)
  process.on('uncaughtException', async (error) => {
    console.error('Uncaught Exception:', error)
    // Let the process handle the exception naturally
  })

  // Handle unhandled promise rejections (but don't disconnect)
  process.on('unhandledRejection', async (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason)
    // Don't disconnect - just log it
  })
}

/**
 * Check database connection health
 * Usage: const { status } = await checkDatabaseConnection()
 */
export async function checkDatabaseConnection(): Promise<ConnectionResult> {
  try {
    await prisma.$queryRaw`SELECT 1`
    return { status: 'connected', error: null }
  } catch (error) {
    return {
      status: 'disconnected',
      error: error instanceof Error ? error.message : 'Unknown error'
    }
  }
}

/**
 * Manual cleanup function for development debugging
 * Usage: await cleanupPrismaConnections()
 */
export async function cleanupPrismaConnections(): Promise<boolean> {
  if (process.env.NODE_ENV !== "production") {
    try {
      await prisma.$disconnect()
      console.log('🧹 Prisma connections cleaned up manually')
      return true
    } catch (error) {
      console.warn('⚠️ Error during manual cleanup:', error instanceof Error ? error.message : 'Unknown error')
      return false
    }
  }
  return false // No cleanup needed in production
}

/**
 * Get connection info for debugging (development only)
 * Usage: const info = await getDatabaseInfo()
 */
export async function getDatabaseInfo(): Promise<DatabaseInfoResult> {
  if (process.env.NODE_ENV !== "production") {
    try {
      // Get basic database info for debugging with proper typing
      const result = await prisma.$queryRaw<DatabaseInfo[]>`
        SELECT
          current_database() as database_name,
          current_user as current_user,
          version() as version
      `

      return {
        connected: true,
        info: result[0],
        timestamp: new Date().toISOString()
      }
    } catch (error) {
      return {
        connected: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      }
    }
  }
  return {
    connected: true,
    info: 'Production mode - info disabled',
    timestamp: new Date().toISOString()
  }
}
