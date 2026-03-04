// @/lib/animations/sidebar-animations.ts

import { Variants } from 'framer-motion'

/**
 * Centralized animation variants for the sidebar
 * Extracted from sidebar.tsx for better maintainability
 */

// ============================================
// Container Animations
// ============================================

export const menuContainerVariants: Variants = {
  hidden: {
    opacity: 0 
  },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.05
    }
  }
}

// ============================================
// Item Animations
// ============================================

export const menuItemVariants: Variants = {
  hidden: {
    opacity: 0,
    x: -20,
    scale: 0.98
  },
  visible: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: {
      duration: 0.2,
      ease: [0.4, 0.0, 0.2, 1]
    }
  }
}

// ============================================
// Submenu Animations (Phase In/Out)
// ============================================

export const submenuContainerVariants = {
  hidden: {
    opacity: 0,
    height: 0,
    transition: {
      duration: 0.2,
      ease: [0.4, 0.0, 1, 1] as const
    }
  },
  visible: {
    opacity: 1,
    height: "auto",
    transition: {
      duration: 0.3,
      ease: [0.4, 0.0, 0.2, 1] as const,
      staggerChildren: 0.1,
      delayChildren: 0.05
    }
  }
}

export const submenuPhaseInVariants: Variants = {
  hidden: {
    height: 0,
    opacity: 0,
    transition: {
      duration: 0.25,
      staggerChildren: 0.08,
      staggerDirection: -1,
      when: "afterChildren"
    }
  },
  visible: {
    height: "auto",
    opacity: 1,
    transition: {
      duration: 0.15,
      staggerChildren: 0.05,
      when: "beforeChildren"
    }
  }
}

export const submenuPhaseInItemVariants: Variants = {
  hidden: {
    opacity: 0,
    x: -10,
    transition: {
      duration: 0.1
    }
  },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.15,
      ease: [0.4, 0.0, 0.2, 1]
    }
  }
}

export const submenuItemVariants: Variants = {
  hidden: {
    opacity: 0,
    y: -5
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.15,
      ease: [0.4, 0.0, 0.2, 1]
    }
  }
}

// ============================================
// State Effects (Error, Empty, Loading)
// ============================================

export const errorStateEffect = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    x: [0, -2, 2, -2, 2, 0] // Shake effect
  },
  transition: {
    opacity: { duration: 0.3 },
    y: { duration: 0.3 },
    x: { duration: 0.4, delay: 0.3 }
  }
}

export const emptyStateEffect = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { duration: 0.3 }
}

export const loadingPulseEffect = {
  animate: {
    opacity: [0.4, 0.8, 0.4],
  },
  transition: {
    duration: 1.5,
    repeat: Infinity,
  }
}

// ============================================
// Icon Hover Effects
// ============================================

export const iconHoverEffects = {
  wiggle: {
    scale: 1.1,
    rotate: [0, -5, 5, 0],
    transition: { duration: 0.3 }
  },
  rotate: {
    scale: 1.1,
    rotate: 10,
    transition: { duration: 0.2 }
  },
  scale: {
    scale: 1.1,
    transition: { duration: 0.2 }
  },
  none: {}
}

// ============================================
// Drag & Drop Animations
// ============================================

export const dragOverlayVariants = {
  initial: { scale: 1.02, opacity: 0.9 },
  animate: { scale: 1.05, opacity: 1 },
  transition: { duration: 0.2 }
}

export const dropZoneVariants = {
  inactive: {
    opacity: 0,
    height: 0
  },
  active: {
    opacity: 1,
    height: 'auto',
    transition: { duration: 0.2 }
  }
}

// ============================================
// Animation Configurations
// ============================================

export const sidebarAnimationConfig = {
  // Durations (in seconds)
  durations: {
    fast: 0.1,
    normal: 0.15,
    slow: 0.25,
    verySlow: 0.3
  },
  
  // Easing functions
  easing: {
    smooth: [0.4, 0.0, 0.2, 1] as const,
    spring: { type: "spring", stiffness: 200, damping: 20 } as const,
    bounce: { type: "spring", stiffness: 300, damping: 15 } as const
  },
  
  // Stagger delays
  stagger: {
    fast: 0.05,
    normal: 0.08,
    slow: 0.1
  },
  
  // Performance thresholds
  performance: {
    maxItemsBeforeVirtualization: 50,
    maxAnimatedItems: 20,
    debounceDelay: 150
  }
}

// ============================================
// Helper Functions
// ============================================

/**
 * Get animation variants based on data size for performance
 */
export function getOptimizedVariants(itemCount: number): Variants {
  const { maxAnimatedItems } = sidebarAnimationConfig.performance
  
  // Disable stagger for large lists
  if (itemCount > maxAnimatedItems) {
    return {
      hidden: { opacity: 0 },
      visible: { 
        opacity: 1,
        transition: { duration: 0.2 }
      }
    }
  }
  
  return menuItemVariants
}

/**
 * Check if animations should be disabled
 */
export function shouldDisableAnimations(
  itemCount: number,
  prefersReducedMotion: boolean
): boolean {
  return prefersReducedMotion || 
         itemCount > sidebarAnimationConfig.performance.maxItemsBeforeVirtualization
}
