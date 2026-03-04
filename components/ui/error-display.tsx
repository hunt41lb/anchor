// @/components/ui/error-display.tsx

"use client"

import React from 'react'
import { TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ErrorDisplayProps {
  title?: string
  message: string
  className?: string
  variant?: 'default' | 'compact' | 'inline'
  showIcon?: boolean
}

export function ErrorDisplay({
  title = "Error",
  message,
  className,
  variant = 'default',
  showIcon = true
}: ErrorDisplayProps) {
  const baseClasses = "flex items-start gap-3 rounded-lg border border-destructive/20 bg-destructive/5 p-4"
  const compactClasses = "flex items-center gap-2 rounded-md border border-destructive/20 bg-destructive/5 p-3"
  const inlineClasses = "flex items-center gap-2 text-sm"

  const containerClassName = cn(
    variant === 'default' && baseClasses,
    variant === 'compact' && compactClasses,
    variant === 'inline' && inlineClasses,
    className
  )

  const iconSize = variant === 'compact' || variant === 'inline' ? 'h-4 w-4' : 'h-5 w-5'

  return (
    <div className={containerClassName}>
      {showIcon && (
        <TriangleAlert className={cn('text-destructive flex-shrink-0', iconSize, variant === 'default' && 'mt-0.5')} />
      )}
      <div className="flex-1 space-y-1">
        {variant === 'default' && (
          <p className="font-medium text-destructive text-sm">
            {title}
          </p>
        )}
        <p className={cn(
          'text-foreground',
          variant === 'default' ? 'text-sm' : 'text-xs',
          variant === 'inline' && 'text-sm'
        )}>
          {message}
        </p>
      </div>
    </div>
  )
}

// Specialized variants for common use cases
export function ErrorBanner({ message, className }: { message: string; className?: string }) {
  return (
    <ErrorDisplay
      message={message}
      variant="default"
      className={className}
    />
  )
}

export function ErrorInline({ message, className }: { message: string; className?: string }) {
  return (
    <ErrorDisplay
      message={message}
      variant="inline"
      showIcon={true}
      className={className}
    />
  )
}

export function ErrorCompact({ message, className }: { message: string; className?: string }) {
  return (
    <ErrorDisplay
      message={message}
      variant="compact"
      className={className}
    />
  )
}