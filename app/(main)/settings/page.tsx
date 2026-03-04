// @/app/(main)/settings/page.tsx

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Settings, Workflow, ArrowRight } from "lucide-react"
import Link from "next/link"
import { PageHeader } from "@/app/(main)/_components/ui/page-header"

export default function SettingsPage() {
  return (
    <div className="p-2">
      <PageHeader
        pageType="settings"
        title="Settings"
        subtitle="Manage your application preferences and configurations."
      />

      {/* Settings Categories */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Auto Tagging Card */}
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Workflow className="h-5 w-5" />
              Auto Tagging
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Configure automatic tagging rules and preferences for your bookmarks.
            </p>
            <Button asChild variant="outline" className="w-full">
              <Link href="/settings/auto-tagging" className="flex items-center gap-2">
                Configure
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        {/* Placeholder for future settings */}
        <Card className="opacity-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              General
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              General application settings and preferences.
            </p>
            <Button disabled variant="outline" className="w-full">
              Coming Soon
            </Button>
          </CardContent>
        </Card>

        <Card className="opacity-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Privacy
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Privacy and security settings for your account.
            </p>
            <Button disabled variant="outline" className="w-full">
              Coming Soon
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-medium">Export Settings</h4>
              <p className="text-sm text-muted-foreground">Download your current settings configuration</p>
            </div>
            <Button variant="outline" disabled>
              Export
            </Button>
          </div>
          
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-medium">Import Settings</h4>
              <p className="text-sm text-muted-foreground">Import settings from a configuration file</p>
            </div>
            <Button variant="outline" disabled>
              Import
            </Button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-medium">Reset to Defaults</h4>
              <p className="text-sm text-muted-foreground">Reset all settings to their default values</p>
            </div>
            <Button variant="outline" disabled>
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
