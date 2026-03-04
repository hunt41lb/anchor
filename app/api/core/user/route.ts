// @/app/api/core/user/route.ts

import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  // IMMEDIATE DEBUG - Remove these console.logs once you identify the issue
  console.log('🚀 USER API START:', new Date().toISOString())
  const startTime = performance.now()

  try {
    // Step 1: Check auth performance
    console.log('🔍 Step 1: Getting session...')
    const authStart = performance.now()
    const session = await auth()
    const authTime = performance.now() - authStart
    console.log(`✅ Step 1 Complete: Session obtained in ${authTime.toFixed(1)}ms`)

    if (!session?.user?.id) {
      console.log('❌ Unauthorized - no session')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Step 2: Check database connection
    console.log('🔍 Step 2: Testing database connection...')
    const dbTestStart = performance.now()
    await prisma.$queryRaw`SELECT 1`
    const dbTestTime = performance.now() - dbTestStart
    console.log(`✅ Step 2 Complete: Database ping in ${dbTestTime.toFixed(1)}ms`)

    // Step 3: Main database query
    console.log('🔍 Step 3: Querying user data for:', session.user.id)
    const dbQueryStart = performance.now()

    const userData = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        // User fields
        id: true,
        username: true,
        name: true,
        email: true,
        emailVerified: true,
        image: true,
        role: true,
        lastLogin: true,
        createdAt: true,
        updatedAt: true,
        // Preferences in single query
        preferences: {
          select: {
            id: true,
            mode: true,
            theme: true,
            defaultPage: true,
            sidebarCollapsed: true,
            createdAt: true,
            updatedAt: true,
          }
        }
      }
    })

    const dbQueryTime = performance.now() - dbQueryStart
    console.log(`✅ Step 3 Complete: User query in ${dbQueryTime.toFixed(1)}ms`)

    if (!userData) {
      console.log('❌ User not found for ID:', session.user.id)
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Step 4: Handle missing preferences
    let preferences = userData.preferences
    if (!preferences) {
      console.log('🔍 Step 4: Creating default preferences...')
      const prefCreateStart = performance.now()

      preferences = await prisma.userPreferences.create({
        data: {
          userId: session.user.id,
          mode: 'system',
          theme: 'default',
          defaultPage: 'dashboard',
          sidebarCollapsed: false,
        },
        select: {
          id: true,
          mode: true,
          theme: true,
          defaultPage: true,
          sidebarCollapsed: true,
          createdAt: true,
          updatedAt: true,
        }
      })

      const prefCreateTime = performance.now() - prefCreateStart
      console.log(`✅ Step 4 Complete: Preferences created in ${prefCreateTime.toFixed(1)}ms`)
    } else {
      console.log('✅ Step 4 Skipped: Preferences already exist')
    }

    // Step 5: Prepare response
    console.log('🔍 Step 5: Preparing response...')
    const responseStart = performance.now()

    const response = {
      profile: {
        id: userData.id,
        username: userData.username,
        name: userData.name,
        email: userData.email,
        emailVerified: userData.emailVerified,
        image: userData.image,
        role: userData.role,
        lastLogin: userData.lastLogin,
        createdAt: userData.createdAt,
        updatedAt: userData.updatedAt,
      },
      preferences
    }

    const responseTime = performance.now() - responseStart
    const totalTime = performance.now() - startTime

    console.log(`✅ Step 5 Complete: Response prepared in ${responseTime.toFixed(1)}ms`)
    console.log(`🎉 TOTAL SUCCESS: Combined user data completed in ${totalTime.toFixed(1)}ms`)

    // Log breakdown if slow
    if (totalTime > 1000) {
      console.log('🐌 PERFORMANCE BREAKDOWN:')
      console.log(`  - Auth: ${authTime.toFixed(1)}ms`)
      console.log(`  - DB Test: ${dbTestTime.toFixed(1)}ms`)
      console.log(`  - User Query: ${dbQueryTime.toFixed(1)}ms`)
      console.log(`  - Response Prep: ${responseTime.toFixed(1)}ms`)
      console.log(`  - TOTAL: ${totalTime.toFixed(1)}ms`)
    }

    return NextResponse.json(response, {
      headers: {
        'Cache-Control': 'private, no-cache, no-store, must-revalidate',
        'ETag': `"${userData.updatedAt.getTime()}-${preferences.updatedAt.getTime()}"`,
      }
    })

  } catch (error) {
    const totalTime = performance.now() - startTime
    console.error(`❌ ERROR: User API failed after ${totalTime.toFixed(1)}ms`)
    console.error('Error details:', error)

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
