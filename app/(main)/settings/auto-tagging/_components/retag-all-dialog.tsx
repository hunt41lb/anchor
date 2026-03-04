// @/app/(main)/settings/auto-tagging/_components/retag-all-dialog.tsx

import React, { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Progress } from '@/components/ui/progress'
import { 
  AlertTriangle, 
  RefreshCw, 
  CheckCircle2, 
  XCircle,
  Info,
  Loader2
} from 'lucide-react'

interface RetagAllDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => Promise<void>
  isPending: boolean
  bookmarkCount?: number
  tagCount?: number
}

export function RetagAllDialog({
  open,
  onOpenChange,
  onConfirm,
  isPending,
  bookmarkCount,
  tagCount
}: RetagAllDialogProps) {
  const [isProcessing, setIsProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleConfirm = async () => {
    setIsProcessing(true)
    setError(null)
    setSuccess(false)
    setProgress(10)

    try {
      // Simulate progress updates (in real implementation, you'd get this from the API)
      const progressInterval = setInterval(() => {
        setProgress(prev => Math.min(prev + 10, 90))
      }, 500)

      await onConfirm()
      
      clearInterval(progressInterval)
      setProgress(100)
      setSuccess(true)
      
      // Auto-close after success
      setTimeout(() => {
        onOpenChange(false)
        // Reset state after closing
        setTimeout(() => {
          setIsProcessing(false)
          setProgress(0)
          setSuccess(false)
        }, 300)
      }, 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred')
      setIsProcessing(false)
      setProgress(0)
    }
  }

  const handleCancel = () => {
    if (!isProcessing) {
      onOpenChange(false)
      // Reset state after closing
      setTimeout(() => {
        setError(null)
        setSuccess(false)
        setProgress(0)
      }, 300)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleCancel}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5" />
            Retag All Bookmarks
          </DialogTitle>
          <DialogDescription>
            This operation will re-process all bookmarks with the current auto-tagging settings.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!isProcessing && !success && (
            <>
              <Alert className="border-warning bg-warning/10">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  <strong>Warning:</strong> This action will:
                  <ul className="mt-2 ml-4 list-disc space-y-1 text-sm">
                    <li>Process {bookmarkCount ? `all ${bookmarkCount} bookmarks` : 'all bookmarks'} in this workspace</li>
                    <li>Update existing auto-generated tags based on current settings</li>
                    <li>Create new tags if domains/subdomains are not ignored</li>
                    <li>This operation cannot be undone</li>
                  </ul>
                </AlertDescription>
              </Alert>

              {tagCount !== undefined && tagCount > 0 && (
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription>
                    Currently {tagCount} auto-generated tags exist in this workspace.
                  </AlertDescription>
                </Alert>
              )}
            </>
          )}

          {isProcessing && !success && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Processing bookmarks... Please wait.
              </div>
              <Progress value={progress} className="h-2" />
              <p className="text-xs text-muted-foreground text-center">
                {progress}% complete
              </p>
            </div>
          )}

          {success && (
            <Alert className="border-green-500 bg-green-500/10">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-600">
                Successfully retagged all bookmarks!
              </AlertDescription>
            </Alert>
          )}

          {error && (
            <Alert variant="destructive">
              <XCircle className="h-4 w-4" />
              <AlertDescription>
                {error}
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          {!isProcessing && !success && (
            <>
              <Button
                variant="outline"
                onClick={handleCancel}
              >
                Cancel
              </Button>
              <Button
                variant="default"
                onClick={handleConfirm}
                disabled={isPending}
              >
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <RefreshCw className="mr-2 h-4 w-4" />
                Start Retagging
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}