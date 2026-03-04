// @/app/(main)/_components/dialogs/tags/edit-tag-dialog.tsx

"use client"

import React, { useEffect } from 'react'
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
import { Skeleton } from '@/components/ui/skeleton'
import { ColorPicker } from '@/components/ui/color-picker'
import { Checkbox } from '@/components/ui/checkbox'
import { ScrollArea } from '@/components/ui/scroll-area'

import {
  UpdateTagSchema,
  generateTagSlugFromName
} from '@/schemas/tag'
import { useTag, useTagParentOptions } from '@/hooks/core/tags'
import { logger } from '@/utils/logging/logger'

// =====================================
// Types
// =====================================

interface EditTagDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceSlug: string
  tagSlug: string
  onSuccess?: () => void
}

// Use the input type for the schema (all fields are optional for updates)
type UpdateTagFormData = {
  name?: string
  slug?: string
  color?: string
  parentId?: string | null // Legacy single parent
  parentIds?: string[] // Multiple parents
  position?: number
  isDefault?: boolean
}


// =====================================
// Component
// =====================================

export function EditTagDialog({
  open,
  onOpenChange,
  workspaceSlug,
  tagSlug,
  onSuccess
}: EditTagDialogProps) {
  const { tag, updateTag, isUpdating, isLoading } = useTag(workspaceSlug, tagSlug)
  const { options: parentOptions, isLoading: parentOptionsLoading } = useTagParentOptions(workspaceSlug, tag?.id) // Exclude current tag from parent options

  const form = useForm<UpdateTagFormData>({
    resolver: zodResolver(UpdateTagSchema),
    defaultValues: {
      name: '',
      slug: '',
      color: '#3B82F6',
      parentId: undefined,
      position: 0,
      isDefault: false,
    },
    mode: 'onSubmit'
  })

  // Populate form when tag data loads (only when dialog opens or tag changes)
  useEffect(() => {
    if (tag && open && !parentOptionsLoading) {
      // Collect all parent IDs from both legacy parent and parentRelations
      const allParentIds: string[] = []
      if (tag.parent?.id) {
        allParentIds.push(tag.parent.id)
      }
      if (tag.parentRelations) {
        tag.parentRelations.forEach(rel => {
          if (rel.parent?.id && !allParentIds.includes(rel.parent.id)) {
            allParentIds.push(rel.parent.id)
          }
        })
      }

      logger.info('Populating edit form with tag data', {
        tagId: tag.id,
        tagName: tag.name,
        tagSlug: tag.slug,
        tagColor: tag.color,
        parentIds: allParentIds,
        parentCount: allParentIds.length,
        parentOptionsCount: parentOptions.length
      })

      form.reset({
        name: tag.name,
        slug: tag.slug,
        color: tag.color,
        parentIds: allParentIds,
        parentId: tag.parent?.id || null, // Keep for backward compatibility
        position: tag.position,
        isDefault: tag.isDefault || false,
      })
    }
  }, [tag, open, parentOptionsLoading, form, parentOptions.length])

  const handleSubmit = async (data: UpdateTagFormData) => {
    if (!workspaceSlug || !tagSlug || !tag) {
      logger.error('Missing required data for tag update', {
        workspaceSlug,
        tagSlug,
        hasTag: !!tag
      })
      return
    }

    try {
      // Only include changed fields
      const updatedFields: UpdateTagFormData = {}

      if (data.name && data.name.trim() !== tag.name) {
        updatedFields.name = data.name.trim()
      }

      if (data.slug && data.slug.trim() !== tag.slug) {
        updatedFields.slug = data.slug.trim()
      }

      if (data.color && data.color !== tag.color) {
        updatedFields.color = data.color
      }

      // Handle parent changes - compare arrays
      const currentParentIds = form.getValues('parentIds') || []
      const originalParentIds: string[] = []
      if (tag.parent?.id) {
        originalParentIds.push(tag.parent.id)
      }
      if (tag.parentRelations) {
        tag.parentRelations.forEach(rel => {
          if (rel.parent?.id && !originalParentIds.includes(rel.parent.id)) {
            originalParentIds.push(rel.parent.id)
          }
        })
      }
      
      const parentIdsChanged = 
        currentParentIds.length !== originalParentIds.length ||
        !currentParentIds.every(id => originalParentIds.includes(id))
      
      if (parentIdsChanged) {
        updatedFields.parentIds = currentParentIds
      }

      if (data.position !== undefined && data.position !== tag.position) {
        updatedFields.position = data.position
      }

      if (data.isDefault !== undefined && data.isDefault !== tag.isDefault) {
        updatedFields.isDefault = data.isDefault
      }

      // Only update if there are actual changes
      if (Object.keys(updatedFields).length === 0) {
        logger.info('No changes detected, closing dialog', { tagSlug })
        onOpenChange(false)
        return
      }

      logger.info('Updating tag', {
        tagSlug,
        tagName: tag.name,
        updatedFields: Object.keys(updatedFields)
      })

      await updateTag({
        workspaceSlug,
        tagSlug,
        updates: updatedFields
      })

      // Close dialog
      onOpenChange(false)

      // Call success callback
      if (onSuccess) {
        onSuccess()
      }
    } catch (error) {
      // Error handling is already done in the hook with toast
      logger.error('Failed to update tag', {
        tagSlug,
        tagName: tag.name,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  }

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value
    form.setValue('name', newName)

    // Auto-update slug if it matches the current generated slug or is empty
    const currentSlug = form.getValues('slug')
    const expectedSlug = tag ? generateTagSlugFromName(tag.name) : ''

    if (!currentSlug || currentSlug === expectedSlug) {
      const newSlug = generateTagSlugFromName(newName)
      form.setValue('slug', newSlug, { shouldValidate: true })
    }
  }

  if (isLoading || parentOptionsLoading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Tag</DialogTitle>
            <DialogDescription>
              Loading tag details...
            </DialogDescription>
          </DialogHeader>

          {/* Skeleton Form */}
          <div className="space-y-4">
            {/* Name field skeleton */}
            <div className="space-y-2">
              <Skeleton className="h-4 w-12" /> {/* Label */}
              <Skeleton className="h-10 w-full" /> {/* Input */}
            </div>

            {/* Slug field skeleton */}
            <div className="space-y-2">
              <Skeleton className="h-4 w-8" /> {/* Label */}
              <Skeleton className="h-10 w-full" /> {/* Input */}
              <Skeleton className="h-3 w-3/4" /> {/* Description */}
            </div>

            {/* Color field skeleton */}
            <div className="space-y-2">
              <Skeleton className="h-4 w-10" /> {/* Label */}
              <Skeleton className="h-10 w-full" /> {/* Select */}
            </div>

            {/* Parent field skeleton */}
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" /> {/* Label */}
              <Skeleton className="h-10 w-full" /> {/* Select */}
            </div>
          </div>

          {/* Footer skeleton */}
          <div className="flex justify-end gap-2 mt-6">
            <Skeleton className="h-10 w-16" /> {/* Cancel button */}
            <Skeleton className="h-10 w-20" /> {/* Save button */}
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  if (!tag) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Tag</DialogTitle>
            <DialogDescription>
              Tag not found.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => onOpenChange(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Tag</DialogTitle>
          <DialogDescription>
            Update the details for {tag.name}.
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
                      onChange={handleNameChange}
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
                      value={field.value || tag?.color || '#3B82F6'}
                      onChange={field.onChange}
                      className="w-full"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Parent Tags Selection (Multiple) */}
            <FormField
              control={form.control}
              name="parentIds"
              render={({ field }) => {
                const selectedIds = field.value || []
                const availableOptions = parentOptions.filter(opt => opt.id !== 'NO_PARENT')

                return (
                  <FormItem>
                    <FormLabel>Parent Tags (Optional)</FormLabel>
                    <FormControl>
                      <div className="border rounded-md">
                        <ScrollArea className="h-[200px] p-3">
                          {availableOptions.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No available parent tags</p>
                          ) : (
                            <div className="space-y-2">
                              {availableOptions.map((option) => (
                                <div key={option.id} className="flex items-center space-x-2">
                                  <Checkbox
                                    id={`parent-${option.id}`}
                                    checked={selectedIds.includes(option.id)}
                                    onCheckedChange={(checked) => {
                                      const newIds = checked
                                        ? [...selectedIds, option.id]
                                        : selectedIds.filter(id => id !== option.id)
                                      field.onChange(newIds)
                                    }}
                                    disabled={option.disabled}
                                  />
                                  <label
                                    htmlFor={`parent-${option.id}`}
                                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer flex-1"
                                    style={{ marginLeft: `${Math.max(0, option.depth * 12)}px` }}
                                  >
                                    {option.name}
                                    {option.disabled && (
                                      <span className="text-xs text-muted-foreground ml-2">
                                        (Would create cycle)
                                      </span>
                                    )}
                                  </label>
                                </div>
                              ))}
                            </div>
                          )}
                        </ScrollArea>
                      </div>
                    </FormControl>
                    <FormDescription>
                      Select one or more parent tags. This tag will appear under each selected parent.
                      {selectedIds.length > 0 && (
                        <span className="block mt-1">
                          Currently selected: <strong>{selectedIds.length} parent{selectedIds.length !== 1 ? 's' : ''}</strong>
                        </span>
                      )}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )
              }}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isUpdating}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isUpdating}
              >
                {isUpdating ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
