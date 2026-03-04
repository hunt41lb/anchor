// @/app/(main)/dashboard/_components/tag-collections/tag-collection-selector.tsx

"use client"

import React from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TagCollectionButton } from './tag-collection-button'
import { TagSelectionDialog } from '@/app/(main)/_components/dialogs/collections/tag-selection-dialog'
import type { DashboardCollectionListItem } from '@/hooks/core/dashboard-collections'
import { MotionEffect } from '@/components/animations/motion-effect'

export interface TagCollection {
  id: string
  name: string
  workspaceSlug?: string
  tagIds?: string[]
  color?: string | null
  icon?: string | null
  isDeletable?: boolean
}

interface TagCollectionSelectorProps {
  collections: TagCollection[]
  realCollections: DashboardCollectionListItem[]
  activeCollectionId: string
  onCollectionSelect: (collectionId: string) => void
  onCollectionRemove: (collectionId: string) => void
  onCollectionConfigure: () => void
  onAddCollection?: () => void
  onDeleteCollection?: (collectionId: string) => Promise<void>
}

export function TagCollectionSelector({
  collections,
  realCollections,
  activeCollectionId,
  onCollectionSelect,
  onCollectionRemove,
  onCollectionConfigure,
  onAddCollection,
  onDeleteCollection
}: TagCollectionSelectorProps) {
  return (
    <MotionEffect
      fade
      slide={{ direction: 'up', offset: 20 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      inView
      className="flex items-center justify-between mb-4"
    >
      <div className="flex items-center gap-2">
        {collections.map((collection, index) => {
          const realCollection = realCollections.find(rc => rc.id === collection.id)
          return (
            <MotionEffect
              key={collection.id}
              slide={{ direction: 'up', offset: 25 }}
              fade
              zoom={{ initialScale: 0.9, scale: 1 }}
              delay={0.1 + index * 0.05}
              inView
              transition={{
                type: 'spring',
                stiffness: 350,
                damping: 20
              }}
            >
              <TagCollectionButton
                collection={collection}
                realCollection={realCollection}
                isActive={activeCollectionId === collection.id}
                onSelect={() => onCollectionSelect(collection.id)}
                onRemove={() => onCollectionRemove(collection.id)}
                onConfigure={() => onCollectionConfigure()}
                onDeleteCollection={onDeleteCollection}
              />
            </MotionEffect>
          )
        })}
      </div>

      <MotionEffect
        slide={{ direction: 'up', offset: 20 }}
        fade
        zoom={{ initialScale: 0.95, scale: 1 }}
        delay={0.2}
        inView
        transition={{
          type: 'spring',
          stiffness: 300,
          damping: 20
        }}
      >
        <TagSelectionDialog onSuccess={onAddCollection}>
          <Button
            variant="outline"
            size="sm"
            className="h-9 hover:scale-105 transition-transform duration-200"
          >
            <Plus className="h-4 w-4 mr-1" />
            Add Collection
          </Button>
        </TagSelectionDialog>
      </MotionEffect>
    </MotionEffect>
  )
}
