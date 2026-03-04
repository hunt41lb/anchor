// @/app/(main)/settings/auto-tagging/_components/tabs/rules-tab.tsx

"use client"

import React, { useState, useMemo } from 'react'
import {
  Search,
  Play,
  Pause,
  Edit3,
  Trash2,
  MoreVertical,
  Globe,
  Building2,
  Hash,
  Link,
  FileText,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Plus,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
} from 'lucide-react'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

// Import dialog components
import { CreateAutoTagRuleDialog } from '@/app/(main)/_components/dialogs/auto-tag-rules/create-auto-tag-rule-dialog'
import { EditAutoTagRuleDialog } from '@/app/(main)/_components/dialogs/auto-tag-rules/edit-auto-tag-rule-dialog'
import { DeleteAutoTagRuleDialog } from '@/app/(main)/_components/dialogs/auto-tag-rules/delete-auto-tag-rule-dialog'

// Import hooks
import {
  useAutoTagRules,
  useToggleAutoTagRuleActive,
  type AutoTagRule
} from '@/hooks/core/auto-tags/rules'

// =====================================
// Type Utilities
// =====================================

// Type icon mapping
const getTypeIcon = (type: string) => {
  switch (type) {
    case 'DOMAIN': return Globe
    case 'SUBDOMAIN': return Building2
    case 'FULL_DOMAIN': return Globe
    case 'URL_PATTERN': return Link
    case 'KEYWORD': return Hash
    default: return FileText
  }
}

// Type styling
const getTypeBadgeVariant = (type: string): "default" | "secondary" | "outline" => {
  switch (type) {
    case 'DOMAIN': return 'default'
    case 'SUBDOMAIN': return 'secondary'
    case 'FULL_DOMAIN': return 'default'
    case 'URL_PATTERN': return 'outline'
    case 'KEYWORD': return 'outline'
    default: return 'outline'
  }
}

// Define sort types
type SortField = 'name' | 'tag' | 'type' | 'priority' | 'status'
type SortOrder = 'asc' | 'desc'

// =====================================
// Props Interface
// =====================================

interface RulesTabProps {
  workspaceSlug: string
}

// =====================================
// Skeleton Component
// =====================================

function RuleTableSkeletonRow() {
  return (
    <TableRow>
      <TableCell>
        <Skeleton className="h-4 w-4 rounded" />
      </TableCell>
      <TableCell>
        <div className="space-y-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-48" />
        </div>
      </TableCell>
      <TableCell>
        <Skeleton className="h-6 w-20 rounded-full" />
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Skeleton className="h-3 w-3 rounded-full" />
          <Skeleton className="h-4 w-24" />
        </div>
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      </TableCell>
      <TableCell>
        <Skeleton className="h-4 w-6" />
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className="h-4 w-12" />
        </div>
      </TableCell>
      <TableCell>
        <Skeleton className="h-8 w-8 rounded" />
      </TableCell>
    </TableRow>
  )
}

// =====================================
// Main Component
// =====================================

export function RulesTab({ workspaceSlug }: RulesTabProps) {
  // State for filtering and searching
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')

  // Sorting state
  const [sortField, setSortField] = useState<SortField>('name')
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc')

  // Dialog states
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedRule, setSelectedRule] = useState<AutoTagRule | null>(null)

  // Fetch rules data
  const {
    data: rulesData,
    isLoading: rulesLoading,
    error: rulesError
  } = useAutoTagRules(workspaceSlug, {
    filters: {
      type: filterType !== 'all' ? filterType as 'DOMAIN' | 'SUBDOMAIN' | 'FULL_DOMAIN' | 'URL_PATTERN' | 'KEYWORD' : undefined,
      isActive: filterStatus !== 'all' ? filterStatus === 'active' : undefined,
    },
    limit: 100
  })

  // Toggle rule mutation
  const toggleRuleMutation = useToggleAutoTagRuleActive()

  // Extract rules from data
  const rules = useMemo(() => rulesData?.data || [], [rulesData?.data])

  // Apply client-side filtering and sorting
  const filteredAndSortedRules = useMemo(() => {
    let filteredRules = rules

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim()
      filteredRules = rules.filter(rule => {
        return (
          rule.name.toLowerCase().includes(query) ||
          rule.description?.toLowerCase().includes(query) ||
          rule.tag?.name.toLowerCase().includes(query) ||
          rule.type.toLowerCase().includes(query) ||
          rule.patterns?.patterns?.some(pattern =>
            pattern.toLowerCase().includes(query)
          ) ||
          rule.pattern.toLowerCase().includes(query)
        )
      })
    }

    // Apply sorting
    const sortedRules = [...filteredRules].sort((a, b) => {
      switch (sortField) {
        case 'name': {
          const aValue = a.name.toLowerCase()
          const bValue = b.name.toLowerCase()
          if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1
          if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1
          return 0
        }
        case 'tag': {
          const aValue = (a.tag?.name || '').toLowerCase()
          const bValue = (b.tag?.name || '').toLowerCase()
          if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1
          if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1
          return 0
        }
        case 'type': {
          const aValue = a.type.toLowerCase()
          const bValue = b.type.toLowerCase()
          if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1
          if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1
          return 0
        }
        case 'priority': {
          const aValue = a.priority
          const bValue = b.priority
          return sortOrder === 'asc' ? aValue - bValue : bValue - aValue
        }
        case 'status': {
          const aValue = a.isActive ? 'active' : 'inactive'
          const bValue = b.isActive ? 'active' : 'inactive'
          if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1
          if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1
          return 0
        }
        default:
          return 0
      }
    })

    return sortedRules
  }, [rules, searchQuery, sortField, sortOrder])

  // Handle sorting
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortOrder('asc')
    }
  }

  // Get sort icon for column headers
  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ChevronsUpDown className="h-4 w-4 ml-1 text-muted-foreground" />
    }
    return sortOrder === 'asc'
      ? <ChevronUp className="h-4 w-4 ml-1" />
      : <ChevronDown className="h-4 w-4 ml-1" />
  }

  // Handle rule toggle
  const handleToggleRule = async (rule: AutoTagRule) => {
    try {
      await toggleRuleMutation.mutateAsync({
        workspaceSlug,
        ruleId: rule.id,
        currentActive: rule.isActive
      })
    } catch (error) {
      console.error('Failed to toggle rule:', error)
    }
  }

  // Handle edit rule
  const handleEditRule = (rule: AutoTagRule) => {
    setSelectedRule(rule)
    setEditDialogOpen(true)
  }

  // Handle delete rule
  const handleDeleteRule = (rule: AutoTagRule) => {
    setSelectedRule(rule)
    setDeleteDialogOpen(true)
  }

  // Handle dialog success callbacks
  const handleDialogSuccess = () => {
    setCreateDialogOpen(false)
    setEditDialogOpen(false)
    setDeleteDialogOpen(false)
    setSelectedRule(null)
  }

  return (
    <TooltipProvider>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle>Auto-Tag Rules</CardTitle>
            <CardDescription>
              Create and manage rules to automatically tag bookmarks based on patterns
            </CardDescription>
          </div>
          <Button onClick={() => setCreateDialogOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            Add Rule
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Show error state if there's an error */}
          {rulesError ? (
            <div className="text-center py-8">
              <AlertCircle className="h-8 w-8 text-destructive mx-auto mb-2" />
              <h3 className="text-lg font-semibold">Error Loading Rules</h3>
              <p className="text-muted-foreground mb-4">
                Failed to load auto-tag rules. Please try again.
              </p>
              <Button
                variant="outline"
                onClick={() => window.location.reload()}
              >
                Retry
              </Button>
            </div>
          ) : (
            <>
              {/* Filters and Search */}
              <div className="flex items-center gap-4">
                {/* Search Input */}
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search rules..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>

                {/* Type Filter */}
                <Select value={filterType} onValueChange={setFilterType}>
                  <SelectTrigger className="w-36">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="DOMAIN">
                      <div className="flex items-center gap-2">
                        <Globe className="h-4 w-4" />
                        Domain
                      </div>
                    </SelectItem>
                    <SelectItem value="SUBDOMAIN">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4" />
                        Subdomain
                      </div>
                    </SelectItem>
                    <SelectItem value="FULL_DOMAIN">
                      <div className="flex items-center gap-2">
                        <Globe className="h-4 w-4" />
                        Full Domain
                      </div>
                    </SelectItem>
                    <SelectItem value="URL_PATTERN">
                      <div className="flex items-center gap-2">
                        <Link className="h-4 w-4" />
                        URL Pattern
                      </div>
                    </SelectItem>
                    <SelectItem value="KEYWORD">
                      <div className="flex items-center gap-2">
                        <Hash className="h-4 w-4" />
                        Keyword
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>

                {/* Status Filter */}
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="w-32">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Rules Table */}
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12"></TableHead>

                      {/* Sortable Rule Name Column */}
                      <TableHead
                        className="cursor-pointer select-none hover:bg-muted/50"
                        onClick={() => handleSort('name')}
                      >
                        <div className="flex items-center">
                          Rule Name
                          {getSortIcon('name')}
                        </div>
                      </TableHead>

                      {/* Sortable Type Column */}
                      <TableHead
                        className="cursor-pointer select-none hover:bg-muted/50"
                        onClick={() => handleSort('type')}
                      >
                        <div className="flex items-center">
                          Type
                          {getSortIcon('type')}
                        </div>
                      </TableHead>

                      {/* Sortable Tag Column */}
                      <TableHead
                        className="cursor-pointer select-none hover:bg-muted/50"
                        onClick={() => handleSort('tag')}
                      >
                        <div className="flex items-center">
                          Tag
                          {getSortIcon('tag')}
                        </div>
                      </TableHead>

                      <TableHead>Patterns</TableHead>

                      {/* Sortable Priority Column */}
                      <TableHead
                        className="cursor-pointer select-none hover:bg-muted/50"
                        onClick={() => handleSort('priority')}
                      >
                        <div className="flex items-center">
                          Priority
                          {getSortIcon('priority')}
                        </div>
                      </TableHead>

                      {/* Sortable Status Column */}
                      <TableHead
                        className="cursor-pointer select-none hover:bg-muted/50"
                        onClick={() => handleSort('status')}
                      >
                        <div className="flex items-center">
                          Status
                          {getSortIcon('status')}
                        </div>
                      </TableHead>

                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {/* Show skeleton rows when loading */}
                    {rulesLoading ? (
                      Array.from({ length: 5 }).map((_, index) => (
                        <RuleTableSkeletonRow key={`skeleton-${index}`} />
                      ))
                    ) : (
                      /* Show actual data when loaded */
                      filteredAndSortedRules.map((rule) => {
                        const TypeIcon = getTypeIcon(rule.type)
                        const patterns = rule.patterns?.patterns || [rule.pattern]
                        
                        return (
                          <TableRow key={rule.id}>
                            <TableCell>
                              <TypeIcon className="h-4 w-4 text-muted-foreground" />
                            </TableCell>
                            <TableCell>
                              <div>
                                <p className="font-medium">{rule.name}</p>
                                {rule.description && (
                                  <p className="text-sm text-muted-foreground">
                                    {rule.description}
                                  </p>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant={getTypeBadgeVariant(rule.type)}>
                                {rule.type.replace('_', ' ')}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {rule.tag ? (
                                <div className="flex items-center gap-2">
                                  <div
                                    className="w-3 h-3 rounded-full"
                                    style={{ backgroundColor: rule.tag.color }}
                                  />
                                  <span className="text-sm">{rule.tag.name}</span>
                                </div>
                              ) : (
                                <span className="text-sm text-muted-foreground">Auto-create</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {patterns.slice(0, 2).map((pattern, idx) => (
                                  <Badge key={idx} variant="outline" className="text-xs">
                                    {pattern.length > 20 ? `${pattern.slice(0, 20)}...` : pattern}
                                  </Badge>
                                ))}
                                {patterns.length > 2 && (
                                  <Tooltip>
                                    <TooltipTrigger>
                                      <Badge variant="outline" className="text-xs">
                                        +{patterns.length - 2} more
                                      </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <div className="space-y-1">
                                        {patterns.slice(2).map((pattern, idx) => (
                                          <div key={idx} className="text-sm">
                                            {pattern}
                                          </div>
                                        ))}
                                      </div>
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <span className="text-sm font-mono">{rule.priority}</span>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {rule.isActive ? (
                                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                                ) : (
                                  <XCircle className="h-4 w-4 text-gray-400" />
                                )}
                                <span className="text-sm">
                                  {rule.isActive ? 'Active' : 'Inactive'}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm">
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuLabel>Actions</DropdownMenuLabel>

                                  <DropdownMenuItem onClick={() => handleEditRule(rule)}>
                                    <Edit3 className="h-4 w-4 mr-2" />
                                    Edit Rule
                                  </DropdownMenuItem>

                                  <DropdownMenuItem
                                    onClick={() => handleToggleRule(rule)}
                                    disabled={toggleRuleMutation.isPending}
                                  >
                                    {rule.isActive ? (
                                      <>
                                        <Pause className="h-4 w-4 mr-2" />
                                        Disable
                                      </>
                                    ) : (
                                      <>
                                        <Play className="h-4 w-4 mr-2" />
                                        Enable
                                      </>
                                    )}
                                  </DropdownMenuItem>

                                  <DropdownMenuSeparator />

                                  <DropdownMenuItem
                                    className="text-destructive"
                                    onClick={() => handleDeleteRule(rule)}
                                  >
                                    <Trash2 className="h-4 w-4 mr-2" />
                                    Delete Rule
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>

                {/* Empty State (only show when not loading and no results) */}
                {!rulesLoading && filteredAndSortedRules.length === 0 && (
                  <div className="text-center py-8">
                    <AlertCircle className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-muted-foreground mb-4">
                      {searchQuery || filterType !== 'all' || filterStatus !== 'all'
                        ? 'No rules match your current filters'
                        : 'No auto-tag rules created yet'}
                    </p>
                    {!searchQuery && filterType === 'all' && filterStatus === 'all' && (
                      <Button onClick={() => setCreateDialogOpen(true)} className="gap-2">
                        <Plus className="h-4 w-4" />
                        Create Your First Rule
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Dialogs */}
      <CreateAutoTagRuleDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        workspaceSlug={workspaceSlug}
        onSuccess={handleDialogSuccess}
      />

      {selectedRule && (
        <>
          <EditAutoTagRuleDialog
            open={editDialogOpen}
            onOpenChange={setEditDialogOpen}
            workspaceSlug={workspaceSlug}
            rule={selectedRule}
            onSuccess={handleDialogSuccess}
          />

          <DeleteAutoTagRuleDialog
            open={deleteDialogOpen}
            onOpenChange={setDeleteDialogOpen}
            workspaceSlug={workspaceSlug}
            rule={selectedRule}
            onSuccess={handleDialogSuccess}
          />
        </>
      )}
    </TooltipProvider>
  )
}