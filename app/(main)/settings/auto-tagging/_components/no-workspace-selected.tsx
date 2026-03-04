// @/app/(main)/settings/auto-tagging/_components/no-workspace-selected.tsx

import React from 'react'
import Image from 'next/image'
import { Card, CardContent } from '@/components/ui/card'
import { AlertCircle, Workflow } from 'lucide-react'
import { WorkspaceSelector } from '@/app/(main)/settings/_components/workspace-selector'
import robotWorkspaceImg from '@/public/robot-workspace.png'

export function NoWorkspaceSelected() {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Workflow className="h-8 w-8" />
            Auto-Tagging Settings
          </h1>
          <p className="text-muted-foreground mt-2">
            Configure automatic tag generation based on bookmark URLs and domains.
          </p>
        </div>
        <WorkspaceSelector className="mt-1" />
      </div>
      <Card>
        <CardContent className="py-12">
          <div className="flex flex-col items-center text-center space-y-6">
            <Image
              src={robotWorkspaceImg}
              alt="Robot workspace illustration"
              width={200}
              height={200}
              className="opacity-80"
            />
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-2 text-muted-foreground">
                <AlertCircle className="h-4 w-4" />
                <span className="text-lg font-medium">No Workspace Selected</span>
              </div>
              <p className="text-sm text-muted-foreground max-w-md">
                Please select a workspace above to configure auto-tagging rules and settings.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
