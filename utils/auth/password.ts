// @/utils/auth/password.ts

import { hash, compare } from "bcryptjs"
import { logger } from "@/utils/logging/logger"

// Environment-based salt rounds for performance vs security balance
const getSaltRounds = (): number => {
  const env = process.env.NODE_ENV
  if (env === 'development') return 10  // ~100ms - faster for development
  if (env === 'production') return 12   // ~250-400ms - secure for production
  return 12 // Default to secure
}

/**
 * Hash a password using bcrypt
 * @param password - Plain text password to hash
 * @returns Promise<string> - Hashed password
 */
export async function hashPassword(password: string): Promise<string> {
  try {
    const saltRounds = getSaltRounds()
    logger.info("Hashing password", { saltRounds })

    const hashedPassword = await hash(password, saltRounds)

    logger.success("Password hashed successfully")
    return hashedPassword
  } catch (error) {
    logger.error("Failed to hash password", error)
    throw new Error("Password hashing failed")
  }
}

/**
 * Verify a password against a hash
 * @param password - Plain text password to verify
 * @param hashedPassword - Hashed password from database
 * @returns Promise<boolean> - True if password matches
 */
export async function verifyPassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  try {
    logger.info("Verifying password")

    const isValid = await compare(password, hashedPassword)

    if (isValid) {
      logger.success("Password verification successful")
    } else {
      logger.warn("Password verification failed - invalid password")
    }

    return isValid
  } catch (error) {
    logger.error("Password verification error", error)
    return false // On error, assume invalid password for security
  }
}
