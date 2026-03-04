// @/components/auth/login-form.tsx

"use client"

import React, { useCallback, useMemo } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import type * as z from "zod"

import { LoginSchema } from "@/schemas/auth"
import { useLogin } from "@/hooks/auth/use-auth"

import { AuthCardWrapper } from "@/components/auth/auth-card-wrapper";
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"

// Infer the form data type from the schema
type LoginFormData = z.infer<typeof LoginSchema>

interface LoginFormProps {
  onSuccess?: () => void
  className?: string
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  // Use React Query mutation directly
  const loginMutation = useLogin()

  // Client-side form validation using your existing schema
  const formConfig = useMemo(() => ({
    resolver: zodResolver(LoginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
    mode: "onBlur" as const,
  }), [])

  const form = useForm<LoginFormData>(formConfig)

  // Handle form submission with new API
  const handleSubmit = useCallback(async (data: LoginFormData) => {
    try {
      // Call the mutation with credentials object (not FormData)
      await loginMutation.mutateAsync({
        email: data.email,
        password: data.password
      })

      // Success is handled automatically by the mutation
      form.reset()
      onSuccess?.()

    } catch (error) {
      // Error handling is done automatically by the mutation
      // But we can set form-specific errors here if needed
      if (error instanceof Error && error.message.includes('Invalid email or password')) {
        form.setError("root", { message: error.message })
      }
    }
  }, [loginMutation, form, onSuccess])

  return (
    <AuthCardWrapper
      headerLabel="Welcome back! Sign in to your account"
      backButtonLabel="Don't have an account?"
      backButtonHref="/register"
      showSocial={false}
    >
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(handleSubmit)}
          className="space-y-4"
          autoComplete="on"
          id="login-form"
        >
          {/* Email Field */}
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="email"
                    placeholder="Enter your email"
                    disabled={loginMutation.isPending}
                    autoComplete="email"
                    name="email"
                    suppressHydrationWarning
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Password Field */}
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="password"
                    placeholder="Enter your password"
                    disabled={loginMutation.isPending}
                    autoComplete="current-password"
                    name="password"
                    suppressHydrationWarning
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Form-level errors */}
          {form.formState.errors.root && (
            <div className="bg-destructive/10 border border-destructive/20 text-destructive px-3 py-2 rounded-md text-sm">
              {form.formState.errors.root.message}
            </div>
          )}

          {/* Submit Button */}
          <Button
            type="submit"
            disabled={loginMutation.isPending}
            className="w-full"
          >
            {loginMutation.isPending ? "Signing in..." : "Sign In"}
          </Button>
        </form>
      </Form>
    </AuthCardWrapper>
  )
}

LoginForm.displayName = "LoginForm"
