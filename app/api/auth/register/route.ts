// @/app/api/auth/register/route.ts

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { hashPassword } from '@/utils/auth/password'
import { RegisterSchema } from '@/schemas/auth'
import { logger } from '@/utils/logging/logger'

// POST /api/auth/register - Create new user account
export async function POST(request: Request) {
  try {
    const body = await request.json()

    // Validate input using your existing schema
    const validation = RegisterSchema.safeParse(body)

    if (!validation.success) {
      logger.warn("Registration validation failed", {
        errors: validation.error.format()
      })

      return NextResponse.json(
        {
          error: 'Invalid input data',
          details: validation.error.format()
        },
        { status: 400 }
      )
    }

    const { email, password, name, username } = validation.data

    logger.info("Registration attempt started", { email, username })

    // Check if user already exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email: email },
          { username: username }
        ]
      },
      select: { id: true, email: true, username: true }
    })

    if (existingUser) {
      const conflictField = existingUser.email === email ? 'email' : 'username'
      logger.warn("Registration failed - user exists", {
        email,
        username,
        conflictField
      })

      return NextResponse.json(
        {
          error: `A user with this ${conflictField} already exists`,
          field: conflictField
        },
        { status: 409 }
      )
    }

    // Hash the password
    const hashedPassword = await hashPassword(password)

    // Create the user
    const user = await prisma.user.create({
      data: {
        name,
        email,
        username,
        password: hashedPassword,
        role: 'USER', // Default role
      },
      select: {
        id: true,
        email: true,
        name: true,
        username: true,
        role: true,
        createdAt: true
      }
    })

    logger.success("User registered successfully", {
      userId: user.id,
      email: user.email,
      username: user.username
    })

    // Return user data (without password)
    return NextResponse.json({
      message: 'Registration successful',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        username: user.username,
        role: user.role,
        createdAt: user.createdAt
      }
    }, { status: 201 })

  } catch (error) {
    logger.error('Registration failed', error)

    // Handle Prisma unique constraint errors
    if (error && typeof error === 'object' && 'code' in error) {
      const prismaError = error as { code: string; meta?: { target?: string[] } }

      if (prismaError.code === "P2002") {
        const target = prismaError.meta?.target
        if (target?.includes("email")) {
          return NextResponse.json(
            { error: 'An account with this email already exists', field: 'email' },
            { status: 409 }
          )
        }
        if (target?.includes("username")) {
          return NextResponse.json(
            { error: 'This username is already taken', field: 'username' },
            { status: 409 }
          )
        }
      }
    }

    return NextResponse.json(
      { error: 'Registration failed. Please try again later.' },
      { status: 500 }
    )
  }
}
