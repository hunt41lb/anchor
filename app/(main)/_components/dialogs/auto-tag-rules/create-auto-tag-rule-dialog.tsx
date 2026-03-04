// @/app/(main)/_components/dialogs/auto-tag-rules/create-auto-tag-rule-dialog.tsx

"use client"

import React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Plus, Trash2, Info, Globe, Building2, Link, FileText } from 'lucide-react'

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
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

import { type CreateAutoTagRule } from '@/schemas/auto-tag-rules'
import * as z from 'zod'
import { useCreateAutoTagRule } from '@/hooks/core/auto-tags/rules'
import { useTags } from '@/hooks/core/tags'

// =====================================
// Types
// =====================================

interface CreateAutoTagRuleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceSlug: string
  onSuccess?: () => void
}

// Create a custom schema for the create form to avoid resolver type conflicts
const CreateAutoTagRuleFormSchema = z.object({
  name: z.string().min(1, 'Rule name is required').max(100, 'Rule name must not exceed 100 characters'),
  description: z.string().max(500, 'Description must not exceed 500 characters').optional(),
  type: z.enum(['DOMAIN', 'SUBDOMAIN', 'FULL_DOMAIN', 'URL_PATTERN', 'KEYWORD']),
  pattern: z.string().min(1, 'Pattern is required').max(255, 'Pattern must not exceed 255 characters'),
  matchType: z.enum(['EXACT', 'CONTAINS', 'STARTS_WITH', 'ENDS_WITH', 'REGEX']),
  patterns: z.object({
    patterns: z.array(z.string().min(1)).min(1, 'At least one pattern is required'),
    caseSensitive: z.boolean(),
    exactMatch: z.boolean(),
  }).optional(),
  isActive: z.boolean(),
  priority: z.number().int().min(0).max(999),
  autoCreateTag: z.boolean(),
  primaryTagId: z.string().optional(),
  additionalTagIds: z.array(z.string()).optional(),
})

type CreateAutoTagRuleFormData = z.infer<typeof CreateAutoTagRuleFormSchema>

// =====================================
// Component
// =====================================

export function CreateAutoTagRuleDialog({
  open,
  onOpenChange,
  workspaceSlug,
  onSuccess
}: CreateAutoTagRuleDialogProps) {
  const createRuleMutation = useCreateAutoTagRule()
  const { tags } = useTags(workspaceSlug, { limit: 100 })

  // Track pattern inputs
  const [patterns, setPatterns] = React.useState<string[]>([''])

  const form = useForm<CreateAutoTagRuleFormData>({
    resolver: zodResolver(CreateAutoTagRuleFormSchema),
    defaultValues: {
      name: '',
      description: '',
      type: 'DOMAIN',
      pattern: '',
      matchType: 'EXACT',
      patterns: {
        patterns: [''],
        caseSensitive: false,
        exactMatch: false,
      },
      isActive: true,
      priority: 0,
      autoCreateTag: true,
      primaryTagId: "auto-create",
      additionalTagIds: [],
    },
    mode: 'onSubmit'
  })

  const watchedType = form.watch('type')

  // Get type-specific placeholder and help text
  const getTypeInfo = (type: string) => {
    switch (type) {
      case 'DOMAIN':
        return {
          label: 'Domain Pattern',
          placeholder: 'example.com',
          description: 'Match bookmarks from specific domains (e.g., github.com)',
          examples: ['github.com', 'docs.microsoft.com', '*.google.com']
        }
      case 'SUBDOMAIN':
        return {
          label: 'Subdomain Pattern',
          placeholder: 'blog',
          description: 'Match specific subdomains (e.g., blog, docs, api)',
          examples: ['blog', 'docs', 'api', 'support']
        }
      case 'FULL_DOMAIN':
        return {
          label: 'Full Domain',
          placeholder: 'docs.github.com',
          description: 'Match exact full domain including subdomain',
          examples: ['docs.github.com', 'blog.example.com']
        }
      case 'URL_PATTERN':
        return {
          label: 'URL Pattern',
          placeholder: '/blog/*',
          description: 'Match URLs with specific patterns',
          examples: ['/blog/*', '*/documentation/*', '*.pdf']
        }
      case 'KEYWORD':
        return {
          label: 'Keyword',
          placeholder: 'tutorial',
          description: 'Match bookmarks containing specific keywords',
          examples: ['tutorial', 'documentation', 'api reference']
        }
      default:
        return {
          label: 'Pattern',
          placeholder: '',
          description: '',
          examples: []
        }
    }
  }

  const typeInfo = getTypeInfo(watchedType)

  // Add pattern field
  const addPattern = () => {
    if (patterns.length < 10) {
      setPatterns([...patterns, ''])
    }
  }

  // Remove pattern field
  const removePattern = (index: number) => {
    if (patterns.length > 1) {
      const newPatterns = patterns.filter((_, i) => i !== index)
      setPatterns(newPatterns)
      form.setValue('patterns.patterns', newPatterns)
    }
  }

  // Update pattern value
  const updatePattern = (index: number, value: string) => {
    const newPatterns = [...patterns]
    newPatterns[index] = value
    setPatterns(newPatterns)
    form.setValue('patterns.patterns', newPatterns.filter(p => p.length > 0))

    // Also update the primary pattern field
    if (index === 0) {
      form.setValue('pattern', value)
    }
  }

  const handleSubmit = async (data: CreateAutoTagRuleFormData) => {
    try {
      // Ensure we have at least one valid pattern
      const validPatterns = patterns.filter(p => p.trim().length > 0)
      if (validPatterns.length === 0) {
        form.setError('pattern', { message: 'At least one pattern is required' })
        return
      }

      // Transform form data to match the API expected format
      const submissionData: CreateAutoTagRule = {
        name: data.name,
        description: data.description,
        type: data.type,
        pattern: validPatterns[0],
        matchType: data.matchType,
        patterns: {
          patterns: validPatterns,
          caseSensitive: data.patterns?.caseSensitive ?? false,
          exactMatch: data.patterns?.exactMatch ?? false,
        },
        isActive: data.isActive,
        priority: data.priority,
        autoCreateTag: data.autoCreateTag,
        primaryTagId: data.primaryTagId === "auto-create" ? undefined : data.primaryTagId,
        additionalTagIds: data.additionalTagIds,
      }

      await createRuleMutation.mutateAsync({
        workspaceSlug,
        rule: submissionData
      })

      form.reset()
      setPatterns([''])
      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error('Failed to create auto-tag rule:', error)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto" from="top">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            Create Auto-Tag Rule
          </DialogTitle>
          <DialogDescription>
            Create a rule to automatically tag bookmarks based on their URL patterns.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            {/* Basic Information */}
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Rule Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., GitHub Repositories"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      A descriptive name for this auto-tag rule
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description (Optional)</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe what this rule does..."
                        className="resize-none h-20"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <Separator />

            {/* Rule Configuration */}
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Rule Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a rule type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="DOMAIN">
                          <div className="flex items-center gap-2">
                            <Globe className="h-4 w-4" />
                            Domain
                          </div>
                        </SelectItem>
                        <SelectItem value="SUBDOMAIN">
                          <div className="flex items-center gap-2">
                            <Building2 className="h-4 w-4" />
                            Subdomain
                          </div>
                        </SelectItem>
                        <SelectItem value="FULL_DOMAIN">
                          <div className="flex items-center gap-2">
                            <Globe className="h-4 w-4" />
                            Full Domain
                          </div>
                        </SelectItem>
                        <SelectItem value="URL_PATTERN">
                          <div className="flex items-center gap-2">
                            <Link className="h-4 w-4" />
                            URL Pattern
                          </div>
                        </SelectItem>
                        <SelectItem value="KEYWORD">
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4" />
                            Keyword
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      {typeInfo.description}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Pattern Fields */}
              <div className="space-y-3">
                <FormLabel>{typeInfo.label}s</FormLabel>
                {patterns.map((pattern, index) => (
                  <div key={index} className="flex gap-2">
                    <Input
                      placeholder={typeInfo.placeholder}
                      value={pattern}
                      onChange={(e) => updatePattern(index, e.target.value)}
                      className="flex-1"
                    />
                    {patterns.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removePattern(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
                {patterns.length < 10 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addPattern}
                    className="gap-2"
                  >
                    <Plus className="h-4 w-4" />
                    Add Pattern
                  </Button>
                )}
                {typeInfo.examples.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    <span className="text-sm text-muted-foreground">Examples:</span>
                    {typeInfo.examples.map((example, i) => (
                      <Badge key={i} variant="secondary" className="text-xs">
                        {example}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <FormField
                control={form.control}
                name="matchType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Match Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select match type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="EXACT">Exact Match</SelectItem>
                        <SelectItem value="CONTAINS">Contains</SelectItem>
                        <SelectItem value="STARTS_WITH">Starts With</SelectItem>
                        <SelectItem value="ENDS_WITH">Ends With</SelectItem>
                        <SelectItem value="REGEX">Regular Expression</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <Separator />

            {/* Tag Selection */}
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="primaryTagId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Tag to Apply
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Info className="h-3 w-3 ml-2 inline-block" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Select an existing tag or leave empty to auto-create based on pattern</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a tag or auto-create" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="auto-create">Auto-create from pattern</SelectItem>
                        {tags?.map((tag) => (
                          <SelectItem key={tag.id} value={tag.id}>
                            <div className="flex items-center gap-2">
                              <div
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: tag.color }}
                              />
                              {tag.name}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      The tag that will be applied when this rule matches
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="autoCreateTag"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Auto-create Tag</FormLabel>
                      <FormDescription>
                        Automatically create the tag if it doesn&apos;t exist
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <Separator />

            {/* Advanced Settings */}
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priority</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                      />
                    </FormControl>
                    <FormDescription>
                      Higher priority rules are applied first (0-100)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Active</FormLabel>
                      <FormDescription>
                        Enable this rule immediately after creation
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={createRuleMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createRuleMutation.isPending}
              >
                {createRuleMutation.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create Rule
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
