// @/app/(main)/_components/dialogs/workspaces/edit-workspace-dialog.tsx

"use client"

import React, { useEffect, useMemo } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Edit, Loader2, Settings } from "lucide-react"

import {
  UpdateWorkspaceSchema,
  type UpdateWorkspace
} from "@/schemas/workspace"
import { useWorkspace, useSlugValidation } from "@/hooks/core/workspaces"
import { WorkspaceDetails } from "@/types/workspace-forms"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { IconPicker } from "@/components/ui/icon-picker"
import { Badge } from "@/components/ui/badge"

interface EditWorkspaceDialogProps {
  workspaceSlug: string
  children?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSuccess?: (workspace: WorkspaceDetails) => void
}

export function EditWorkspaceDialog({
  workspaceSlug,
  children,
  open,
  onOpenChange,
  onSuccess
}: EditWorkspaceDialogProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  // Only fetch workspace data when dialog is open or workspaceSlug is always provided
  const { workspace, updateWorkspaceAsync, isUpdating, canEdit } = useWorkspace(workspaceSlug)

  // Use controlled open state if provided, otherwise use internal state
  const dialogOpen = open !== undefined ? open : isOpen
  const setDialogOpen = onOpenChange || setIsOpen

  // Memoize workspace values to prevent unnecessary re-renders
  const workspaceValues = useMemo(() => {
    if (!workspace) return null
    return {
      name: workspace.name,
      slug: workspace.slug,
      description: workspace.description || "",
      icon: workspace.icon || "",
      visibility: workspace.visibility,
    }
  }, [workspace]) // Using just workspace object instead of individual properties

  const form = useForm<UpdateWorkspace>({
    resolver: zodResolver(UpdateWorkspaceSchema),
    defaultValues: {
      name: "",
      slug: "",
      description: "",
      icon: "",
      visibility: "PRIVATE",
    },
    mode: "onBlur",
  })

  // Slug validation hook
  const slugValidation = useSlugValidation()

  // Watch form fields for real-time updates
  const watchedSlug = form.watch("slug")

  // Reset form when workspace data loads - using memoized values to prevent infinite loops
  useEffect(() => {
    if (workspaceValues && dialogOpen) {
      form.reset(workspaceValues)
      slugValidation.setSlug(workspaceValues.slug)
    }
    // ESLint disabled: form and slugValidation objects change on every render
    // Including them would cause infinite loops. They're used for their methods only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceValues, dialogOpen])

  // Update slug validation when form slug changes
  useEffect(() => {
    // Handle potential undefined watchedSlug
    const currentSlug = watchedSlug || ""
    if (currentSlug !== slugValidation.slug) {
      slugValidation.setSlug(currentSlug)
    }
    // ESLint disabled: slugValidation object changes on every render
    // Including it would cause infinite loops. We only need its methods.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedSlug])

  // Handle form submission
  const onSubmit = async (data: UpdateWorkspace) => {
    if (!workspace) return

    try {
      // Only validate slug if it has changed
      if (data.slug !== workspace.slug) {
        const slugCheckResult = await slugValidation.validateSlug()
        if (!slugCheckResult.valid) {
          form.setError("slug", {
            message: slugCheckResult.error || "Invalid slug"
          })
          return
        }
      }

      // Update workspace
      const updatedWorkspace = await updateWorkspaceAsync(data)

      // Success handling
      setDialogOpen(false)
      onSuccess?.(updatedWorkspace)

    } catch (error) {
      // Error handling - check for specific errors
      if (error instanceof Error) {
        if (error.message.includes("slug already exists")) {
          form.setError("slug", { message: "This slug is already taken" })
        } else {
          form.setError("root", { message: error.message })
        }
      }
    }
  }

  // Handle dialog close
  const handleOpenChange = (open: boolean) => {
    if (!open && !isUpdating) {
      // Reset form to original values
      if (workspaceValues) {
        form.reset(workspaceValues)
        slugValidation.setSlug(workspaceValues.slug)
      }
    }
    setDialogOpen(open)
  }

  // Handle manual slug changes
  const handleSlugChange = (value: string) => {
    form.setValue("slug", value)
    slugValidation.setSlug(value)
    if (slugValidation.setTouched) {
      slugValidation.setTouched(true)
    }
  }

  // Don't render if user can't edit
  if (!canEdit) {
    return null
  }

  // Don't render if workspace hasn't loaded yet
  if (!workspace) {
    return null
  }

  return (
    <Dialog open={dialogOpen} onOpenChange={handleOpenChange}>
      {open === undefined && (
        <DialogTrigger asChild>
          {children || (
            <Button variant="outline" size="sm" className="gap-2">
              <Settings className="h-4 w-4" />
              Edit Workspace
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Workspace</DialogTitle>
          <DialogDescription>
            Update your workspace settings and information.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Workspace Name */}
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Workspace Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter workspace name"
                      {...field}
                      disabled={isUpdating}
                    />
                  </FormControl>
                  <FormDescription>
                    The display name for your workspace
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Workspace Slug */}
            <FormField
              control={form.control}
              name="slug"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Workspace URL</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        placeholder="workspace-url"
                        {...field}
                        onChange={(e) => {
                          field.onChange(e)
                          handleSlugChange(e.target.value)
                        }}
                        disabled={isUpdating}
                        className="pr-20"
                      />
                      <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                        {slugValidation.isChecking && (
                          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                        )}
                        {!slugValidation.isChecking && slugValidation.slug && (
                          <Badge
                            variant={
                              slugValidation.slug === workspace.slug
                                ? "secondary"
                                : slugValidation.isAvailable
                                ? "default"
                                : "destructive"
                            }
                            className="text-xs"
                          >
                            {slugValidation.slug === workspace.slug
                              ? "Current"
                              : slugValidation.isAvailable
                              ? "Available"
                              : "Taken"}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </FormControl>
                  <FormDescription>
                    URL-friendly name: /workspaces/{form.watch("slug") || "your-slug"}
                  </FormDescription>

                  {/* Suggestions moved outside FormDescription to avoid nesting div in p */}
                  {slugValidation.suggestions.length > 0 && (
                    <div className="mt-2">
                      <span className="text-sm">Suggestions: </span>
                      {slugValidation.suggestions.map((suggestion) => (
                        <Button
                          key={suggestion}
                          type="button"
                          variant="link"
                          size="sm"
                          className="h-auto p-0 mr-2 text-xs"
                          onClick={() => handleSlugChange(suggestion)}
                          disabled={isUpdating}
                        >
                          {suggestion}
                        </Button>
                      ))}
                    </div>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Workspace Description */}
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Brief description of your workspace"
                      className="resize-none"
                      {...field}
                      // Convert null to empty string for textarea compatibility
                      value={field.value || ""}
                      disabled={isUpdating}
                    />
                  </FormControl>
                  <FormDescription>
                    Help others understand what this workspace is for
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Workspace Icon */}
            <FormField
              control={form.control}
              name="icon"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Workspace Icon</FormLabel>
                  <FormControl>
                    <div className={isUpdating ? "pointer-events-none opacity-50" : ""}>
                      <IconPicker
                        // Convert null to undefined for IconPicker compatibility
                        value={field.value || undefined}
                        onChange={field.onChange}
                      />
                    </div>
                  </FormControl>
                  <FormDescription>
                    Choose an icon to represent your workspace
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Workspace Visibility */}
            <FormField
              control={form.control}
              name="visibility"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Visibility</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    disabled={isUpdating}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select visibility">
                          {field.value === "PRIVATE" && "Private"}
                          {field.value === "PUBLIC" && "Public"}
                        </SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="PRIVATE">
                        <div className="flex flex-col items-start gap-1">
                          <span className="font-medium">Private</span>
                          <span className="text-xs text-muted-foreground">
                            Only invited members can access
                          </span>
                        </div>
                      </SelectItem>
                      <SelectItem value="PUBLIC">
                        <div className="flex flex-col items-start gap-1">
                          <span className="font-medium">Public</span>
                          <span className="text-xs text-muted-foreground">
                            Anyone can discover and request access
                          </span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Choose who can see and access your workspace
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Form-level errors */}
            {form.formState.errors.root && (
              <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3">
                <p className="text-sm text-destructive">
                  {form.formState.errors.root.message}
                </p>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isUpdating}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isUpdating || (slugValidation.slug !== workspace.slug && !slugValidation.isAvailable)}
                className="gap-2"
              >
                {isUpdating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <Edit className="h-4 w-4" />
                    Update Workspace
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
