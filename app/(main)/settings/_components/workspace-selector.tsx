// @/app/(main)/settings/_components/workspace-selector.tsx

"use client"

import React from 'react'
import { useRouter } from 'next/navigation'
import { Check, ChevronsUpDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { IconDisplay } from '@/components/ui/icon-picker'
import { cn } from '@/lib/utils'
import {
  useWorkspaceNavigation,
  useCurrentWorkspace
} from '@/components/providers/workspace-provider'

interface WorkspaceSelectorProps {
  className?: string
}

export function WorkspaceSelector({ className }: WorkspaceSelectorProps) {
  const [open, setOpen] = React.useState(false)
  const router = useRouter()
  const { availableWorkspaces, canSwitch } = useWorkspaceNavigation()
  const { currentWorkspace } = useCurrentWorkspace()

  // Custom workspace switching that preserves the current settings page
  const handleWorkspaceSwitch = (workspaceSlug: string) => {
    if (workspaceSlug === currentWorkspace?.slug) {
      return
    }

    // Add workspace as a query parameter to stay on the same settings page
    const currentUrl = new URL(window.location.href)
    currentUrl.searchParams.set('workspace', workspaceSlug)
    router.push(currentUrl.pathname + '?' + currentUrl.searchParams.toString())
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("w-[200px] justify-between", className)}
          disabled={!canSwitch}
        >
          <div className="flex items-center gap-2 truncate">
            {currentWorkspace && (
              <>
                <IconDisplay
                  name={currentWorkspace.icon}
                  fallback={<div className="h-4 w-4 rounded border" />}
                />
                <span className="truncate">{currentWorkspace.name}</span>
              </>
            )}
            {!currentWorkspace && (
              <span className="text-muted-foreground">Select workspace...</span>
            )}
          </div>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[200px] p-0">
        <Command>
          <CommandList>
            <CommandEmpty>No workspace found.</CommandEmpty>
            <CommandGroup>
              {availableWorkspaces.map((workspace) => (
                <CommandItem
                  key={workspace.id}
                  value={workspace.slug}
                  onSelect={() => {
                    handleWorkspaceSwitch(workspace.slug)
                    setOpen(false)
                  }}
                >
                  <div className="flex items-center gap-2 flex-1 truncate">
                    <IconDisplay
                      name={workspace.icon}
                      fallback={<div className="h-4 w-4 rounded border" />}
                    />
                    <span className="truncate">{workspace.name}</span>
                  </div>
                  <Check
                    className={cn(
                      "ml-auto h-4 w-4",
                      currentWorkspace?.slug === workspace.slug ? "opacity-100" : "opacity-0"
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
