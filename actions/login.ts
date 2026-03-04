// @/actions/login.ts

"use server"

import { signIn } from "@/auth"
import { LoginSchema } from "@/schemas/auth"
import { logger } from "@/utils/logging/logger"
import { AuthError } from "next-auth"
import z from "zod"

export type LoginActionState = {
  success: boolean
  errors?: {
    _form?: string[]
    email?: string[]
    password?: string[]
    code?: string[]
  }
}

export async function loginUser(
  _prevState: LoginActionState | undefined,
  formData: FormData
): Promise<LoginActionState> {
  try {
    logger.info("Login attempt started")

    const email = formData.get("email") as string
    const password = formData.get("password") as string

    const validationResult = await LoginSchema.safeParseAsync({
      email,
      password,
    })

    if (!validationResult.success) {
      const errorTree = z.treeifyError(validationResult.error)
      logger.warn("Login validation failed", errorTree)

      return {
        success: false,
        errors: {
          email: errorTree.properties?.email?.errors,
          password: errorTree.properties?.password?.errors,
          code: errorTree.properties?.code?.errors,
        },
      }
    }

    const { email: validEmail, password: validPassword, code: validCode } = validationResult.data

    // ✅ Simple auth - no redirect, let client handle navigation
    await signIn("credentials", {
      email: validEmail,
      password: validPassword,
      code: validCode,
      redirect: false, // Client will handle navigation
    })

    logger.success("Login successful", { email: validEmail })
    return { success: true }

  } catch (error) {
    if (error instanceof AuthError) {
      logger.auth("Authentication failed", {
        type: error.type,
        message: error.message
      })

      switch (error.type) {
        case "CredentialsSignin":
          return {
            success: false,
            errors: { _form: ["Invalid email or password"] },
          }
        default:
          return {
            success: false,
            errors: { _form: ["Login failed. Please try again."] },
          }
      }
    }

    logger.error("Unexpected login error", error)
    return {
      success: false,
      errors: { _form: ["An unexpected error occurred."] },
    }
  }
}
