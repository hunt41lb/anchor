// @/app/(main)/_components/dialogs/tags/delete-tag-dialog.tsx

"use client"

import React, { useState } from 'react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { useTag } from '@/hooks/core/tags'
import { useTagAutoTagRules } from '@/hooks/core/tags/use-tag-auto-tag-rules'
import { useTags } from '@/hooks/core/tags'
import { logger } from '@/utils/logging/logger'
import { AlertTriangle, Trash2, Settings, ArrowRight } from 'lucide-react'

// =====================================
// Types
// =====================================

interface DeleteTagDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceSlug: string
  tagSlug: string
  tagName: string
  hasChildren?: boolean
  childrenCount?: number
  onSuccess?: () => void
}

type ChildHandlingOption = 'move' | 'delete' | 'orphan'
type AutoTagRuleHandlingOption = 'delete' | 'reassign'

interface ChildHandlingOptionDetails {
  value: ChildHandlingOption
  label: string
  description: string
  icon?: React.ReactNode
  variant?: 'default' | 'destructive'
}

interface AutoTagRuleHandlingOptionDetails {
  value: AutoTagRuleHandlingOption
  label: string
  description: string
  icon?: React.ReactNode
  variant?: 'default' | 'destructive'
}

// =====================================
// Constants
// =====================================

const CHILD_HANDLING_OPTIONS: ChildHandlingOptionDetails[] = [
  {
    value: 'move',
    label: 'Move to Parent',
    description: 'Move child tags up one level to the deleted tag\'s parent',
    variant: 'default',
  },
  {
    value: 'orphan',
    label: 'Make Top-Level',
    description: 'Convert child tags to top-level tags with no parent',
    variant: 'default',
  },
  {
    value: 'delete',
    label: 'Delete All',
    description: 'Delete this tag and all of its child tags',
    icon: <AlertTriangle className="size-3" />,
    variant: 'destructive',
  },
]

const AUTO_TAG_RULE_HANDLING_OPTIONS: AutoTagRuleHandlingOptionDetails[] = [
  {
    value: 'delete',
    label: 'Delete Rules',
    description: 'Delete all AutoTag rules associated with this tag',
    icon: <AlertTriangle className="size-3" />,
    variant: 'destructive',
  },
  {
    value: 'reassign',
    label: 'Reassign Rules',
    description: 'Assign the AutoTag rules to a different tag',
    icon: <ArrowRight className="size-3" />,
    variant: 'default',
  },
]

// =====================================
// Component
// =====================================

export function DeleteTagDialog({
  open,
  onOpenChange,
  workspaceSlug,
  tagSlug,
  tagName,
  hasChildren = false,
  childrenCount = 0,
  onSuccess
}: DeleteTagDialogProps) {
  const [childHandling, setChildHandling] = useState<ChildHandlingOption>('move')
  const [autoTagRuleHandling, setAutoTagRuleHandling] = useState<AutoTagRuleHandlingOption>('delete')
  const [reassignToTagId, setReassignToTagId] = useState<string>('')
  
  const { deleteTag, isDeleting } = useTag(workspaceSlug, tagSlug)
  const { data: autoTagRulesData, isLoading: isLoadingAutoTagRules } = useTagAutoTagRules(
    workspaceSlug, 
    tagSlug, 
    open // Only fetch when dialog is open
  )
  const availableTagsQuery = useTags(workspaceSlug, {
    limit: 100
  })

  const handleDelete = async () => {
    if (!workspaceSlug || !tagSlug) {
      logger.error('Missing required data for tag deletion', {
        workspaceSlug,
        tagSlug
      })
      return
    }

    // Validate reassignment if needed
    if (autoTagRuleHandling === 'reassign' && !reassignToTagId) {
      logger.error('Missing reassign tag for AutoTagRule reassignment')
      return
    }

    try {
      logger.info('Deleting tag', {
        workspaceSlug,
        tagSlug,
        tagName,
        childHandling,
        hasChildren,
        childrenCount,
        autoTagRuleHandling,
        reassignToTagId,
        hasAutoTagRules: autoTagRulesData?.hasAutoTagRules
      })

      await deleteTag({
        workspaceSlug,
        tagSlug,
        handleChildren: hasChildren ? childHandling : undefined,
        handleAutoTagRules: autoTagRulesData?.hasAutoTagRules ? autoTagRuleHandling : undefined,
        reassignToTagId: autoTagRuleHandling === 'reassign' ? reassignToTagId : undefined
      })

      logger.success('Tag deleted successfully', {
        tagSlug,
        tagName,
        childHandling: hasChildren ? childHandling : 'no children'
      })

      // Close dialog
      onOpenChange(false)

      // Call success callback
      if (onSuccess) {
        onSuccess()
      }
    } catch (error) {
      logger.error('Failed to delete tag', {
        tagSlug,
        tagName,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
      // Error handling is already done in the hook with toast
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Trash2 className="size-4 text-destructive" />
            Delete Tag
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              <p>
                Are you sure you want to delete <span className="font-medium text-foreground">{tagName}</span>?
                This action cannot be undone.
              </p>

              {hasChildren && childrenCount > 0 && (
                <div className="space-y-3 rounded-lg border p-3">
                  <div className="text-sm">
                    <p className="font-medium text-foreground mb-1">
                      This tag has {childrenCount} child {childrenCount === 1 ? 'tag' : 'tags'}
                    </p>
                    <p className="text-muted-foreground">
                      Choose what should happen to the child tags:
                    </p>
                  </div>

                  <Select value={childHandling} onValueChange={(value) => setChildHandling(value as ChildHandlingOption)}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CHILD_HANDLING_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          <div className="flex items-center gap-2">
                            {option.icon}
                            <div>
                              <div className="font-medium">{option.label}</div>
                              <div className="text-xs text-muted-foreground">
                                {option.description}
                              </div>
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {childHandling === 'delete' && (
                    <div className="flex items-start gap-2 rounded-md bg-destructive/10 p-2 text-xs">
                      <AlertTriangle className="size-3 text-destructive mt-0.5" />
                      <div className="text-destructive">
                        <p className="font-medium">Warning</p>
                        <p>
                          This will permanently delete {childrenCount + 1} {childrenCount === 0 ? 'tag' : 'tags'} total.
                          All tag associations will be removed.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* AutoTagRules handling section */}
              {!isLoadingAutoTagRules && autoTagRulesData?.hasAutoTagRules && (
                <div className="space-y-3 rounded-lg border p-3">
                  <div className="text-sm">
                    <p className="font-medium text-foreground mb-1 flex items-center gap-2">
                      <Settings className="size-3" />
                      This tag has {autoTagRulesData.autoTagRules.length} AutoTag {autoTagRulesData.autoTagRules.length === 1 ? 'rule' : 'rules'}
                    </p>
                    <p className="text-muted-foreground">
                      Choose what should happen to the AutoTag rules:
                    </p>
                  </div>

                  <Select value={autoTagRuleHandling} onValueChange={(value) => setAutoTagRuleHandling(value as AutoTagRuleHandlingOption)}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {AUTO_TAG_RULE_HANDLING_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          <div className="flex items-center gap-2">
                            {option.icon}
                            <div>
                              <div className="font-medium">{option.label}</div>
                              <div className="text-xs text-muted-foreground">
                                {option.description}
                              </div>
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* Tag reassignment selector */}
                  {autoTagRuleHandling === 'reassign' && (
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Reassign to tag:</label>
                      <Select value={reassignToTagId} onValueChange={setReassignToTagId}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a tag..." />
                        </SelectTrigger>
                        <SelectContent>
                          {availableTagsQuery.tags?.filter(tag => tag.slug !== tagSlug).map(tag => (
                            <SelectItem key={tag.id} value={tag.id}>
                              <div>
                                <div className="font-medium">{tag.name}</div>
                                <div className="text-xs text-muted-foreground">
                                  {tag.slug}
                                </div>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {autoTagRuleHandling === 'delete' && (
                    <div className="flex items-start gap-2 rounded-md bg-destructive/10 p-2 text-xs">
                      <AlertTriangle className="size-3 text-destructive mt-0.5" />
                      <div className="text-destructive">
                        <p className="font-medium">Warning</p>
                        <p>
                          This will permanently delete {autoTagRulesData.autoTagRules.length} AutoTag {autoTagRulesData.autoTagRules.length === 1 ? 'rule' : 'rules'}.
                          Future bookmarks will not be automatically tagged using these rules.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {!hasChildren && !autoTagRulesData?.hasAutoTagRules && (
                <div className="flex items-start gap-2 rounded-lg bg-muted p-3 text-sm">
                  <p className="text-muted-foreground">
                    All items tagged with {tagName} will lose this tag association.
                  </p>
                </div>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>
            Cancel
          </AlertDialogCancel>
          <Button
            variant={
              (childHandling === 'delete' && hasChildren) || 
              (autoTagRuleHandling === 'delete' && autoTagRulesData?.hasAutoTagRules)
                ? 'destructive' 
                : 'default'
            }
            disabled={
              isDeleting || 
              (autoTagRuleHandling === 'reassign' && autoTagRulesData?.hasAutoTagRules && !reassignToTagId)
            }
            onClick={handleDelete}
          >
            {isDeleting ? (
              <>Deleting...</>
            ) : (
              <>
                <Trash2 className="size-4 mr-1" />
                {childHandling === 'delete' && hasChildren
                  ? `Delete ${childrenCount + 1} ${childrenCount === 0 ? 'Tag' : 'Tags'}`
                  : 'Delete Tag'
                }
              </>
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
