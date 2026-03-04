// @/components/animations/expand-collapse-effect.tsx

"use client"

import { motion, AnimatePresence, Variants, Easing } from "framer-motion"
import { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface ExpandCollapseEffectProps {
  children: ReactNode
  isExpanded: boolean
  className?: string
  duration?: number
  ease?: Easing | Easing[]
  withOpacity?: boolean
  withScale?: boolean
  initialHeight?: number
  overflow?: "visible" | "hidden"
}

const ExpandCollapseEffect = ({
  children,
  isExpanded,
  className = "",
  duration = 0.15,
  ease = [0.4, 0.0, 0.2, 1],
  withOpacity = true,
  withScale = false,
  initialHeight = 0,
  overflow = "hidden"
}: ExpandCollapseEffectProps) => {
  
  const variants: Variants = {
    collapsed: {
      height: initialHeight,
      ...(withOpacity && { opacity: 0 }),
      ...(withScale && { scaleY: 0 }),
      transition: {
        duration,
        ease
      }
    },
    expanded: {
      height: "auto",
      ...(withOpacity && { opacity: 1 }),
      ...(withScale && { scaleY: 1 }),
      transition: {
        duration,
        ease
      }
    }
  }

  return (
    <AnimatePresence initial={false} mode="wait">
      {isExpanded && (
        <motion.div
          initial="collapsed"
          animate="expanded"
          exit="collapsed"
          variants={variants}
          className={cn(
            "w-full",
            overflow === "hidden" && "overflow-hidden",
            overflow === "visible" && "overflow-visible",
            withScale && "origin-top",
            className
          )}
          style={{
            // Prevent layout shift by setting initial height
            minHeight: initialHeight
          }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export { ExpandCollapseEffect }
export type { ExpandCollapseEffectProps }