// @/components/auth/register-form.tsx

"use client"

import { useEffect, useCallback } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import type * as z from "zod"

import { RegisterSchema } from "@/schemas/auth"
import { useRegister } from "@/hooks/auth/use-auth"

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
type RegisterFormData = z.infer<typeof RegisterSchema>

interface RegisterFormProps {
  onSuccess?: () => void
  className?: string
}

export function RegisterForm({ onSuccess }: RegisterFormProps) {
  //Use React Query mutation directly
  const registerMutation = useRegister()

  // Client-side form validation using your existing schema
  const form = useForm<RegisterFormData>({
    resolver: zodResolver(RegisterSchema),
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
      name: "",
      username: "",
    },
    mode: "onBlur", // Validate on blur for better UX
  })

  // Email field auto-populate username
  const watchEmail = form.watch("email")

  useEffect(() => {
    if (watchEmail && watchEmail.includes("@")) {
      const emailUsername = watchEmail.split("@")[0]
      // Only update if username field is empty or was auto-generated
      const currentUsername = form.getValues("username")
      if (!currentUsername || currentUsername === watchEmail.split("@")[0]) {
        form.setValue("username", emailUsername)
      }
    }
  }, [watchEmail, form])

  // Handle form submission with new API
  const handleSubmit = useCallback(async (data: RegisterFormData) => {
    try {
      // Convert to FormData as expected by the new useRegister hook
      const formData = new FormData()
      formData.append("email", data.email)
      formData.append("password", data.password)
      formData.append("confirmPassword", data.confirmPassword)
      formData.append("name", data.name)
      formData.append("username", data.username)

      // Call the mutation with FormData
      await registerMutation.mutateAsync(formData)

      // Success is handled automatically by the mutation
      form.reset()
      onSuccess?.()

    } catch (error) {
      // Error handling is done automatically by the mutation
      // But we can set form-specific errors here if needed
      if (error instanceof Error) {
        try {
          // Try to parse structured error from registration
          const parsed = JSON.parse(error.message)

          // Set field-specific errors
          if (parsed.email) {
            form.setError("email", { message: parsed.email[0] })
          }
          if (parsed.username) {
            form.setError("username", { message: parsed.username[0] })
          }
          if (parsed.password) {
            form.setError("password", { message: parsed.password[0] })
          }
          if (parsed.name) {
            form.setError("name", { message: parsed.name[0] })
          }
        } catch {
          // If not structured error, show general error
          form.setError("root", { message: error.message })
        }
      }
    }
  }, [registerMutation, form, onSuccess])

  return (
    <AuthCardWrapper
      headerLabel="Create Account"
      backButtonLabel="Back to Login"
      backButtonHref="/login"
      showSocial={false}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
          {/* Name Field */}
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="text"
                    placeholder="Enter your full name"
                    disabled={registerMutation.isPending}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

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
                    disabled={registerMutation.isPending}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Username Field - AUTO-POPULATES FROM EMAIL */}
          <FormField
            control={form.control}
            name="username"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Username</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="text"
                    placeholder="Choose a username"
                    disabled={registerMutation.isPending}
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
                    placeholder="Create a secure password"
                    disabled={registerMutation.isPending}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Verify Password Field - PASSWORD CONFIRMATION */}
          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Verify Password</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="password"
                    placeholder="Confirm your password"
                    disabled={registerMutation.isPending}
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
            disabled={registerMutation.isPending}
            className="w-full"
          >
            {registerMutation.isPending ? "Creating Account..." : "Create Account"}
          </Button>
        </form>
      </Form>
    </AuthCardWrapper>
  )
}
