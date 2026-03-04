// @/app/(main)/_components/main-layout/sidebar/sidebar-components/workspaces/workspace-skeleton.tsx

"use client"

import { SidebarMenu, SidebarMenuItem, SidebarMenuButton } from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { motion } from "framer-motion"

// Staggered entrance animation (matches real WorkspaceList)
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1, // Slightly slower stagger for loading feel
      delayChildren: 0.05
    }
  }
}

const itemVariants = {
  hidden: {
    opacity: 0,
    x: -15,
    scale: 0.98
  },
  visible: {
    opacity: 1,
    x: 0,
    scale: 1
  }
}

// Skeleton widths for more realistic loading appearance
const skeletonWidths = ["w-20", "w-24", "w-16"] // Varies skeleton text widths

export function WorkspaceSkeleton() {
  return (
    <SidebarMenu>
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Show 3 skeleton items while loading */}
        {Array.from({ length: 3 }).map((_, index) => (
          <motion.div
            key={index}
            variants={itemVariants}
            transition={{
              duration: 0.4,
              delay: index * 0.05
            }}
          >
            <SidebarMenuItem>
              <SidebarMenuButton className="cursor-default">
                {/* Icon skeleton with subtle pulse */}
                <motion.div
                  animate={{
                    opacity: [0.4, 0.8, 0.4],
                  }}
                  transition={{
                    duration: 1.5,
                    repeat: Infinity,
                    delay: index * 0.2, // Stagger the shimmer effect
                  }}
                >
                  <Skeleton className="h-4 w-4 rounded" />
                </motion.div>

                {/* Text skeleton with shimmer and varied widths */}
                <motion.div
                  className={`h-4 ${skeletonWidths[index]}`}
                  animate={{
                    opacity: [0.4, 0.8, 0.4],
                  }}
                  transition={{
                    duration: 1.5,
                    repeat: Infinity,
                    delay: index * 0.2 + 0.1, // Slight offset from icon
                  }}
                >
                  <Skeleton className="h-full w-full" />
                </motion.div>

                {/* Subtle breathing effect for the whole item */}
                <motion.div
                  className="absolute inset-0 pointer-events-none"
                  animate={{
                    scale: [1, 1.005, 1],
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    delay: index * 0.3,
                  }}
                />
              </SidebarMenuButton>
            </SidebarMenuItem>
          </motion.div>
        ))}
      </motion.div>
    </SidebarMenu>
  )
}
