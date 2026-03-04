// @/auth.ts

import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { PrismaAdapter } from "@auth/prisma-adapter"
import { prisma } from "@/lib/prisma"
import { LoginSchema } from "@/schemas/auth"
import { verifyPassword } from "@/utils/auth/password"
import { logger } from "@/utils/logging/logger"
import { authConfig } from "./auth.config"
import type { UserRole } from "@prisma/client"

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  callbacks: {
    ...authConfig.callbacks,

    // Enhanced session callback to include user role
    async session({ session, token }) {
      const start = performance.now()

      if (token?.sub && session?.user) {
        session.user.id = token.sub

        // Add role from token with proper type checking
        if (token.role && typeof token.role === 'string') {
          // Validate that the role is a valid UserRole
          const validRoles: UserRole[] = ['USER', 'ADMIN']
          if (validRoles.includes(token.role as UserRole)) {
            session.user.role = token.role as UserRole
          } else {
            // Fallback to default role if invalid
            session.user.role = 'USER'
          }
        } else {
          // Default role if no role in token
          session.user.role = 'USER'
        }
      }

      const duration = performance.now() - start
      if (duration > 50) {
        console.log(`🐌 SLOW SESSION: ${duration.toFixed(1)}ms`)
      }

      return session
    },

    // JWT callback to include role
    async jwt({ token, user }) {
      // Type guard to check if user has role property
      if (user && 'role' in user && user.role) {
        // Ensure role is a valid UserRole
        const role = user.role as UserRole
        if (role === 'USER' || role === 'ADMIN') {
          token.role = role
        } else {
          token.role = 'USER'
        }
      }
      return token
    }
  },

  providers: [
    Credentials({
      async authorize(credentials) {
        try {
          logger.info("Auth attempt started", { email: credentials?.email })

          // Validate input using LoginSchema (@/schemas/auth)
          const { email, password } = await LoginSchema.parseAsync(credentials)

          // Find user in database
          const user = await prisma.user.findUnique({
            where: { email },
            select: {
              id: true,
              email: true,
              name: true,
              password: true,
              role: true,
            }
          })

          if (!user) {
            logger.auth("User not found", { email })
            return null
          }

          if (!user.password) {
            logger.auth("User has no password set", { userId: user.id })
            return null
          }

          // Verify password using reusable utility
          const isValidPassword = await verifyPassword(password, user.password)

          if (!isValidPassword) {
            logger.auth("Invalid password", { email })
            return null
          }

          try {
            await prisma.user.update({
              where: { id: user.id },
              data: { lastLogin: new Date() }
            })
            logger.success("Updated lastLogin for user", { userId: user.id })
          } catch (lastLoginError) {
            // Log error but don't block login
            logger.error("Failed to update lastLogin", lastLoginError)
          }

          logger.success("User authenticated successfully", { userId: user.id, email })

          // Return user object (exclude password)
          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
          } satisfies {
            id: string
            email: string
            name: string | null
            role: UserRole
          }
        } catch (error) {
          logger.auth("Authorization failed", error)
          return null
        }
      }
    })
  ],
})
