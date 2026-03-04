// @/auth.config.ts

import type { NextAuthConfig } from "next-auth"

export const authConfig = {
  pages: {
    signIn: '/login', // Only valid NextAuth pages
  },
  session: {
    strategy: "jwt", // Required for Edge Runtime
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user
      const isOnAuth = nextUrl.pathname.startsWith('/login') || nextUrl.pathname.startsWith('/register')
      const isOnProtected = nextUrl.pathname.startsWith('/dashboard')

      if (isOnProtected) {
        if (isLoggedIn) return true
        return false // Redirect unauthenticated users to login page
      } else if (isOnAuth) {
        if (isLoggedIn) return Response.redirect(new URL('/dashboard', nextUrl))
        return true
      }

      return true
    },
  },
  providers: [], // Providers will be added in the main auth.ts file
} satisfies NextAuthConfig
