// @/app/(main)/_components/dialogs/bookmarks/bookmark-form.tsx

"use client"

import React, { useEffect, useState, useMemo, useCallback } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, Tag, ChevronDown, ChevronRight, Globe, Server, X } from 'lucide-react'
import Image from 'next/image'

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
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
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
import { ScrollArea } from "@/components/ui/scroll-area"
import { Button } from '@/components/ui/button'

import { CreateBookmarkSchema, UpdateBookmarkSchema, generateTitleFromDomain } from '@/schemas/bookmark'
import { useTags } from '@/hooks/core/tags'
import { useFetchFavicon } from '@/hooks/core/bookmarks'
import { useAutoTagPreview } from '@/hooks/core/auto-tags'
import { Switch } from '@/components/ui/switch'

// =====================================
// Types
// =====================================

export type BookmarkFormMode = 'create' | 'update'

// Constants to avoid recreating arrays/objects
const EMPTY_TAG_IDS: string[] = []

// Helper function to detect if a string is a URL
function isUrl(str: string): boolean {
  if (!str) return false
  const trimmed = str.trim()
  // Check for common URL patterns
  return /^(https?:\/\/|www\.)/i.test(trimmed) ||
         /\.(com|org|net|io|dev|co|gov|edu|mil|info|biz|app|ai|tech|xyz)(\/.*)?\s*$/i.test(trimmed)
}


export type BookmarkFormData = {
  url: string
  title: string
  description?: string
  favicon?: string
  customIcon?: string
  customFaviconUrl?: string
  metadata?: Record<string, unknown>
  isCustomIcon?: boolean
  isLocal?: boolean
  ipAddress?: string
  privateUrl?: string
  publicUrl?: string
  tagIds?: string[]
  skipAutoTagging?: boolean
}

interface BookmarkFormProps {
  mode: BookmarkFormMode
  workspaceSlug: string
  initialData?: Partial<BookmarkFormData>
  initialTags?: string[]
  onSubmit: (data: BookmarkFormData) => Promise<void>
  isSubmitting?: boolean
  children?: React.ReactNode
}

// =====================================
// Component
// =====================================

export function BookmarkForm({
  mode,
  workspaceSlug,
  initialData,
  initialTags = EMPTY_TAG_IDS,
  onSubmit,
  isSubmitting = false,
  children
}: BookmarkFormProps) {
  const [tagSearchOpen, setTagSearchOpen] = useState(false)
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [urlMetadataLoading, setUrlMetadataLoading] = useState(false)
  const [lastFetchedUrl, setLastFetchedUrl] = useState<string>('')
  const [fetchedCustomFavicon, setFetchedCustomFavicon] = useState<string>('')
  const [customFaviconLoading, setCustomFaviconLoading] = useState(false)
  const [showAdditionalFields, setShowAdditionalFields] = useState(false)
  const [showAutoTagPreview, setShowAutoTagPreview] = useState(false)

  const { tags, isLoading: tagsLoading } = useTags(workspaceSlug, {})

  // Use appropriate schema based on mode - useMemo to prevent re-creation
  const schema = useMemo(() =>
    mode === 'create' ? CreateBookmarkSchema : UpdateBookmarkSchema,
    [mode]
  )

  const defaultValues = useMemo(() => ({
    url: '',
    title: '',
    description: '',
    favicon: '',
    customIcon: '',
    customFaviconUrl: undefined,
    isLocal: false,
    isCustomIcon: false,
    ipAddress: '',
    privateUrl: undefined,
    publicUrl: undefined,
    tagIds: EMPTY_TAG_IDS,
    skipAutoTagging: false,
    ...initialData,
  }), [initialData])

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues,
    mode: 'onSubmit'
  })

  // Favicon fetching hook for the main URL
  const onFaviconSuccess = useCallback((url: string) => {
    form.setValue('favicon', url)
  }, [form])

  const { fetchFavicon, faviconUrl, isLoading: faviconLoading, reset: resetFavicon } = useFetchFavicon({
    workspaceSlug,
    onSuccess: onFaviconSuccess
  })

  // Custom favicon success callback
  const onCustomFaviconSuccess = useCallback((url: string) => {
    setFetchedCustomFavicon(url)
  }, [])

  // Custom favicon fetching hook for URL-based custom icons
  const { fetchFavicon: fetchCustomFavicon } = useFetchFavicon({
    workspaceSlug,
    onSuccess: onCustomFaviconSuccess
  })

  // Watch URL field for auto-fetch functionality (create mode only)
  const watchedUrl = form.watch('url')
  const watchedIsLocal = form.watch('isLocal')
  const watchedCustomIcon = form.watch('customIcon')
  const watchedCustomFaviconUrl = form.watch('customFaviconUrl')
  const watchedSkipAutoTagging = form.watch('skipAutoTagging')

  // Determine if the custom icon field contains a URL
  const customIconIsUrl = isUrl(watchedCustomIcon || '')

  // Fetch custom favicon when URL is detected in custom icon field
  useEffect(() => {
    if (customIconIsUrl && watchedCustomIcon && mode === 'create') {
      setCustomFaviconLoading(true)
      fetchCustomFavicon(watchedCustomIcon)
        .catch(() => {
          // Handle error silently, favicon will be empty
          setFetchedCustomFavicon('')
        })
        .finally(() => {
          setCustomFaviconLoading(false)
        })
    } else if (!customIconIsUrl) {
      setFetchedCustomFavicon('')
    }
  }, [customIconIsUrl, watchedCustomIcon, mode, fetchCustomFavicon])

  // Auto-tag preview hook (only for create mode and valid URLs)
  const { data: autoTagPreviewData, isLoading: autoTagPreviewLoading } = useAutoTagPreview(
    workspaceSlug,
    watchedUrl || '',
    {
      enabled: mode === 'create' && !!workspaceSlug && !!watchedUrl && !watchedSkipAutoTagging && showAutoTagPreview,
      staleTime: 10 * 1000, // 10 seconds
    }
  )

  const autoTagPreview = autoTagPreviewData?.preview

  // Reset form when initialData changes
  useEffect(() => {
    if (initialData) {
      form.reset({
        url: '',
        title: '',
        description: '',
        favicon: '',
        customIcon: '',
        customFaviconUrl: undefined,
        isLocal: false,
        isCustomIcon: false,
        ipAddress: '',
        privateUrl: undefined,
        publicUrl: undefined,
        tagIds: EMPTY_TAG_IDS,
        ...initialData,
      })

      // Check if any additional fields have data to auto-expand the section
      const hasAdditionalData = initialData.customIcon ||
                               initialData.customFaviconUrl ||
                               initialData.isCustomIcon ||
                               initialData.isLocal ||
                               initialData.ipAddress ||
                               initialData.privateUrl ||
                               initialData.publicUrl

      if (hasAdditionalData) {
        setShowAdditionalFields(true)
      }
    }
  }, [initialData, form])

  // Set initial tags
  useEffect(() => {
    setSelectedTags(initialTags)
  }, [initialTags])

  // Auto-fetch page metadata and favicon when URL is entered (create mode only)
  useEffect(() => {
    if (mode !== 'create') return

    const fetchPageMetadata = async (url: string) => {
      // Basic URL validation
      let normalizedUrl: string
      try {
        normalizedUrl = url.startsWith('http') ? url : `https://${url}`
        new URL(normalizedUrl)
      } catch {
        return
      }

      // Extract domain for comparison
      const urlObj = new URL(normalizedUrl)
      const domain = urlObj.hostname

      // Only fetch favicon if we haven't fetched for this domain yet
      if (domain && domain !== lastFetchedUrl) {
        fetchFavicon(normalizedUrl)
        setLastFetchedUrl(domain)
      }

      // Don't fetch title if already filled manually
      if (form.getValues('title')) {
        return
      }

      setUrlMetadataLoading(true)
      try {
        // In a real implementation, you'd fetch the page metadata here
        // For now, we'll use the URL's hostname as a placeholder
        const cleanDomain = domain.replace('www.', '')

        // Set a default title based on the domain using our nice formatter
        const generatedTitle = generateTitleFromDomain(cleanDomain)
        form.setValue('title', generatedTitle)

      } catch (error) {
        console.error('Failed to fetch page metadata:', error)
      } finally {
        setUrlMetadataLoading(false)
      }
    }

    const timeoutId = setTimeout(() => {
      if (watchedUrl && watchedUrl.length > 10) {
        fetchPageMetadata(watchedUrl)
      }
    }, 500) // Debounce for 500ms

    return () => clearTimeout(timeoutId)
  }, [watchedUrl, fetchFavicon, lastFetchedUrl, mode, form])

  // Watch for custom favicon URL changes
  useEffect(() => {
    const fetchCustomFavicon = async (url: string) => {
      // Basic URL validation
      let normalizedUrl: string
      try {
        normalizedUrl = url.startsWith('http') ? url : `https://${url}`
        new URL(normalizedUrl)
      } catch {
        setFetchedCustomFavicon('')
        return
      }

      setCustomFaviconLoading(true)
      try {
        // Fetch favicon from the custom URL
        const response = await fetch(
          `/api/core/workspaces/${workspaceSlug}/bookmarks/favicon?url=${encodeURIComponent(normalizedUrl)}`
        )

        if (response.ok) {
          const data = await response.json()
          if (data.success && data.faviconUrl) {
            setFetchedCustomFavicon(data.faviconUrl)
            // Don't overwrite the user's input in the form field
          } else {
            setFetchedCustomFavicon('')
          }
        } else {
          setFetchedCustomFavicon('')
        }
      } catch (error) {
        console.error('Failed to fetch custom favicon:', error)
        setFetchedCustomFavicon('')
      } finally {
        setCustomFaviconLoading(false)
      }
    }

    const timeoutId = setTimeout(() => {
      if (watchedCustomFaviconUrl && watchedCustomFaviconUrl.length > 10) {
        fetchCustomFavicon(watchedCustomFaviconUrl)
      } else {
        setFetchedCustomFavicon('')
      }
    }, 500) // Debounce for 500ms

    return () => clearTimeout(timeoutId)
  }, [watchedCustomFaviconUrl, workspaceSlug])

  // Show auto-tag preview when URL changes (create mode only)
  useEffect(() => {
    if (mode === 'create' && watchedUrl && watchedUrl.trim().length > 0 && !watchedSkipAutoTagging) {
      const timeoutId = setTimeout(() => {
        setShowAutoTagPreview(true)
      }, 500) // Small delay to avoid too many requests

      return () => clearTimeout(timeoutId)
    } else {
      setShowAutoTagPreview(false)
    }
  }, [watchedUrl, watchedSkipAutoTagging, mode])

  // Handle tag selection
  const handleTagToggle = useCallback((tagId: string) => {
    setSelectedTags(prev => {
      const newSelectedTags = prev.includes(tagId)
        ? prev.filter(id => id !== tagId)
        : [...prev, tagId]

      return newSelectedTags
    })
    setTagSearchOpen(false)
  }, [])

  // Sync selectedTags with form
  useEffect(() => {
    form.setValue('tagIds', selectedTags)
  }, [selectedTags, form])

  // Handle tag removal (for badge buttons)
  const handleTagRemoveClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    const tagId = e.currentTarget.dataset.tagId!
    setSelectedTags(prev => prev.filter(id => id !== tagId))
  }, [])

  // Handle form submission
  const handleSubmit = useCallback(
    async (data: Record<string, unknown>) => {
      // Ensure form tagIds is synced with selectedTags before submission
      const currentTagIds = selectedTags.length > 0 ? selectedTags : undefined

      // Force update the form with current tags to ensure sync
      form.setValue('tagIds', currentTagIds || [])

      // Prepare final data with selected tags
      // Automatically handle custom icon vs custom favicon URL based on input content
      const customIconValue = (data.customIcon as string)?.trim() || ''
      const isCustomIconUrl = isUrl(customIconValue)

      const finalData: BookmarkFormData = {
        ...(data as BookmarkFormData),
        tagIds: currentTagIds,
        // If custom icon contains a URL, store it as customFaviconUrl, otherwise as customIcon
        customIcon: isCustomIconUrl ? undefined : customIconValue || undefined,
        customFaviconUrl: isCustomIconUrl ? customIconValue : undefined,
        // Set isCustomIcon to true if either field has a value
        isCustomIcon: !!(customIconValue && customIconValue.length > 0),
      }

      await onSubmit(finalData)
    },
    [selectedTags, onSubmit, form]
  )

  const availableTags = useMemo(() =>
    tags?.filter(tag => !selectedTags.includes(tag.id)) || [],
    [tags, selectedTags]
  )
  const selectedTagObjects = useMemo(() =>
    tags?.filter(tag => selectedTags.includes(tag.id)) || [],
    [tags, selectedTags]
  )

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
        {/* URL Field */}
        <FormField
          control={form.control}
          name="url"
          render={({ field }) => (
            <FormItem>
              <FormLabel>URL</FormLabel>
              <FormControl>
                <div className="relative">
                  {faviconUrl ? (
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4">
                      <Image
                        src={faviconUrl}
                        alt="Site favicon"
                        width={16}
                        height={16}
                        className="h-4 w-4"
                        onError={() => {
                          // If image fails to load, hide it and show the Link icon
                          resetFavicon()
                        }}
                      />
                    </div>
                  ) : (
                    <Link className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  )}
                  <Input
                    placeholder="https://example.com"
                    className="pl-9"
                    {...field}
                    disabled={isSubmitting}
                  />
                  {(urlMetadataLoading || faviconLoading) && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin rounded-full border-2 border-muted border-t-foreground" />
                  )}
                </div>
              </FormControl>
              <FormDescription>
                Enter the full URL of the page you want to bookmark.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Title Field */}
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input
                  placeholder="Enter a descriptive title"
                  {...field}
                  disabled={isSubmitting}
                />
              </FormControl>
              <FormDescription>
                A meaningful title to help you identify this bookmark.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Description Field */}
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description (Optional)</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Add notes or context about this bookmark..."
                  className="min-h-[80px] resize-none"
                  {...field}
                  value={field.value ?? ""}
                  disabled={isSubmitting}
                />
              </FormControl>
              <FormDescription>
                Additional notes to remember why you saved this link.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Additional Fields - Collapsible Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowAdditionalFields(!showAdditionalFields)}
              className="flex items-center gap-2 text-sm font-medium hover:text-primary transition-colors"
            >
              {showAdditionalFields ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
              Additional Fields
            </button>
          </div>

          {showAdditionalFields && (
            <div className="space-y-4 pl-6 border-l-2 border-muted">
              {/* Local Bookmark Toggle */}
              <FormField
                control={form.control}
                name="isLocal"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                    <div className="space-y-0.5">
                      <FormLabel>Local Bookmark</FormLabel>
                      <FormDescription>
                        Enable this for local network devices or OOBM equipment
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        disabled={isSubmitting}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              {/* Conditional Local Device Fields */}
              {watchedIsLocal && (
                <>
                  {/* IP Address Field */}
                  <FormField
                    control={form.control}
                    name="ipAddress"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>IP Address (Optional)</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Server className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                              placeholder="192.168.1.100"
                              className="pl-10"
                              {...field}
                              value={field.value ?? ""}
                              disabled={isSubmitting}
                            />
                          </div>
                        </FormControl>
                        <FormDescription>
                          The local IP address of the device
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Private URL Field */}
                  <FormField
                    control={form.control}
                    name="privateUrl"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Private URL (Optional)</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Server className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                              placeholder="https://192.168.1.100:8080"
                              className="pl-10"
                              {...field}
                              value={field.value ?? ""}
                              disabled={isSubmitting}
                            />
                          </div>
                        </FormControl>
                        <FormDescription>
                          URL accessible within your local network
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Public URL Field */}
                  <FormField
                    control={form.control}
                    name="publicUrl"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Public URL (Optional)</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                              placeholder="https://vpn.example.com:8080"
                              className="pl-10"
                              {...field}
                              value={field.value ?? ""}
                              disabled={isSubmitting}
                            />
                          </div>
                        </FormControl>
                        <FormDescription>
                          URL accessible from outside your network (e.g., via VPN)
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                </>
              )}

              {/* Custom Icon Field (handles both emoji and URL) */}
              <FormField
                control={form.control}
                name="customIcon"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Custom Icon (Optional)</FormLabel>
                    <FormControl>
                      <div className="relative">
                        {/* Show preview for URL-based icons */}
                        {customIconIsUrl && fetchedCustomFavicon && (
                          <div className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4">
                            <Image
                              src={fetchedCustomFavicon}
                              alt="Custom favicon"
                              width={16}
                              height={16}
                              className="h-4 w-4"
                              onError={() => {
                                setFetchedCustomFavicon('')
                              }}
                            />
                          </div>
                        )}
                        <Input
                          placeholder="🙃, or https://example.com"
                          className={customIconIsUrl && fetchedCustomFavicon ? "pl-9" : ""}
                          {...field}
                          value={field.value ?? ""}
                          disabled={isSubmitting}
                        />
                        {/* Show loading spinner for URLs */}
                        {customIconIsUrl && customFaviconLoading && (
                          <div className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin rounded-full border-2 border-muted border-t-foreground" />
                        )}
                      </div>
                    </FormControl>
                    <FormDescription>
                      {customIconIsUrl
                        ? "Website URL detected - will fetch favicon from this site"
                        : "Enter an emoji (🙃) or short text, or paste a website URL to use its favicon"
                      }
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

            </div>
          )}
        </div>

        {/* Tags Selection */}
        <FormField
          control={form.control}
          name="tagIds"
          render={() => (
            <FormItem>
              <FormLabel>Tags (Optional)</FormLabel>
              <FormControl>
                <div className="space-y-2">
                  <Popover open={tagSearchOpen} onOpenChange={setTagSearchOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={tagSearchOpen}
                        className="w-full justify-start"
                        disabled={isSubmitting || tagsLoading}
                      >
                        <Tag className="mr-2 h-4 w-4 text-muted-foreground" />
                        {selectedTags.length > 0
                          ? `${selectedTags.length} tag(s) selected`
                          : "Select tags..."}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Search tags..." />
                        <CommandEmpty>No tags found.</CommandEmpty>
                        <CommandGroup>
                          <ScrollArea className="h-[200px]">
                            {availableTags?.map((tag) => (
                              <CommandItem
                                key={tag.id}
                                value={tag.id}
                                onSelect={handleTagToggle}
                              >
                                <div className="flex items-center gap-2 flex-1">
                                  <div
                                    className="w-3 h-3 rounded-full border"
                                    style={{ backgroundColor: tag.color }}
                                  />
                                  <span>{tag.name}</span>
                                </div>
                              </CommandItem>
                            ))}
                          </ScrollArea>
                        </CommandGroup>
                      </Command>
                    </PopoverContent>
                  </Popover>

                  {/* Selected Tags Display */}
                  {selectedTagObjects.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {selectedTagObjects.map((tag) => (
                        <Badge
                          key={tag.id}
                          variant="secondary"
                          className="text-xs flex items-center gap-1 pr-1"
                        >
                          <div
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: tag.color }}
                          />
                          {tag.name}
                          <button
                            type="button"
                            data-tag-id={tag.id}
                            onClick={handleTagRemoveClick}
                            className="ml-1 hover:text-destructive rounded-full p-0.5"
                            disabled={isSubmitting}
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </FormControl>
              <FormDescription>
                Organize your bookmark with tags for easier searching.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Auto-Tag Settings - Only shown in create mode */}
        {mode === 'create' && (
          <div className="space-y-4">
            {/* Skip Auto-Tagging Toggle */}
            <FormField
              control={form.control}
              name="skipAutoTagging"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Skip Auto-Tagging</FormLabel>
                    <FormDescription>
                      Disable automatic tag generation for this bookmark
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={isSubmitting}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            {/* Auto-Tag Preview */}
            {!watchedSkipAutoTagging && showAutoTagPreview && (
              <div className="rounded-lg border p-3 bg-muted/30">
                <div className="flex items-center gap-2 mb-2">
                  <Tag className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium">Auto-Tag Preview</span>
                  {autoTagPreviewLoading && (
                    <div className="h-3 w-3 animate-spin rounded-full border border-muted border-t-foreground" />
                  )}
                </div>

                {autoTagPreviewLoading ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <div className="h-2 w-2 rounded-full bg-muted-foreground animate-pulse" />
                    Analyzing URL for automatic tags...
                  </div>
                ) : autoTagPreview && autoTagPreview.tags.length > 0 ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1">
                      {autoTagPreview.tags.map((tag, index) => (
                        <Badge
                          key={index}
                          variant="outline"
                          className="text-xs flex items-center gap-1"
                        >
                          <div
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: tag.color }}
                          />
                          {tag.name}
                          {tag.isNew && (
                            <span className="text-[10px] bg-primary/20 text-primary px-1 rounded">NEW</span>
                          )}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {autoTagPreview.tags.some((tag) => tag.isNew)
                        ? 'Some tags will be created automatically. '
                        : 'These tags will be added automatically. '}
                      Based on URL analysis.
                    </p>
                  </div>
                ) : autoTagPreview ? (
                  <p className="text-sm text-muted-foreground">
                    No automatic tags will be generated for this URL.
                  </p>
                ) : null}
              </div>
            )}
          </div>
        )}

        {children}
      </form>
    </Form>
  )
}
