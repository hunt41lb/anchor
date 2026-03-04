// @/app/api/core/user/preferences/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import { UpdateUserPreferencesSchema, getDefaultPreferences } from '@/schemas/user-preferences'

export async function GET() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let preferences = await prisma.userPreferences.findFirst({
      where: { userId: session.user.id },
      select: {
        id: true,
        mode: true,
        theme: true,
        defaultPage: true,
        sidebarCollapsed: true,
        quickAccessOrder: true,
        createdAt: true,
        updatedAt: true,
      }
    })

    // Create default preferences if none exist
    if (!preferences) {
      const defaultPrefs = getDefaultPreferences(session.user.id)
      preferences = await prisma.userPreferences.create({
        data: {
          ...defaultPrefs,
          quickAccessOrder: defaultPrefs.quickAccessOrder ?? Prisma.JsonNull
        },
        select: {
          id: true,
          mode: true,
          theme: true,
          defaultPage: true,
          sidebarCollapsed: true,
          quickAccessOrder: true,
          createdAt: true,
          updatedAt: true,
        }
      })
    }

    return NextResponse.json(preferences, {
      headers: {
        'Cache-Control': 'private, max-age=300', // 5 minutes cache
        'ETag': `"${preferences.updatedAt.getTime()}"`,
      }
    })
  } catch (error) {
    console.error('Failed to fetch user preferences:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()

    // Use your existing validation schema
    const updateData = UpdateUserPreferencesSchema.parse(body)

    // Upsert preferences (create if doesn't exist, update if exists)
    const updatedPreferences = await prisma.userPreferences.upsert({
      where: { userId: session.user.id },
      update: {
        ...updateData,
        quickAccessOrder: updateData.quickAccessOrder === null
          ? Prisma.JsonNull
          : updateData.quickAccessOrder,
        updatedAt: new Date(),
      },
      create: {
        ...getDefaultPreferences(session.user.id),
        ...updateData,
        quickAccessOrder: updateData.quickAccessOrder === null
          ? Prisma.JsonNull
          : updateData.quickAccessOrder ?? Prisma.JsonNull,
      },
      select: {
        id: true,
        mode: true,
        theme: true,
        defaultPage: true,
        sidebarCollapsed: true,
        quickAccessOrder: true,
        createdAt: true,
        updatedAt: true,
      }
    })

    return NextResponse.json(updatedPreferences, {
      headers: {
        'ETag': `"${updatedPreferences.updatedAt.getTime()}"`,
      }
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json(
        { error: 'Validation failed', details: error.message },
        { status: 400 }
      )
    }

    console.error('Failed to update user preferences:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
