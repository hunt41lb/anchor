// @/actions/register.ts

"use server"

import { signIn } from "@/auth"
import { RegisterSchema } from "@/schemas/auth"
import { logger } from "@/utils/logging/logger"
import { hashPassword } from "@/utils/auth/password"
import { prisma } from "@/lib/prisma"
import { AuthError } from "next-auth"
import z from "zod"

type RegisterResult = {
  success?: boolean
  message?: string
  errors?: {
    email?: string[]
    password?: string[]
    confirmPassword?: string[]
    name?: string[]
    username?: string[]
    _form?: string[]
  }
}

type PrismaError = {
  code: string
  meta?: { target?: string[] }
}

export async function registerUser(
  _prevState: RegisterResult | undefined,
  formData: FormData
): Promise<RegisterResult> {
  try {
    logger.info("Registration attempt started", {
      email: formData.get("email")
    })

    const result = RegisterSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
      name: formData.get("name"),
      username: formData.get("username"),
    })

    if (!result.success) {
      const errorTree = z.treeifyError(result.error)
      logger.warn("Registration validation failed", errorTree)
      return {
        errors: {
          email: errorTree.properties?.email?.errors,
          password: errorTree.properties?.password?.errors,
          name: errorTree.properties?.name?.errors,
          username: errorTree.properties?.username?.errors,
        },
        message: "Please check your input and try again"
      }
    }

    const { email, password, name, username } = result.data

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true }
    })

    if (existingUser) {
      logger.warn("Registration failed - user exists", { email })
      return {
        errors: { email: ["An account with this email already exists"] },
        message: "Account already exists"
      }
    }

    const hashedPassword = await hashPassword(password)

    const user = await prisma.user.create({
      data: { name, email, username, password: hashedPassword },
      select: { id: true, email: true, name: true, username: true, role: true }
    })

    logger.success("User registered successfully", {
      userId: user.id,
      email: user.email
    })

    // Auto sign-in - let client handle navigation
    try {
      await signIn("credentials", {
        email,
        password,
        redirect: false
      })

      logger.success("User registered and signed in successfully", {
        userId: user.id,
        email: user.email
      })

      return {
        success: true,
        message: "Account created and signed in successfully!"
      }
    } catch (signInError) {
      if (signInError instanceof AuthError) {
        logger.warn("Registration successful but auto sign-in failed", signInError)
        return {
          success: true,
          message: "Account created successfully! Please sign in."
        }
      }
      throw signInError
    }

  } catch (error) {
    logger.error("Registration failed", error)

    if (error && typeof error === 'object' && 'code' in error) {
      const prismaError = error as PrismaError

      if (prismaError.code === "P2002") {
        const target = prismaError.meta?.target
        if (target?.includes("email")) {
          return {
            errors: { email: ["An account with this email already exists"] },
            message: "Email already registered"
          }
        }
        if (target?.includes("username")) {
          return {
            errors: { username: ["This username is already taken"] },
            message: "Username not available"
          }
        }
      }
    }

    return {
      errors: { _form: ["Registration failed. Please try again later."] },
      message: "Something went wrong"
    }
  }
}

export type RegisterActionState = RegisterResult
