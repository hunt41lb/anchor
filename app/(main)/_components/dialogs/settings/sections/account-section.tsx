// @/app/(main)/_components/dialogs/settings/sections/account-section.tsx

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useUserProfile } from '@/hooks/core/user/use-user'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { useEffect } from 'react'
import { toast } from 'sonner'

// Use a simplified schema for the form (based on your existing validation)
const AccountUpdateSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters').optional().or(z.literal('')),
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
})

export function AccountSection() {
  const { profile, updateProfileAsync, isUpdating } = useUserProfile()

  const form = useForm({
    resolver: zodResolver(AccountUpdateSchema),
    defaultValues: {
      username: '',
      name: '',
      email: '',
    },
  })

  // Update form when profile data loads
  useEffect(() => {
    if (profile) {
      form.reset({
        username: profile.username || '',
        name: profile.name || '',
        email: profile.email || '',
      })
    }
  }, [profile, form])

  const onSubmit = async (data: z.infer<typeof AccountUpdateSchema>) => {
    try {
      // Clean up the data (remove empty username)
      const updateData: {
        name: string
        email: string
        username?: string
      } = {
        name: data.name,
        email: data.email,
      }

      if (data.username && data.username.trim()) {
        updateData.username = data.username.trim()
      }

      await updateProfileAsync(updateData)

      toast.success('Profile updated', {
        description: 'Your profile has been successfully updated.',
      })
    } catch (error) {
      console.error('Failed to update account:', error)

      toast.error('Update failed', {
        description: error instanceof Error ? error.message : 'Failed to update profile. Please try again.',
      })
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="username"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Username (Optional)</FormLabel>
              <FormControl>
                <Input {...field} placeholder="Enter a username" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Full Name</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input {...field} type="email" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isUpdating}>
          {isUpdating ? 'Saving...' : 'Save Changes'}
        </Button>
      </form>
    </Form>
  )
}
