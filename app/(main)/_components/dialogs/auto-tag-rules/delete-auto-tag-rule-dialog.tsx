// @/app/(main)/_components/dialogs/auto-tag-rules/delete-auto-tag-rule-dialog.tsx

"use client"

import React from 'react'
import { Loader2, Trash2, AlertTriangle, Globe, Building2, Hash, Link, FileText } from 'lucide-react'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert'

import { useDeleteAutoTagRule, type AutoTagRule } from '@/hooks/core/auto-tags/rules'

// =====================================
// Types
// =====================================

interface DeleteAutoTagRuleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceSlug: string
  rule: AutoTagRule
  onSuccess?: () => void
}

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

export function DeleteAutoTagRuleDialog({
  open,
  onOpenChange,
  workspaceSlug,
  rule,
  onSuccess
}: DeleteAutoTagRuleDialogProps) {
  const deleteRuleMutation = useDeleteAutoTagRule()

  const TypeIcon = typeIcons[rule.type as keyof typeof typeIcons] || Globe

  const handleDelete = async () => {
    try {
      await deleteRuleMutation.mutateAsync({
        workspaceSlug,
        ruleId: rule.id
      })

      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error('Failed to delete auto-tag rule:', error)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trash2 className="h-5 w-5 text-destructive" />
            Delete Auto-Tag Rule
          </DialogTitle>
          <DialogDescription>
            This action cannot be undone. The rule will be permanently deleted.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Rule Summary Card */}
          <div className="rounded-lg border p-4 space-y-3">
            <div className="flex items-start justify-between">
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <h4 className="font-medium">{rule.name}</h4>
                  <Badge variant={rule.isActive ? "default" : "secondary"}>
                    {rule.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
                {rule.description && (
                  <p className="text-sm text-muted-foreground">
                    {rule.description}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <TypeIcon className="h-4 w-4" />
                <span className="font-medium">Type:</span>
                <span>{rule.type}</span>
              </div>

              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                <span className="font-medium">Pattern:</span>
                <code className="bg-muted px-1 py-0.5 rounded text-xs">
                  {rule.pattern}
                </code>
              </div>

              {rule.tag && (
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: rule.tag.color }}
                  />
                  <span className="font-medium">Primary Tag:</span>
                  <span>{rule.tag.name}</span>
                </div>
              )}

              {rule.additionalTags && rule.additionalTags.length > 0 && (
                <div className="flex items-start gap-2">
                  <span className="font-medium">Additional Tags:</span>
                  <div className="flex flex-wrap gap-1">
                    {rule.additionalTags.map((tag, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {tag.name}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {rule.appliedCount > 0 && (
                <div className="flex items-center gap-2">
                  <span className="font-medium">Applied:</span>
                  <span>{rule.appliedCount} time{rule.appliedCount !== 1 ? 's' : ''}</span>
                  {rule.lastAppliedAt && (
                    <span className="text-muted-foreground">
                      (last: {new Date(rule.lastAppliedAt).toLocaleDateString()})
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Warning Alert */}
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Warning</AlertTitle>
            <AlertDescription>
              Deleting this rule will permanently remove it from your workspace.
              Bookmarks that were previously auto-tagged by this rule will keep their tags,
              but new bookmarks will no longer be automatically tagged by this rule.
            </AlertDescription>
          </Alert>

          {/* Impact Information */}
          {rule.appliedCount > 0 && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Impact</AlertTitle>
              <AlertDescription>
                This rule has been applied to {rule.appliedCount} bookmark{rule.appliedCount !== 1 ? 's' : ''}.
                Those bookmarks will retain their tags, but this rule will no longer apply to future bookmarks.
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={deleteRuleMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={deleteRuleMutation.isPending}
          >
            {deleteRuleMutation.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Delete Rule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
