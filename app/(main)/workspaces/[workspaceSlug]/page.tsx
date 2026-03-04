// @/app/(main)/workspaces/[workspaceSlug]/page.tsx

"use client"

import { useParams } from 'next/navigation'
import { BookmarkGrid } from './_components/bookmark-grid'
import { ViewPreferencesProvider } from '@/app/(main)/_components/main-layout/providers/view-preferences-provider'
import { useWorkspace } from '@/hooks/core/workspaces'
import { CreateBookmarkDialog } from '@/app/(main)/_components/dialogs/bookmarks/create-bookmark-dialog'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'

function WorkspaceContent() {
  const params = useParams()
  const workspaceSlug = params.workspaceSlug as string
  const { workspace, isLoading: workspaceLoading } = useWorkspace(workspaceSlug)

  return (
    <BookmarkGrid
      title={workspace?.name || 'Workspace'}
      showSettings={true}
      workspaceLoading={workspaceLoading} // Pass workspace loading state
      headerExtra={
        <CreateBookmarkDialog workspaceSlug={workspaceSlug}>
          <Button>
            <Plus className="h-4 w-4" />
            Create Bookmark
          </Button>
        </CreateBookmarkDialog>
      }
    />
  )
}

export default function WorkspacePage() {
  return (
    <ViewPreferencesProvider>
      <WorkspaceContent />
    </ViewPreferencesProvider>
  )
}
