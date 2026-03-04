// @/app/(main)/_components/dialogs/workspaces/view-workspace-members-dialog.tsx

"use client"

import React, { useMemo, useState, useCallback } from "react"
import {
  Users,
  Crown,
  Eye,
  Edit,
  Settings,
  Clock,
  Mail,
  Search,
  Trash2
} from "lucide-react"
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type ColumnFiltersState,
} from "@tanstack/react-table"
import { format } from "date-fns"
import { motion, AnimatePresence } from "framer-motion"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"

import { useWorkspace, useWorkspaceInvites, useWorkspaceMembers } from "@/hooks/core/workspaces"
import type { WorkspaceListItem } from '@/types/workspace-forms'
import type { WorkspaceRole } from '@prisma/client'
import { canPerformAction } from '@/schemas/workspace'

interface ViewWorkspaceMembersDialogProps {
  workspace: WorkspaceListItem
  children?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

// Enhanced data types for the table
interface MemberTableRow {
  id: string
  type: 'member'
  name: string
  email: string
  image?: string | null
  role: WorkspaceRole
  isCreator: boolean
  joinedAt: Date
  status: 'active'
}

interface InviteTableRow {
  id: string
  type: 'invite'
  name: string // email for invites
  email: string
  image?: never
  role: WorkspaceRole
  isCreator: false
  joinedAt: Date // using createdAt for invites
  status: 'pending' | 'expired'
  expiresAt?: Date
  invitedBy?: string | null
}

type TableRow = MemberTableRow | InviteTableRow

// Role configuration for display
const roleConfig = {
  READ: {
    label: "Read",
    description: "Can view workspace and contents",
    icon: Eye,
    color: "bg-blue-500/10 text-blue-600 border-blue-200"
  },
  WRITE: {
    label: "Write",
    description: "Can view, add, and edit contents",
    icon: Edit,
    color: "bg-green-500/10 text-green-600 border-green-200"
  },
  ADMIN: {
    label: "Admin",
    description: "Full access including workspace management",
    icon: Settings,
    color: "bg-purple-500/10 text-purple-600 border-purple-200"
  }
} as const

// Animation variants
const statsVariants = {
  hidden: { scale: 0.8, opacity: 0 },
  visible: { scale: 1, opacity: 1 }
}

const tableRowVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: (index: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: index * 0.03, // Stagger by 30ms
      duration: 0.3
    }
  })
}

// Helper function to get user initials
const getInitials = (name: string) => {
  return name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

// Animated counter component
const AnimatedCounter = ({ value, delay = 0 }: { value: number; delay?: number }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.5 }}
    animate={{ opacity: 1, scale: 1 }}
    transition={{ delay, duration: 0.5, type: "spring", stiffness: 200 }}
    className="text-2xl font-bold"
  >
    {value}
  </motion.div>
)

export function ViewWorkspaceMembersDialog({
  workspace,
  children,
  open,
  onOpenChange
}: ViewWorkspaceMembersDialogProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'joinedAt', desc: false }
  ])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [globalFilter, setGlobalFilter] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  // Member management state
  const [selectedMembers, setSelectedMembers] = useState<Set<string>>(new Set())
  const [roleChanges, setRoleChanges] = useState<Record<string, WorkspaceRole>>({})

  // Use controlled state if provided, otherwise use internal state
  const isOpen = open !== undefined ? open : dialogOpen
  const setIsOpen = onOpenChange || setDialogOpen

  // Fetch workspace and invite data
  const { workspace: workspaceDetails, isLoading: isLoadingWorkspace } = useWorkspace(workspace.slug)
  const { workspaceInvites, isLoading: isLoadingInvites } = useWorkspaceInvites(workspace.slug)

  const [isSearchFocused, setIsSearchFocused] = useState(false)

  // Member management hooks
  const {
    updateMemberRole,
    bulkRemoveMembers,
    isUpdatingRole,
    isBulkRemoving,
    isLoading: isMemberOperationLoading
  } = useWorkspaceMembers()

  // Handle member selection for removal
  const handleMemberSelect = useCallback((memberId: string, checked: boolean | 'indeterminate') => {
    const newSelected = new Set(selectedMembers)
    if (checked === true) {
      newSelected.add(memberId)
    } else {
      newSelected.delete(memberId)
    }
    setSelectedMembers(newSelected)
  }, [selectedMembers])

  // Handle role change with optimistic updates
  const handleRoleChange = useCallback(async (memberId: string, newRole: WorkspaceRole) => {
    try {
      await updateMemberRole({
        workspaceSlug: workspace.slug,
        memberId,
        role: newRole
      })

      // Update local state for immediate UI feedback
      setRoleChanges(prev => ({
        ...prev,
        [memberId]: newRole
      }))

      // Clear the local change after successful API call
      setTimeout(() => {
        setRoleChanges(prev => {
          const newState = { ...prev }
          delete newState[memberId]
          return newState
        })
      }, 1000)

    } catch (error) {
      console.error('Failed to update member role:', error)
      // Revert optimistic update on error
      setRoleChanges(prev => {
        const newState = { ...prev }
        delete newState[memberId]
        return newState
      })
    }
  }, [updateMemberRole, workspace.slug])

  // Handle member removal
  const handleRemoveMembers = useCallback(async () => {
    if (selectedMembers.size === 0) return

    try {
      await bulkRemoveMembers({
        workspaceSlug: workspace.slug,
        memberIds: Array.from(selectedMembers)
      })

      setSelectedMembers(new Set())
    } catch (error) {
      console.error('Failed to remove members:', error)
    }
  }, [bulkRemoveMembers, workspace.slug, selectedMembers])

  // Prepare table data
  const tableData = useMemo((): TableRow[] => {
    const rows: TableRow[] = []

    // Add current members
    if (workspaceDetails?.members) {
      workspaceDetails.members.forEach(member => {
        rows.push({
          id: member.id,
          type: 'member',
          name: member.user.name || member.user.email || 'Unknown User',
          email: member.user.email || 'No email',
          image: member.user.image,
          role: member.role,
          isCreator: member.userId === workspaceDetails.createdBy,
          joinedAt: new Date(member.joinedAt),
          status: 'active'
        })
      })
    }

    // Add pending invites
    if (workspaceInvites) {
      workspaceInvites.forEach(invite => {
        const isExpired = new Date(invite.expiresAt) < new Date()
        rows.push({
          id: invite.id,
          type: 'invite',
          name: invite.email,
          email: invite.email,
          role: invite.role,
          isCreator: false,
          joinedAt: new Date(invite.createdAt),
          status: isExpired ? 'expired' : 'pending',
          expiresAt: new Date(invite.expiresAt),
          invitedBy: invite.inviter?.name || invite.inviter?.email || null
        })
      })
    }

    // Sort to ensure creator appears first, then by join date
    return rows.sort((a, b) => {
      if (a.isCreator && !b.isCreator) return -1
      if (!a.isCreator && b.isCreator) return 1
      return a.joinedAt.getTime() - b.joinedAt.getTime()
    })
  }, [workspaceDetails, workspaceInvites])

  // Define table columns
  const columns = useMemo<ColumnDef<TableRow>[]>(
    () => [
      {
        id: 'user',
        accessorKey: 'name',
        header: 'User',
        cell: ({ row }) => {
          const data = row.original
          return (
            <div className="flex items-center gap-3">
              <motion.div
                whileHover={{
                  scale: 1.05,
                  transition: { duration: 0.2 }
                }}
              >
                {data.type === 'member' ? (
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={data.image || undefined} alt={data.name} />
                    <AvatarFallback className="text-xs">
                      {getInitials(data.name)}
                    </AvatarFallback>
                  </Avatar>
                ) : (
                  <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                  </div>
                )}
              </motion.div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-sm truncate">
                    {data.name}
                  </p>
                  {data.isCreator && (
                    <motion.div
                      animate={{
                        rotate: [0, 5, 0, -5, 0],
                        scale: [1, 1.1, 1]
                      }}
                      transition={{
                        duration: 3,
                        repeat: Infinity,
                        repeatDelay: 8
                      }}
                    >
                      <Crown className="h-4 w-4 text-amber-500" />
                    </motion.div>
                  )}
                </div>
                <p className="text-xs text-muted-foreground truncate">
                  {data.email}
                </p>
              </div>
            </div>
          )
        },
      },
      {
        id: 'role',
        accessorKey: 'role',
        header: 'Role',
        cell: ({ getValue, row }) => {
          const role = getValue() as WorkspaceRole
          const data = row.original
          const config = roleConfig[role]
          const Icon = config.icon
          const canManageRoles = canPerformAction(workspace.userRole, 'ADMIN' as WorkspaceRole)

          const isDisabled = !canManageRoles || data.isCreator || data.type === 'invite'

          return (
            <motion.div
              animate={{
                scale: roleChanges[data.id] ? [1, 1.05, 1] : 1,
                backgroundColor: roleChanges[data.id] ?
                  "oklch(var(--success) / 0.1)" : "transparent"
              }}
              transition={{ duration: 0.3 }}
              className="rounded-md"
            >
              <Select
                value={roleChanges[data.id] || role}
                onValueChange={(newRole: WorkspaceRole) => handleRoleChange(data.id, newRole)}
                disabled={isDisabled || isUpdatingRole}
              >
                <SelectTrigger className={`w-[110px] h-8 ${isDisabled ? 'opacity-60 cursor-not-allowed' : ''}`}>
                  <SelectValue>
                    <div className="flex items-center gap-1.5">
                      <Icon className="h-3 w-3" />
                      {roleConfig[roleChanges[data.id] || role].label}
                    </div>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(roleConfig).map(([roleKey, roleConf]) => {
                    const RoleIcon = roleConf.icon
                    return (
                      <SelectItem key={roleKey} value={roleKey}>
                        <div className="flex items-center gap-2">
                          <RoleIcon className="h-4 w-4" />
                          <div className="flex flex-col">
                            <span className="font-medium">{roleConf.label}</span>
                            <span className="text-xs text-muted-foreground">
                              {roleConf.description}
                            </span>
                          </div>
                        </div>
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </motion.div>
          )
        },
      },
      {
        id: 'status',
        accessorKey: 'status',
        header: 'Status',
        cell: ({ getValue }) => {
          const status = getValue() as 'active' | 'pending' | 'expired'

          if (status === 'active') {
            return (
              <Badge variant="outline" className="bg-success/10 text-success border-success">
                Active
              </Badge>
            )
          } else if (status === 'pending') {
            return (
              <motion.div
                animate={{
                  opacity: [1, 0.7, 1]
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity
                }}
              >
                <Badge variant="outline" className="bg-warning/50 text-foreground border-warning gap-1.5">
                  <Clock className="h-3 w-3" />
                  Pending
                </Badge>
              </motion.div>
            )
          } else {
            return (
              <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive">
                Expired
              </Badge>
            )
          }
        },
      },
      {
        id: 'joinedAt',
        accessorKey: 'joinedAt',
        header: 'Joined',
        cell: ({ getValue, row }) => {
          const date = getValue() as Date
          const rowData = row.original

          return (
            <div className="text-sm">
              <div>{format(date, 'MMM d, yyyy')}</div>
              <div className="text-xs text-muted-foreground">
                {rowData.type === 'invite' ? 'Invited' : 'Joined'} {format(date, 'h:mm a')}
              </div>
            </div>
          )
        },
      },
      {
        id: 'remove',
        header: 'Remove',
        cell: ({ row }) => {
          const rowData = row.original
          const canRemoveMembers = canPerformAction(workspace.userRole, 'ADMIN' as WorkspaceRole)

          if (rowData.isCreator || rowData.type === 'invite' || !canRemoveMembers) {
            return null
          }

          return (
            <div className="flex items-center justify-center">
              <motion.div
                animate={{
                  backgroundColor: selectedMembers.has(rowData.id) ?
                    "oklch(var(--destructive) / 0.05)" : "transparent"
                }}
                transition={{ duration: 0.2 }}
                className="rounded p-1"
              >
                <Checkbox
                  checked={selectedMembers.has(rowData.id)}
                  onCheckedChange={(checked) => handleMemberSelect(rowData.id, checked === true)}
                  aria-label={`Select ${rowData.name} for removal`}
                />
              </motion.div>
            </div>
          )
        },
      },
    ],
    [workspace.userRole, selectedMembers, roleChanges, handleMemberSelect, handleRoleChange, isUpdatingRole]
  )

  // Filter data based on active filters
  const filteredData = useMemo(() => {
    let filtered = tableData

    if (roleFilter !== 'all') {
      filtered = filtered.filter(row => row.role === roleFilter)
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(row => row.status === statusFilter)
    }

    return filtered
  }, [tableData, roleFilter, statusFilter])

  // Initialize table
  const table = useReactTable({
    data: filteredData,
    columns,
    state: {
      sorting,
      columnFilters,
      globalFilter,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const isLoading = isLoadingWorkspace || isLoadingInvites

  // Stats for summary (FIXED: 'read' -> 'READ')
  const stats = useMemo(() => {
    const members = tableData.filter(row => row.type === 'member')
    const pendingInvites = tableData.filter(row => row.type === 'invite' && row.status === 'pending')

    return {
      totalMembers: members.length,
      pendingInvites: pendingInvites.length,
      admins: tableData.filter(row => row.role === 'ADMIN').length,
      writers: tableData.filter(row => row.role === 'WRITE').length,
      readers: tableData.filter(row => row.role === 'READ').length, // FIXED: Now 'READ'
    }
  }, [tableData])

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {open === undefined && (
        <DialogTrigger asChild>
          {children || (
            <Button variant="ghost" size="sm">
              <Users className="h-4 w-4 mr-2" />
              View Members
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent className="max-w-4xl lg:min-w-3xl h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            {workspace.name} Members
          </DialogTitle>
          <DialogDescription>
            Manage workspace members and view pending invitations
          </DialogDescription>
        </DialogHeader>

        {/* Animated Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-muted/30 rounded-lg">
          <motion.div
            variants={statsVariants}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.1, duration: 0.3 }}
            className="text-center"
          >
            <div className="text-success">
              <AnimatedCounter value={stats.totalMembers} delay={0.3} />
            </div>
            <div className="text-xs text-muted-foreground">Active Members</div>
          </motion.div>
          <motion.div
            variants={statsVariants}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.2, duration: 0.3 }}
            className="text-center"
          >
            <div className="text-warning">
              <AnimatedCounter value={stats.pendingInvites} delay={0.4} />
            </div>
            <div className="text-xs text-muted-foreground">Pending Invites</div>
          </motion.div>
          <motion.div
            variants={statsVariants}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.3, duration: 0.3 }}
            className="text-center"
          >
            <div className="text-destructive">
              <AnimatedCounter value={stats.admins} delay={0.5} />
            </div>
            <div className="text-xs text-muted-foreground">Admins</div>
          </motion.div>
          <motion.div
            variants={statsVariants}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.4, duration: 0.3 }}
            className="text-center"
          >
            <div className="text-primary">
              <AnimatedCounter value={stats.readers + stats.writers} delay={0.6} />
            </div>
            <div className="text-xs text-muted-foreground">Contributors</div>
          </motion.div>
        </div>

        {/* Enhanced Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <motion.div
            className="flex-1"
            animate={{
              scale: isSearchFocused ? 1.02 : 1
            }}
            transition={{ duration: 0.2 }}
          >
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search members..."
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setIsSearchFocused(false)}
                className="pl-10"
              />
            </div>
          </motion.div>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              <SelectItem value="ADMIN">Admin</SelectItem>
              <SelectItem value="WRITE">Write</SelectItem>
              <SelectItem value="READ">Read</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Enhanced Table */}
        <div className="flex-1 overflow-auto border rounded-md relative">
          {/* Enhanced Loading Overlay */}
          <AnimatePresence>
            {(isUpdatingRole || isMemberOperationLoading) && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-background/60 backdrop-blur-sm flex items-center justify-center z-10 rounded-md"
              >
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                  className="flex items-center gap-2 bg-background p-4 rounded-lg shadow-lg border"
                >
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent"
                  />
                  <span className="text-sm text-muted-foreground">
                    {isUpdatingRole ? 'Updating role...' : 'Processing...'}
                  </span>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      className={header.column.getCanSort() ? 'cursor-pointer select-none' : ''}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                      {header.column.getIsSorted() === 'asc' && (
                        <span className="ml-2">↑</span>
                      )}
                      {header.column.getIsSorted() === 'desc' && (
                        <span className="ml-2">↓</span>
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <>
                  {/* Skeleton table rows */}
                  {[1, 2, 3, 4, 5].map((i) => (
                    <TableRow key={i}>
                      {/* User column */}
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Skeleton className="h-8 w-8 rounded-full" /> {/* Avatar */}
                          <div className="min-w-0 flex-1">
                            <Skeleton className="h-4 w-32 mb-1" /> {/* Name */}
                            <Skeleton className="h-3 w-48" /> {/* Email */}
                          </div>
                        </div>
                      </TableCell>
                      {/* Role column */}
                      <TableCell>
                        <Skeleton className="h-8 w-[110px]" /> {/* Role selector */}
                      </TableCell>
                      {/* Status column */}
                      <TableCell>
                        <Skeleton className="h-6 w-16" /> {/* Status badge */}
                      </TableCell>
                      {/* Joined column */}
                      <TableCell>
                        <div className="text-sm">
                          <Skeleton className="h-4 w-20 mb-1" /> {/* Date */}
                          <Skeleton className="h-3 w-16" /> {/* Time */}
                        </div>
                      </TableCell>
                      {/* Remove column */}
                      <TableCell>
                        <Skeleton className="h-8 w-8 rounded" /> {/* Remove button */}
                      </TableCell>
                    </TableRow>
                  ))}
                </>
              ) : table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row, index) => (
                  <motion.tr
                    key={row.id}
                    custom={index}
                    variants={tableRowVariants}
                    initial="hidden"
                    animate="visible"
                    className="border-b transition-colors hover:bg-muted/50"
                    data-state={row.getIsSelected() && "selected"}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ))}
                  </motion.tr>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-24 text-center">
                    No members found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Animated Footer with Remove Actions */}
        <AnimatePresence>
          {selectedMembers.size > 0 && (
            <motion.div
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="border-t bg-muted/30 p-4"
            >
              <motion.div
                initial={{ scale: 0.95 }}
                animate={{ scale: 1 }}
                className="flex items-center justify-between"
              >
                <motion.div
                  key={selectedMembers.size}
                  initial={{ scale: 1.1, color: "oklch(var(--destructive))" }}
                  animate={{ scale: 1, color: "oklch(var(--muted-foreground))" }}
                  className="text-sm"
                >
                  {selectedMembers.size} member{selectedMembers.size > 1 ? 's' : ''} selected for removal
                </motion.div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedMembers(new Set())}
                    disabled={isBulkRemoving}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleRemoveMembers}
                    disabled={isBulkRemoving}
                    className="gap-2"
                  >
                    {isBulkRemoving ? (
                      <>
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                          className="h-4 w-4 rounded-full border-2 border-current border-t-transparent"
                        />
                        Removing...
                      </>
                    ) : (
                      <>
                        <Trash2 className="h-4 w-4" />
                        Remove {selectedMembers.size > 1 ? 'Members' : 'Member'}
                      </>
                    )}
                  </Button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  )
}
