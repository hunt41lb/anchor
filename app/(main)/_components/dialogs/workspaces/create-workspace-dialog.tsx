// @/app/(main)/_components/dialogs/workspaces/create-workspace-dialog.tsx

"use client"

import React, { useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Plus, Loader2 } from "lucide-react"

import {
  CreateWorkspaceSchema,
  generateSlugFromName,
} from "@/schemas/workspace"
import {
  CreateWorkspaceInput,
  WorkspaceListItem,
  transformCreateWorkspaceInput
} from "@/types/workspace-forms"
import { useCreateWorkspace, useSlugValidation  } from "@/hooks/core/workspaces"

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
// FIX: Use the proven icon picker
import { IconPicker } from "@/components/ui/icon-picker"
import { Badge } from "@/components/ui/badge"

interface CreateWorkspaceDialogProps {
  children?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSuccess?: (workspace: WorkspaceListItem) => void
}

export function CreateWorkspaceDialog({
  children,
  open,
  onOpenChange,
  onSuccess
}: CreateWorkspaceDialogProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  const { createWorkspaceAsync, isCreating } = useCreateWorkspace()

  // Use controlled open state if provided, otherwise use internal state
  const dialogOpen = open !== undefined ? open : isOpen
  const setDialogOpen = onOpenChange || setIsOpen

  const form = useForm<CreateWorkspaceInput>({
    resolver: zodResolver(CreateWorkspaceSchema),
    defaultValues: {
      name: "",
      slug: "",
      description: "",
      icon: "",
    },
    mode: "onBlur",
  })

  // Slug validation hook
  const slugValidation = useSlugValidation()

  // Watch form fields for real-time updates
  const watchedName = form.watch("name")
  const watchedSlug = form.watch("slug")

  // Auto-generate slug when name changes (if user hasn't manually set slug)
  useEffect(() => {
    if (watchedName && !slugValidation.touched) {
      const generatedSlug = generateSlugFromName(watchedName)
      form.setValue("slug", generatedSlug)
      slugValidation.setSlug(generatedSlug)
    }
  }, [watchedName, slugValidation.touched, form, slugValidation])

  // Update slug validation when form slug changes
  useEffect(() => {
    if (watchedSlug !== slugValidation.slug) {
      slugValidation.setSlug(watchedSlug)
    }
  }, [watchedSlug, slugValidation])

  // Handle slug change manually (for suggestions)
  const handleSlugChange = (newSlug: string) => {
    form.setValue("slug", newSlug)
    slugValidation.setSlug(newSlug)
  }

  // Handle form submission
  const onSubmit = async (data: CreateWorkspaceInput) => {
    try {
      // Final slug validation
      const slugCheckResult = await slugValidation.validateSlug()
      if (!slugCheckResult.valid) {
        form.setError("slug", {
          message: slugCheckResult.error || "Invalid slug"
        })
        return
      }

      // Transform the input data to ensure all required fields are properly set
      const workspaceData = transformCreateWorkspaceInput(data)

      // Create workspace
      const response = await createWorkspaceAsync(workspaceData)
      const newWorkspace = response.workspace

      // Success handling
      form.reset()
      slugValidation.reset()
      setDialogOpen(false)
      onSuccess?.(newWorkspace)

    } catch (error) {
      // Handle creation errors
      console.error('Failed to create workspace:', error)
      form.setError("root", {
        message: error instanceof Error ? error.message : "Failed to create workspace"
      })
    }
  }

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button size="sm" className="h-8">
            <Plus className="h-4 w-4 mr-1" />
            New Workspace
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create New Workspace</DialogTitle>
          <DialogDescription>
            Create a new workspace to organize your content and collaborate with others.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Root form errors */}
            {form.formState.errors.root && (
              <div className="rounded-md bg-destructive/15 p-3">
                <p className="text-sm text-destructive">
                  {form.formState.errors.root.message}
                </p>
              </div>
            )}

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
                      disabled={isCreating}
                      onChange={(e) => {
                        field.onChange(e)
                        slugValidation.handleNameChange(e.target.value)
                      }}
                    />
                  </FormControl>
                  <FormDescription>
                    Choose a descriptive name for your workspace.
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
                  <FormLabel>Workspace URL Slug</FormLabel>
                  <FormControl>
                    <div className="space-y-2">
                      <div className="flex items-center space-x-2">
                        <Input
                          placeholder="workspace-slug"
                          {...field}
                          disabled={isCreating}
                          onChange={(e) => {
                            field.onChange(e)
                            handleSlugChange(e.target.value)
                          }}
                          className={slugValidation.error && slugValidation.slug === field.value ?
                            "border-destructive" : ""}
                        />
                        {slugValidation.isChecking && (
                          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                        )}
                      </div>

                      {/* Slug validation feedback */}
                      {slugValidation.slug && !slugValidation.isChecking && (
                        <div className="flex items-center gap-2">
                          {slugValidation.isAvailable ? (
                            <Badge variant="secondary" className="text-green-600 bg-green-50">
                              ✓ Available
                            </Badge>
                          ) : (
                            <Badge variant="destructive" className="text-xs">
                              Not available
                            </Badge>
                          )}
                        </div>
                      )}

                      {/* Suggestions */}
                      {slugValidation.suggestions.length > 0 && !slugValidation.isAvailable && (
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground">Suggestions:</p>
                          <div className="flex flex-wrap gap-1">
                            {slugValidation.suggestions.slice(0, 3).map((suggestion) => (
                              <Button
                                key={suggestion}
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-6 text-xs"
                                onClick={() => handleSlugChange(suggestion)}
                                disabled={isCreating}
                              >
                                {suggestion}
                              </Button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </FormControl>
                  <FormDescription>
                    This will be used in your workspace URL. Only lowercase letters, numbers, and hyphens allowed.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Description */}
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Describe your workspace..."
                      className="min-h-[80px]"
                      {...field}
                      disabled={isCreating}
                    />
                  </FormControl>
                  <FormDescription>
                    Help others understand what this workspace is for.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Icon Picker */}
            <FormField
              control={form.control}
              name="icon"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Workspace Icon (Optional)</FormLabel>
                  <FormControl>
                    <IconPicker
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Choose an icon for your workspace"
                    />
                  </FormControl>
                  <FormDescription>
                    Select an icon to help identify your workspace.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Visibility */}
            <FormField
              control={form.control}
              name="visibility"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Workspace Visibility</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value || "PRIVATE"}
                    disabled={isCreating}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select visibility" />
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
                    Control who can see and access your workspace.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={isCreating}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isCreating || !slugValidation.isAvailable}
              >
                {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Workspace
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
