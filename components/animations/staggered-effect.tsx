// @/components/animations/staggered-effect.tsx

"use client"

import { motion, AnimatePresence, Variants } from "framer-motion"
import { ReactNode } from "react"

interface StaggeredEffectProps {
  children: ReactNode[]
  isVisible?: boolean
  className?: string
  staggerDelay?: number
  duration?: number
  animationType?: "fade" | "slide" | "slideUp" | "scale"
}

const StaggeredEffect = ({
  children,
  isVisible = true,
  className = "",
  staggerDelay = 0.1,
  duration = 0.3,
  animationType = "slideUp"
}: StaggeredEffectProps) => {
  // Animation variants based on type
  const getVariants = (): Variants => {
    switch (animationType) {
      case "fade":
        return {
          hidden: {
            opacity: 0,
            transition: { duration }
          },
          visible: {
            opacity: 1,
            transition: { duration }
          },
          exit: {
            opacity: 0,
            transition: { duration }
          }
        }

      case "slide":
        return {
          hidden: {
            opacity: 0,
            x: -20,
            transition: { duration }
          },
          visible: {
            opacity: 1,
            x: 0,
            transition: { duration }
          },
          exit: {
            opacity: 0,
            x: -20,
            transition: { duration }
          }
        }

      case "scale":
        return {
          hidden: {
            opacity: 0,
            scale: 0.8,
            transition: { duration }
          },
          visible: {
            opacity: 1,
            scale: 1,
            transition: { duration }
          },
          exit: {
            opacity: 0,
            scale: 0.8,
            transition: { duration }
          }
        }

      case "slideUp":
      default:
        return {
          hidden: {
            opacity: 0,
            y: 20,
            transition: { duration }
          },
          visible: {
            opacity: 1,
            y: 0,
            transition: { duration }
          },
          exit: {
            opacity: 0,
            y: -10,
            transition: { duration }
          }
        }
    }
  }

  const containerVariants: Variants = {
    hidden: {
      transition: {
        staggerChildren: staggerDelay,
        staggerDirection: -1
      }
    },
    visible: {
      transition: {
        staggerChildren: staggerDelay,
        delayChildren: 0.1
      }
    },
    exit: {
      transition: {
        staggerChildren: staggerDelay / 2,
        staggerDirection: -1
      }
    }
  }

  const itemVariants = getVariants()

  return (
    <AnimatePresence mode="wait">
      {isVisible && (
        <motion.div
          initial="hidden"
          animate="visible"
          exit="exit"
          variants={containerVariants}
          className={className}
        >
          {children.map((child, index) => (
            <motion.div
              key={index}
              variants={itemVariants}
              layout
            >
              {child}
            </motion.div>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export { StaggeredEffect }
