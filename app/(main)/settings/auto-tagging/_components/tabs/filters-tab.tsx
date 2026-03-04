// @/app/(main)/settings/auto-tagging/_components/tabs/filters-tab.tsx

"use client"

import React, { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Label } from '@/components/ui/label'
import {
  Filter,
  Globe,
  Network,
  Plus,
  X,
  Search,
  Upload,
  Download,
  Info,
  Loader2,
} from 'lucide-react'

interface FiltersTabProps {
  ignoredDomains?: string[]
  ignoredSubdomains?: string[]
  isLoading: boolean
  onAddDomain: (domain: string) => Promise<void>
  onRemoveDomain: (domain: string) => Promise<void>
  onAddSubdomain: (subdomain: string) => Promise<void>
  onRemoveSubdomain: (subdomain: string) => Promise<void>
  addPending: boolean
  removePending: boolean
}

export function FiltersTab({
  ignoredDomains = [],
  ignoredSubdomains = [],
  isLoading,
  onAddDomain,
  onRemoveDomain,
  onAddSubdomain,
  onRemoveSubdomain,
  addPending,
  removePending
}: FiltersTabProps) {
  const [domainInput, setDomainInput] = useState('')
  const [subdomainInput, setSubdomainInput] = useState('')
  const [domainSearch, setDomainSearch] = useState('')
  const [subdomainSearch, setSubdomainSearch] = useState('')
  const [bulkInput, setBulkInput] = useState('')
  const [showBulkImport, setShowBulkImport] = useState(false)

  if (isLoading) {
    return <FiltersTabSkeleton />
  }

  const filteredDomains = ignoredDomains.filter(d =>
    d.toLowerCase().includes(domainSearch.toLowerCase())
  )
  const filteredSubdomains = ignoredSubdomains.filter(s =>
    s.toLowerCase().includes(subdomainSearch.toLowerCase())
  )

  const handleAddDomain = async () => {
    if (!domainInput.trim()) return
    await onAddDomain(domainInput.trim())
    setDomainInput('')
  }

  const handleAddSubdomain = async () => {
    if (!subdomainInput.trim()) return
    await onAddSubdomain(subdomainInput.trim())
    setSubdomainInput('')
  }

  const handleBulkImport = async () => {
    const items = bulkInput.split('\n').map(s => s.trim()).filter(Boolean)
    for (const item of items) {
      if (item.includes('.')) {
        // Looks like a subdomain
        await onAddSubdomain(item)
      } else {
        // Treat as domain
        await onAddDomain(item)
      }
    }
    setBulkInput('')
    setShowBulkImport(false)
  }

  const exportFilters = () => {
    const data = {
      ignoredDomains,
      ignoredSubdomains
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'auto-tag-filters.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* Overview Stats */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Globe className="h-4 w-4" />
              Ignored Domains
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ignoredDomains.length}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Domains excluded from auto-tagging
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Network className="h-4 w-4" />
              Ignored Subdomains
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ignoredSubdomains.length}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Subdomains excluded from auto-tagging
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Bulk Actions */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Bulk Actions</CardTitle>
              <CardDescription className="text-xs mt-1">
                Import or export your filter lists
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowBulkImport(!showBulkImport)}
              >
                <Upload className="mr-2 h-3 w-3" />
                Import
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={exportFilters}
                disabled={ignoredDomains.length === 0 && ignoredSubdomains.length === 0}
              >
                <Download className="mr-2 h-3 w-3" />
                Export
              </Button>
            </div>
          </div>
        </CardHeader>
        {showBulkImport && (
          <CardContent>
            <div className="space-y-3">
              <div className="space-y-2">
                <Label className="text-sm">Bulk Import</Label>
                <textarea
                  className="w-full min-h-[100px] p-3 text-sm rounded-md border bg-background"
                  placeholder="Enter domains/subdomains (one per line)&#10;Example:&#10;facebook.com&#10;docs.google.com&#10;linkedin.com"
                  value={bulkInput}
                  onChange={(e) => setBulkInput(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={handleBulkImport}
                  disabled={!bulkInput.trim() || addPending}
                >
                  {addPending && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}
                  Import All
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setBulkInput('')
                    setShowBulkImport(false)
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Filter Lists */}
      <Tabs defaultValue="domains" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="domains" className="text-sm">
            <Globe className="mr-2 h-3 w-3" />
            Domains ({ignoredDomains.length})
          </TabsTrigger>
          <TabsTrigger value="subdomains" className="text-sm">
            <Network className="mr-2 h-3 w-3" />
            Subdomains ({ignoredSubdomains.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="domains" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Ignored Domains</CardTitle>
              <CardDescription>
                Tags won&apos;t be created for these domains
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add Domain */}
              <div className="flex gap-2">
                <Input
                  placeholder="Enter domain (e.g., github.com)"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddDomain()}
                />
                <Button onClick={handleAddDomain} disabled={addPending}>
                  {addPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Plus className="mr-2 h-4 w-4" />
                  Add
                </Button>
              </div>

              {/* Search */}
              {ignoredDomains.length > 5 && (
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search domains..."
                    value={domainSearch}
                    onChange={(e) => setDomainSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              )}

              {/* Domain List */}
              {filteredDomains.length > 0 ? (
                <ScrollArea className="h-[300px] rounded-md border p-4">
                  <div className="space-y-2">
                    {filteredDomains.map((domain) => (
                      <div
                        key={domain}
                        className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <Globe className="h-3 w-3 text-muted-foreground" />
                          <span className="text-sm font-mono">{domain}</span>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onRemoveDomain(domain)}
                          disabled={removePending}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Filter className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">
                    {domainSearch ? 'No matching domains found' : 'No ignored domains yet'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subdomains" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Ignored Subdomains</CardTitle>
              <CardDescription>
                Tags won&apos;t be created for these subdomains
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add Subdomain */}
              <div className="flex gap-2">
                <Input
                  placeholder="Enter subdomain (e.g., docs.github.com)"
                  value={subdomainInput}
                  onChange={(e) => setSubdomainInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddSubdomain()}
                />
                <Button onClick={handleAddSubdomain} disabled={addPending}>
                  {addPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Plus className="mr-2 h-4 w-4" />
                  Add
                </Button>
              </div>

              {/* Search */}
              {ignoredSubdomains.length > 5 && (
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search subdomains..."
                    value={subdomainSearch}
                    onChange={(e) => setSubdomainSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              )}

              {/* Subdomain List */}
              {filteredSubdomains.length > 0 ? (
                <ScrollArea className="h-[300px] rounded-md border p-4">
                  <div className="space-y-2">
                    {filteredSubdomains.map((subdomain) => (
                      <div
                        key={subdomain}
                        className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <Network className="h-3 w-3 text-muted-foreground" />
                          <span className="text-sm font-mono">{subdomain}</span>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onRemoveSubdomain(subdomain)}
                          disabled={removePending}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Filter className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">
                    {subdomainSearch ? 'No matching subdomains found' : 'No ignored subdomains yet'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Info Alert */}
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Ignored domains and subdomains prevent auto-tag creation for matching URLs. This helps reduce noise from common sites you don&apos;t want to track.
        </AlertDescription>
      </Alert>
    </div>
  )
}

function FiltersTabSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        {[...Array(2)].map((_, i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-4 w-32" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-48 mt-2" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64 mt-2" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[200px] w-full" />
        </CardContent>
      </Card>
    </div>
  )
}
