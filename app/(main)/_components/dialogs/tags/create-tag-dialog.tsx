// @/app/(main)/_components/dialogs/tags/create-tag-dialog.tsx

"use client"

import React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ColorPicker } from '@/components/ui/color-picker'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import {
  CreateTagSchema,
  generateTagSlugFromName,
  getRandomDefaultColor
} from '@/schemas/tag'
import { useTags, useTagParentOptions, type Tag } from '@/hooks/core/tags'

// =====================================
// Types
// =====================================

interface CreateTagDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceSlug: string
  parentId?: string | null
  onSuccess?: (tag: Tag) => void
}

// Use the input type for the schema (before defaults are applied)
type CreateTagFormData = {
  name: string
  slug: string
  color: string
  parentId?: string
  position?: number
  isDefault?: boolean
  isAutoCreated?: boolean
}


// =====================================
// Component
// =====================================

export function CreateTagDialog({
  open,
  onOpenChange,
  workspaceSlug,
  parentId,
  onSuccess
}: CreateTagDialogProps) {
  const { createTag, isCreating } = useTags(workspaceSlug, {})
  const { options: parentOptions } = useTagParentOptions(workspaceSlug)

  const form = useForm<CreateTagFormData>({
    resolver: zodResolver(CreateTagSchema),
    defaultValues: {
      name: '',
      slug: '',
      color: getRandomDefaultColor(),
      parentId: parentId || undefined,
      // Provide actual default values instead of undefined
      position: 0,
      isDefault: false,
      isAutoCreated: false,
    },
    mode: 'onSubmit' // Changed from onChange to onSubmit for better UX
  })

  const handleSubmit = async (data: CreateTagFormData) => {
    if (!workspaceSlug) {
      return
    }

    try {
      // Transform form data to match the expected CreateTag type
      const tagData = {
        name: data.name.trim(),
        slug: data.slug.trim() || generateTagSlugFromName(data.name.trim()),
        color: data.color,
        parentId: data.parentId,
        position: data.position ?? 0,
        isDefault: data.isDefault ?? false,
        isAutoCreated: data.isAutoCreated ?? false,
      }

      const result = await createTag({
        workspaceSlug: workspaceSlug,
        tag: tagData
      })

      // Reset form
      form.reset({
        name: '',
        slug: '',
        color: getRandomDefaultColor(),
        parentId: parentId || undefined,
        position: 0,
        isDefault: false,
        isAutoCreated: false,
      })

      // Close dialog
      onOpenChange(false)

      // Call success callback with created tag
      if (onSuccess && result.tag) {
        onSuccess(result.tag)
      }
    } catch (error) {
      // Error handling is already done in the hook
      console.error('Failed to create tag:', error)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create New Tag</DialogTitle>
          <DialogDescription>
            Add a new tag to organize your workspace content.
            {parentId && ' This tag will be created as a child tag.'}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            {/* Tag Name */}
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g., Important, Work, Personal"
                      {...field}
                      onChange={(e) => {
                        field.onChange(e)
                        // Auto-generate slug from name if slug is empty or matches old name
                        const currentSlug = form.getValues('slug')
                        if (!currentSlug || currentSlug === generateTagSlugFromName(field.value)) {
                          const slug = generateTagSlugFromName(e.target.value)
                          form.setValue('slug', slug, { shouldValidate: true })
                        }
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Tag Slug */}
            <FormField
              control={form.control}
              name="slug"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Slug</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g., important, work, personal"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    URL-friendly identifier. Leave empty to auto-generate from name.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Tag Color */}
            <FormField
              control={form.control}
              name="color"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Color</FormLabel>
                  <FormControl>
                    <ColorPicker
                      value={field.value}
                      onChange={field.onChange}
                      className="w-full"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Parent Tag Selection */}
            <FormField
              control={form.control}
              name="parentId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Parent Tag (Optional)</FormLabel>
                  <Select onValueChange={(value) => field.onChange(value === 'NO_PARENT' ? undefined : value)} value={field.value || 'NO_PARENT'}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a parent tag or leave empty for top-level" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {parentOptions.map((option) => (
                        <SelectItem
                          key={option.id}
                          value={option.id}
                          disabled={option.disabled}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              style={{ marginLeft: `${Math.max(0, option.depth * 12)}px` }}
                              className={option.id === 'NO_PARENT' ? 'text-muted-foreground' : ''}
                            >
                              {option.id === 'NO_PARENT' ? 'Top Level (No Parent)' : option.name}
                            </span>
                            {option.disabled && (
                              <span className="text-xs text-muted-foreground">
                                (Max depth reached)
                              </span>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Choose a parent tag to create this as a child tag, or leave empty for a top-level tag.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isCreating}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isCreating}
              >
                {isCreating ? 'Creating...' : 'Create Tag'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
