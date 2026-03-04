// @/app/(main)/settings/bookmarks/page.tsx

import { BookmarkLayout } from "./_components/bookmark-layout"
import { PageHeader } from "@/app/(main)/_components/ui/page-header"

export default function BookmarkSettingsPage() {
  return (
    <div className="p-2">
      <div className="space-y-6">
        <PageHeader
          pageType="bookmarks"
          title="Bookmark Settings"
          subtitle="Customize how your bookmarks are displayed and organized"
        />

        {/* Settings sections */}
        <div className="space-y-8">
          <BookmarkLayout />
        </div>
      </div>
    </div>
  )
}