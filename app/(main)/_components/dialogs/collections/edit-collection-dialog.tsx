// @/app/(main)/_components/dialogs/collections/edit-collection-dialog.tsx

"use client"

import React, { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { Loader2, Search, X, Settings } from "lucide-react"

import type {
  DashboardCollectionListItem
} from "@/hooks/core/dashboard-collections"
import { useDashboardCollection } from "@/hooks/core/dashboard-collections"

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
import { IconPicker } from "@/components/ui/icon-picker"
import { ColorPicker } from "@/components/ui/color-picker"
import { Badge } from "@/components/ui/badge"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"

interface EditCollectionDialogProps {
  collection: DashboardCollectionListItem
  children?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSuccess?: () => void
}

interface SelectedTag {
  id: string
  tagId: string
  workspaceId: string
  tag: {
    name: string
    color: string
  }
  workspace: {
    name: string
    slug: string
  }
}

export function EditCollectionDialog({
  collection,
  children,
  open,
  onOpenChange,
  onSuccess
}: EditCollectionDialogProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedTags, setSelectedTags] = useState<SelectedTag[]>([])
  const [tagSearchOpen, setTagSearchOpen] = useState(false)
  const [tagSearch, setTagSearch] = useState("")

  const { updateCollection, isUpdating } = useDashboardCollection(collection.id)

  // Use controlled open state if provided, otherwise use internal state
  const dialogOpen = open !== undefined ? open : isOpen
  const setDialogOpen = onOpenChange || setIsOpen

  interface EditFormData {
    name: string
    description?: string
    icon?: string
    color?: string
    isVisible: boolean
  }

  const form = useForm<EditFormData>({
    defaultValues: {
      name: collection.name,
      description: "",
      icon: collection.icon || "",
      color: collection.color || "",
      isVisible: collection.isVisible,
    },
    mode: "onBlur",
  })

  // Initialize selected tags from collection data
  useEffect(() => {
    if (collection.tags) {
      setSelectedTags(collection.tags)
    }
  }, [collection.tags])


  // Get all tags from all workspaces for selection
  const allTags = React.useMemo(() => {
    const tags: SelectedTag[] = []
    // TODO: We'll need to fetch tags for each workspace
    // For now, this is placeholder until we have a way to get all user tags
    return tags
  }, [])

  // Filter tags based on search
  const filteredTags = React.useMemo(() => {
    if (!tagSearch.trim()) return allTags
    return allTags.filter(tag =>
      tag.tag.name.toLowerCase().includes(tagSearch.toLowerCase()) ||
      tag.workspace.name.toLowerCase().includes(tagSearch.toLowerCase())
    )
  }, [allTags, tagSearch])

  const handleAddTag = (tag: SelectedTag) => {
    if (!selectedTags.find(selected => selected.id === tag.id)) {
      setSelectedTags(prev => [...prev, tag])
    }
    setTagSearchOpen(false)
    setTagSearch("")
  }

  const handleRemoveTag = (tagId: string) => {
    setSelectedTags(prev => prev.filter(tag => tag.id !== tagId))
  }

  // Handle form submission
  const onSubmit = async (data: EditFormData) => {
    try {
      const updateData = {
        ...data,
        tags: selectedTags.map((tag, index) => ({
          tagId: tag.tagId,
          workspaceId: tag.workspaceId,
          position: index
        }))
      }

      updateCollection(updateData)

      // Success handling
      setDialogOpen(false)
      onSuccess?.()

    } catch (error) {
      console.error('Failed to update collection:', error)
      form.setError("root", {
        message: error instanceof Error ? error.message : "Failed to update collection"
      })
    }
  }

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button size="sm" variant="outline">
            <Settings className="h-4 w-4 mr-1" />
            Edit Collection
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Collection</DialogTitle>
          <DialogDescription>
            Update your tag collection settings and manage included tags.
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

            {/* Collection Name */}
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Collection Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter collection name"
                      {...field}
                      disabled={isUpdating}
                    />
                  </FormControl>
                  <FormDescription>
                    Choose a descriptive name for your tag collection.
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
                      placeholder="Describe your collection..."
                      className="min-h-[80px]"
                      {...field}
                      disabled={isUpdating}
                    />
                  </FormControl>
                  <FormDescription>
                    Help others understand what this collection is for.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Icon and Color */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="icon"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Icon (Optional)</FormLabel>
                    <FormControl>
                      <IconPicker
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Choose icon"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="color"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Color (Optional)</FormLabel>
                    <FormControl>
                      <ColorPicker
                        value={field.value}
                        onChange={field.onChange}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Visibility Toggle */}
            <FormField
              control={form.control}
              name="isVisible"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                  <div className="space-y-0.5">
                    <FormLabel>Collection Visibility</FormLabel>
                    <FormDescription>
                      Show this collection in your dashboard
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={isUpdating}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            {/* Tag Selection */}
            <div className="space-y-4">
              <div>
                <FormLabel>Tags</FormLabel>
                <FormDescription>
                  Select tags from your workspaces to include in this collection.
                </FormDescription>
              </div>

              {/* Selected Tags */}
              {selectedTags.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Selected Tags:</p>
                  <div className="flex flex-wrap gap-2">
                    {selectedTags.map((tag) => (
                      <Badge
                        key={tag.id}
                        variant="outline"
                        className="flex items-center gap-2"
                        style={{ borderColor: tag.tag.color }}
                      >
                        <div
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: tag.tag.color }}
                        />
                        <span>{tag.tag.name}</span>
                        <span className="text-xs text-muted-foreground">
                          ({tag.workspace.name})
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-4 w-4 p-0 hover:bg-destructive hover:text-destructive-foreground"
                          onClick={() => handleRemoveTag(tag.id)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Add Tags Button - Placeholder for now */}
              <Popover open={tagSearchOpen} onOpenChange={setTagSearchOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isUpdating}
                  >
                    <Search className="h-4 w-4 mr-2" />
                    Add Tags
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[300px] p-0" align="start">
                  <Command>
                    <CommandInput
                      placeholder="Search tags..."
                      value={tagSearch}
                      onValueChange={setTagSearch}
                    />
                    <CommandEmpty>No tags found.</CommandEmpty>
                    {filteredTags.length > 0 && (
                      <CommandGroup>
                        {filteredTags.map((tag) => (
                          <CommandItem
                            key={tag.id}
                            onSelect={() => handleAddTag(tag)}
                            disabled={selectedTags.some(selected => selected.id === tag.id)}
                          >
                            <div className="flex items-center gap-2 w-full">
                              <div
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: tag.tag.color }}
                              />
                              <span className="flex-1">{tag.tag.name}</span>
                              <span className="text-xs text-muted-foreground">
                                {tag.workspace.name}
                              </span>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    )}
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={isUpdating}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isUpdating}>
                {isUpdating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Update Collection
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
