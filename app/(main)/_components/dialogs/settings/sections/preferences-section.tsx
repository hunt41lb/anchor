// @/app/(main)/_components/dialogs/settings/sections/preferences-section.tsx

import { useUserDefaultPage } from '@/components/providers/user-preferences-provider'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AVAILABLE_DEFAULT_PAGES } from '@/schemas/user-preferences'
import { HomeIcon, BookmarkIcon, ClockIcon } from 'lucide-react'

// Helper function to get icon for default page
const getDefaultPageIcon = (page: string) => {
  switch (page) {
    case 'dashboard':
      return <HomeIcon className="h-4 w-4" />
    case 'bookmarks':
      return <BookmarkIcon className="h-4 w-4" />
    case 'last-visited':
      return <ClockIcon className="h-4 w-4" />
    default:
      return <HomeIcon className="h-4 w-4" />
  }
}

// Helper function to get display name for default page
const getDefaultPageDisplayName = (page: string) => {
  switch (page) {
    case 'dashboard':
      return 'Dashboard'
    case 'bookmarks':
      return 'Bookmarks'
    case 'last-visited':
      return 'Last Visited'
    default:
      return page.charAt(0).toUpperCase() + page.slice(1)
  }
}

// Helper function to get description for default page
const getDefaultPageDescription = (page: string) => {
  switch (page) {
    case 'dashboard':
      return 'Your main overview page with recent activity'
    case 'bookmarks':
      return 'Go directly to your bookmark collection'
    case 'last-visited':
      return 'Continue where you left off'
    default:
      return 'Navigate to this page when you sign in'
  }
}

export function PreferencesSection() {
  // ✅ NEW: Use specific hook for default page with better type safety
  const { defaultPage, setDefaultPage } = useUserDefaultPage()

  // ✅ NEW: Type-safe handler with automatic database sync
  const handleDefaultPageChange = async (value: string) => {
    // The hook handles validation internally
    await setDefaultPage(value)
  }

  return (
    <div className="space-y-6">
      {/* Navigation Section */}
      <div className="space-y-4">
        <div>
          <h3 className="text-lg font-medium">Navigation</h3>
          <p className="text-sm text-muted-foreground">
            Customize how you navigate and interact with Anchor.
          </p>
        </div>

        {/* Default Page Setting */}
        <div className="space-y-3">
          <Label>Default Page</Label>
          <Select
            value={defaultPage}
            onValueChange={handleDefaultPageChange} // ✅ Now with automatic DB sync
          >
            <SelectTrigger>
              <SelectValue placeholder="Select default page" />
            </SelectTrigger>
            <SelectContent>
              {AVAILABLE_DEFAULT_PAGES.map((page) => (
                <SelectItem key={page} value={page}>
                  <div className="flex items-center space-x-2">
                    {getDefaultPageIcon(page)}
                    <div>
                      <div className="font-medium">
                        {getDefaultPageDisplayName(page)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {getDefaultPageDescription(page)}
                      </div>
                    </div>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            This page will open when you sign in to Anchor
          </p>
        </div>
      </div>

      {/* Future Settings Placeholder */}
      <div className="space-y-4">
        <div>
          <h3 className="text-lg font-medium">Additional Preferences</h3>
          <p className="text-sm text-muted-foreground">
            More customization options coming soon.
          </p>
        </div>

        {/* Placeholder for future settings */}
        <div className="space-y-3 opacity-50">
          <Label>Notification Settings (Coming Soon)</Label>
          <Select disabled>
            <SelectTrigger>
              <SelectValue placeholder="Email notifications" />
            </SelectTrigger>
          </Select>

          <Label>Auto-save Interval (Coming Soon)</Label>
          <Select disabled>
            <SelectTrigger>
              <SelectValue placeholder="5 minutes" />
            </SelectTrigger>
          </Select>

          <Label>Bookmark Display (Coming Soon)</Label>
          <Select disabled>
            <SelectTrigger>
              <SelectValue placeholder="Grid view" />
            </SelectTrigger>
          </Select>
        </div>
      </div>
    </div>
  )
}
