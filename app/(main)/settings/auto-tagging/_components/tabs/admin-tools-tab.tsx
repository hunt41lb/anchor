// @/app/(main)/settings/auto-tagging/_components/tabs/admin-tools-tab.tsx

"use client"

import React, { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  ShieldAlert,
  RefreshCw,
  Trash2,
  AlertTriangle,
  Info,
  Loader2,
  CheckCircle2,
  XCircle,
  Activity,
  Database,
  Tag,
  Bookmark,
  Clock,
  Zap,
  TrendingUp
} from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { RetagAllDialog } from '../retag-all-dialog'

interface AdminToolsTabProps {
  isAdmin: boolean
  onRetagAll: () => Promise<void>
  onRemoveAllAutoTags: () => Promise<void>
  retagPending: boolean
  removePending: boolean
  stats?: {
    totalBookmarks?: number
    totalAutoTaggedBookmarks?: number
    totalAutoCreatedTags?: number
    lastAutoTaggedAt?: string
  }
}

export function AdminToolsTab({
  isAdmin,
  onRetagAll,
  onRemoveAllAutoTags,
  retagPending,
  removePending,
  stats
}: AdminToolsTabProps) {
  const [retagDialogOpen, setRetagDialogOpen] = useState(false)
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState('')

  if (!isAdmin) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-12">
          <div className="text-center space-y-4">
            <div className="flex justify-center">
              <div className="rounded-full bg-muted p-3">
                <ShieldAlert className="h-6 w-6 text-muted-foreground" />
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-semibold">Admin Access Required</h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Only workspace administrators can access these tools. Contact your workspace admin if you need to perform bulk operations.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  const coveragePercentage = stats?.totalBookmarks && stats.totalBookmarks > 0
    ? Math.round((stats.totalAutoTaggedBookmarks || 0) / stats.totalBookmarks * 100)
    : 0

  return (
    <div className="space-y-6">
      {/* Admin Warning */}
      <Alert className="border-warning bg-warning/10">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Administrator Tools</AlertTitle>
        <AlertDescription>
          These operations affect all bookmarks in the workspace and cannot be undone. Use with caution.
        </AlertDescription>
      </Alert>

      {/* Current State Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Current Workspace State
          </CardTitle>
          <CardDescription>
            Overview of auto-tagging impact on this workspace
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <StatCard
              icon={<Bookmark className="h-4 w-4" />}
              label="Total Bookmarks"
              value={stats?.totalBookmarks || 0}
            />
            <StatCard
              icon={<Tag className="h-4 w-4" />}
              label="Auto-Tagged"
              value={stats?.totalAutoTaggedBookmarks || 0}
              subtext={`${coveragePercentage}% coverage`}
            />
            <StatCard
              icon={<Database className="h-4 w-4" />}
              label="Auto-Created Tags"
              value={stats?.totalAutoCreatedTags || 0}
            />
          </div>

          {stats?.lastAutoTaggedAt && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground pt-2">
              <Clock className="h-3 w-3" />
              Last auto-tagged {formatDistanceToNow(new Date(stats.lastAutoTaggedAt), { addSuffix: true })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bulk Operations */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Retag All */}
        <Card className="border-primary/20">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-base">
                  <RefreshCw className="h-5 w-5" />
                  Retag All Bookmarks
                </CardTitle>
                <CardDescription className="text-xs">
                  Re-process all bookmarks with current settings
                </CardDescription>
              </div>
              <Badge variant="outline" className="text-xs">
                <Zap className="mr-1 h-3 w-3" />
                Bulk Op
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3 w-3 text-success" />
                <span>Updates existing auto-tags</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3 w-3 text-success" />
                <span>Creates new tags based on rules</span>
              </div>
              <div className="flex items-center gap-2">
                <Info className="h-3 w-3 text-primary" />
                <span>Preserves manual tags</span>
              </div>
            </div>

            <div className="rounded-lg bg-muted/50 p-3">
              <p className="text-xs text-muted-foreground">
                <strong>Impact:</strong> Will process {stats?.totalBookmarks || 'all'} bookmarks
              </p>
            </div>

            <Button
              onClick={() => setRetagDialogOpen(true)}
              disabled={retagPending}
              className="w-full"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Start Retagging
            </Button>
          </CardContent>
        </Card>

        {/* Remove All Auto-Tags */}
        <Card className="border-destructive/20">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trash2 className="h-5 w-5" />
                  Remove All Auto-Tags
                </CardTitle>
                <CardDescription className="text-xs">
                  Delete all automatically created tags
                </CardDescription>
              </div>
              <Badge variant="destructive" className="text-xs">
                Destructive
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <XCircle className="h-3 w-3 text-destructive" />
                <span>Deletes auto-created tags</span>
              </div>
              <div className="flex items-center gap-2">
                <XCircle className="h-3 w-3 text-destructive" />
                <span>Removes tag assignments</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3 w-3 text-succes" />
                <span>Keeps manual tags safe</span>
              </div>
            </div>

            <div className="rounded-lg bg-destructive/10 p-3">
              <p className="text-xs text-destructive">
                <strong>Warning:</strong> Will remove {stats?.totalAutoCreatedTags || 'all'} auto-tags permanently
              </p>
            </div>

            <Button
              onClick={() => setRemoveDialogOpen(true)}
              disabled={removePending}
              variant="destructive"
              className="w-full"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Remove Auto-Tags
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Performance Tips */}
      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Performance Tips
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="text-primary">•</span>
              Run bulk operations during off-peak hours for better performance
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary">•</span>
              Consider disabling auto-tagging temporarily during large imports
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary">•</span>
              Use filters to exclude common domains that don&apos;t need tags
            </li>
          </ul>
        </CardContent>
      </Card>

      {/* Dialogs */}
      <RetagAllDialog
        open={retagDialogOpen}
        onOpenChange={setRetagDialogOpen}
        onConfirm={onRetagAll}
        isPending={retagPending}
        bookmarkCount={stats?.totalBookmarks}
        tagCount={stats?.totalAutoCreatedTags}
      />

      {/* Remove All Dialog */}
      {removeDialogOpen && (
        <RemoveAllDialog
          open={removeDialogOpen}
          onOpenChange={setRemoveDialogOpen}
          onConfirm={onRemoveAllAutoTags}
          isPending={removePending}
          tagCount={stats?.totalAutoCreatedTags}
          confirmText={confirmRemove}
          onConfirmTextChange={setConfirmRemove}
        />
      )}
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
  subtext
}: {
  icon: React.ReactNode
  label: string
  value: number
  subtext?: string
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <span className="text-sm">{label}</span>
      </div>
      <div>
        <div className="text-2xl font-bold">{value.toLocaleString()}</div>
        {subtext && (
          <p className="text-xs text-muted-foreground">{subtext}</p>
        )}
      </div>
    </div>
  )
}

// Simple Remove Dialog (we can enhance this later if needed)
function RemoveAllDialog({
  open,
  onOpenChange,
  onConfirm,
  isPending,
  tagCount,
  confirmText,
  onConfirmTextChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => Promise<void>
  isPending: boolean
  tagCount?: number
  confirmText: string
  onConfirmTextChange: (text: string) => void
}) {
  const handleConfirm = async () => {
    if (confirmText === 'DELETE ALL TAGS') {
      await onConfirm()
      onOpenChange(false)
      onConfirmTextChange('')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <Trash2 className="h-5 w-5" />
            Remove All Auto-Tags
          </DialogTitle>
          <DialogDescription>
            This will permanently delete all auto-created tags and their assignments.
          </DialogDescription>
        </DialogHeader>

        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            This action will remove {tagCount || 'all'} auto-created tags and cannot be undone.
            Type <strong>DELETE ALL TAGS</strong> below to confirm.
          </AlertDescription>
        </Alert>

        <div className="space-y-2">
          <Label htmlFor="confirm">Confirmation</Label>
          <Input
            id="confirm"
            placeholder="Type DELETE ALL TAGS to confirm"
            value={confirmText}
            onChange={(e) => onConfirmTextChange(e.target.value)}
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={confirmText !== 'DELETE ALL TAGS' || isPending}
          >
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Remove All Tags
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
