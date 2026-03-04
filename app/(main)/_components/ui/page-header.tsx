// @/app/(main)/_components/ui/page-header.tsx

"use client"

import { ReactNode } from 'react'
import { House, Settings, Tag, Bookmark, Folder, Sparkles } from 'lucide-react'
import { MotionEffect } from '@/components/animations/motion-effect'
import '@/app/styles/layout/header.css'

interface PageHeaderProps {
  /**
   * The type of page - determines which icon to show
   */
  pageType: 'dashboard' | 'settings' | 'auto-tagging' | 'bookmarks' | 'workspace' | 'tag'

  /**
   * The main title of the page
   */
  title: string

  /**
   * Optional subtitle below the title
   */
  subtitle?: string

  /**
   * Optional custom icon to override the default pageType icon
   */
  customIcon?: ReactNode

  /**
   * Actions to display on the right side of the header
   * e.g., SettingsDropdown, CreateBookmark button, WorkspaceSelector
   */
  actions?: ReactNode

  /**
   * Additional className for custom styling
   */
  className?: string
}

const pageIcons = {
  dashboard: House,
  settings: Settings,
  'auto-tagging': Sparkles,
  bookmarks: Bookmark,
  workspace: Folder,
  tag: Tag
}

export function PageHeader({
  pageType,
  title,
  subtitle,
  customIcon,
  actions,
  className = ""
}: PageHeaderProps) {
  const Icon = pageIcons[pageType]

  return (
    <div className={`flex justify-between items-center mb-6 ${className}`}>
      {/* Title section with left-to-right animation */}
      <MotionEffect
        fade
        blur="10px"
        slide={{
          direction: 'right',
          offset: 30
        }}
        transition={{
          duration: 0.5,
          ease: 'easeInOut',
        }}
        inView
      >
        <div>
          {/* Title with icon */}
          <div className="flex items-center gap-3">
            {customIcon ? (
              customIcon
            ) : (
              Icon && <Icon className="page-header-icon" />
            )}
            <h1 className="page-header">{title}</h1>
          </div>

          {/* Optional subtitle */}
          {subtitle && (
            <p className="page-subtitle">{subtitle}</p>
          )}
        </div>
      </MotionEffect>

      {/* Right side actions with delayed animation */}
      {actions && (
        <MotionEffect
          fade
          blur="10px"
          slide={{
            direction: 'right',
            offset: 30
          }}
          transition={{
            duration: 0.5,
            ease: 'easeInOut',
          }}
          delay={0.2}
          inView
        >
          <div className="page-header-actions">
            {actions}
          </div>
        </MotionEffect>
      )}
    </div>
  )
}
