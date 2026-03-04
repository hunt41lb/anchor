// @/app/api/core/workspaces/invites/route.ts

import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { logger } from '@/utils/logging/logger'

// GET - Get received invites for current user
export async function GET() {
  try {
    const session = await auth()

    if (!session?.user?.id || !session?.user?.email) {
      logger.warn('Unauthorized access to received invites')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userEmail = session.user.email

    logger.info('Fetching received invites', { userEmail })

    // Get received invites for the current user
    const invites = await prisma.workspaceInvite.findMany({
      where: {
        email: userEmail,
        acceptedAt: null, // Only pending invites
        expiresAt: { gt: new Date() } // Only non-expired invites
      },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        expiresAt: true,
        acceptedAt: true,
        workspace: {
          select: {
            id: true,
            slug: true,
            name: true,
            description: true,
            icon: true,
            visibility: true
          }
        },
        inviter: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    logger.success('Received invites fetched successfully', {
      userEmail,
      inviteCount: invites.length
    })

    return NextResponse.json(invites)

  } catch (error) {
    logger.error('Failed to fetch received invites', error)
    return NextResponse.json(
      { error: 'Failed to fetch received invites' },
      { status: 500 }
    )
  }
}
