// @/app/(main)/dashboard/page.tsx

"use client"

import React from 'react'
import { PageHeader } from "@/app/(main)/_components/ui/page-header"
import { CreateBookmarkButton } from "./_components/create-bookmark-button"
import { QuickAccessSection } from "./_components/quick-access-section"
import { TagCollectionSection } from "./_components/tag-collections/tag-collection-section"

function DashboardPage() {
  return (
    <div className="min-h-screen bg-background p-2">
      <div className="mx-auto space-y-6">
        {/* Page Header */}
        <PageHeader
          pageType="dashboard"
          title="Dashboard"
          actions={<CreateBookmarkButton />}
        />

        {/* Quick Access Section */}
        <QuickAccessSection />

        {/* Tag Collections Section */}
        <TagCollectionSection />
      </div>
    </div>
  )
}

export default DashboardPage
