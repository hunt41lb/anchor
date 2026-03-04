// @/app/(main)/_components/dialogs/auto-tag-rules/edit-auto-tag-rule-dialog.tsx

"use client"

import React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Edit3, Trash2, Info, Globe, Building2, Hash, Link, Plus } from 'lucide-react'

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

//import { UpdateAutoTagRuleSchema, type UpdateAutoTagRule } from '@/schemas/auto-tag-rules'
import * as z from 'zod'
import { useUpdateAutoTagRule, type AutoTagRule } from '@/hooks/core/auto-tags/rules'
import { useTags } from '@/hooks/core/tags'

// =====================================
// Types
// =====================================

interface EditAutoTagRuleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceSlug: string
  rule: AutoTagRule
  onSuccess?: () => void
}

// Create a custom schema for the edit form to avoid resolver type conflicts
const EditAutoTagRuleFormSchema = z.object({
  name: z.string().min(1, 'Rule name is required').max(100, 'Rule name must not exceed 100 characters'),
  description: z.string().max(500, 'Description must not exceed 500 characters').optional(),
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

type EditAutoTagRuleFormData = z.infer<typeof EditAutoTagRuleFormSchema>

// Type icons for visual consistency
const typeIcons = {
  DOMAIN: Globe,
  SUBDOMAIN: Building2,
  FULL_DOMAIN: Globe,
  URL_PATTERN: Link,
  KEYWORD: Hash,
} as const

// =====================================
// Component
// =====================================

export function EditAutoTagRuleDialog({
  open,
  onOpenChange,
  workspaceSlug,
  rule,
  onSuccess
}: EditAutoTagRuleDialogProps) {
  const updateRuleMutation = useUpdateAutoTagRule()
  const { tags } = useTags(workspaceSlug, { limit: 100 })

  // Initialize patterns from existing rule
  const [patterns, setPatterns] = React.useState<string[]>(
    rule.patterns?.patterns || [rule.pattern]
  )

  const form = useForm<EditAutoTagRuleFormData>({
    resolver: zodResolver(EditAutoTagRuleFormSchema),
    defaultValues: {
      name: rule.name,
      description: rule.description || '',
      pattern: rule.pattern,
      matchType: rule.matchType,
      patterns: {
        patterns: rule.patterns?.patterns || [rule.pattern],
        caseSensitive: rule.patterns?.caseSensitive ?? false,
        exactMatch: rule.patterns?.exactMatch ?? false,
      },
      isActive: rule.isActive,
      priority: rule.priority,
      autoCreateTag: rule.autoCreateTag,
      primaryTagId: rule.tag?.id || "auto-create",
      additionalTagIds: rule.additionalTags?.map(t => t.id) || [],
    },
    mode: 'onSubmit'
  })

  const watchedType = rule.type // Type cannot be changed in edit mode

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
  const TypeIcon = typeIcons[watchedType as keyof typeof typeIcons] || Globe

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

  const handleSubmit = async (data: EditAutoTagRuleFormData) => {
    try {
      // Ensure we have at least one valid pattern
      const validPatterns = patterns.filter(p => p.trim().length > 0)
      if (validPatterns.length === 0) {
        form.setError('pattern', { message: 'At least one pattern is required' })
        return
      }

      // Use the first pattern as the main pattern
      const submissionData = {
        ...data,
        pattern: validPatterns[0],
        patterns: {
          patterns: validPatterns,
          caseSensitive: data.patterns?.caseSensitive ?? false,
          exactMatch: data.patterns?.exactMatch ?? false,
        },
        primaryTagId: data.primaryTagId === "auto-create" ? undefined : data.primaryTagId,
      }

      await updateRuleMutation.mutateAsync({
        workspaceSlug,
        ruleId: rule.id,
        updates: submissionData
      })

      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error('Failed to update auto-tag rule:', error)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Edit3 className="h-5 w-5" />
            Edit Auto-Tag Rule
          </DialogTitle>
          <DialogDescription>
            Update the settings for &quot;{rule.name}&quot;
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
                        value={field.value || ''}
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
              {/* Rule Type - Read Only in Edit Mode */}
              <FormItem>
                <FormLabel>Rule Type</FormLabel>
                <div className="flex items-center gap-2 p-2 border rounded-md bg-muted/50">
                  <TypeIcon className="h-4 w-4" />
                  <span className="text-sm font-medium">{watchedType}</span>
                  <Badge variant="secondary" className="ml-auto">
                    Cannot be changed
                  </Badge>
                </div>
                <FormDescription>
                  {typeInfo.description}
                </FormDescription>
              </FormItem>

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
                    <Select
                      onValueChange={field.onChange}
                      value={field.value}
                    >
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
                    <Select
                      onValueChange={field.onChange}
                      value={field.value || 'auto-create'}
                    >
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
                        value={field.value || 0}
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
                        Enable or disable this rule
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

              {/* Rule Statistics */}
              {rule.appliedCount > 0 && (
                <div className="rounded-lg border p-3 bg-muted/50">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium">Rule Statistics</p>
                      <p className="text-xs text-muted-foreground">
                        Applied {rule.appliedCount} time{rule.appliedCount !== 1 ? 's' : ''}
                      </p>
                    </div>
                    {rule.lastAppliedAt && (
                      <Badge variant="outline" className="text-xs">
                        Last: {new Date(rule.lastAppliedAt).toLocaleDateString()}
                      </Badge>
                    )}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={updateRuleMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={updateRuleMutation.isPending}
              >
                {updateRuleMutation.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
