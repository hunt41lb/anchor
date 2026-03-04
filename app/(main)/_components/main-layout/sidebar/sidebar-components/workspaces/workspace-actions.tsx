// @/app/(main)/_components/main-layout/sidebar/sidebar/workspaces/workspace-actions.tsx

"use client"

import { Plus, Archive } from "lucide-react"
import { Button } from "@/components/ui/button"
import { motion } from "framer-motion"
import { CreateWorkspaceDialog } from "@/app/(main)/_components/dialogs/workspaces/create-workspace-dialog"
import { ArchivedWorkspacesDialog } from "@/app/(main)/_components/dialogs/workspaces/archived-workspaces-dialog"

export function WorkspaceActions() {
  return (
    <motion.div
      className="flex items-center gap-1"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{
        duration: 0.2,
        delay: 0.1,
        ease: "easeOut"
      }}
    >
      {/* Archived Workspaces Button */}
      <ArchivedWorkspacesDialog>
        <motion.div
          whileHover={{
            scale: 1.1,
            transition: { duration: 0.15 }
          }}
          whileTap={{
            scale: 0.95,
            transition: { duration: 0.1 }
          }}
        >
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            title="View archived workspaces"
          >
            <motion.div
              whileHover={{
                rotate: 15,
                transition: { duration: 0.2, ease: "easeOut" }
              }}
            >
              <Archive className="h-3 w-3" />
            </motion.div>
            <span className="sr-only">View archived workspaces</span>
          </Button>
        </motion.div>
      </ArchivedWorkspacesDialog>

      {/* Create Workspace Button */}
      <CreateWorkspaceDialog>
        <motion.div
          whileHover={{
            scale: 1.1,
            transition: { duration: 0.15 }
          }}
          whileTap={{
            scale: 0.95,
            transition: { duration: 0.1 }
          }}
        >
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            title="Create workspace"
          >
            <motion.div
              whileHover={{
                rotate: 90,
                scale: 1.1,
                transition: { duration: 0.2, ease: "easeOut" }
              }}
              animate={{
                rotate: [0, 5, 0],
                transition: {
                  duration: 2,
                  repeat: Infinity,
                  repeatDelay: 3,
                  ease: "easeInOut"
                }
              }}
            >
              <Plus className="h-3 w-3" />
            </motion.div>
            <span className="sr-only">Create workspace</span>
          </Button>
        </motion.div>
      </CreateWorkspaceDialog>
    </motion.div>
  )
}
