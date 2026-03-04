// @/app/(main)/workspaces/[workspaceSlug]/tags/[...tagSlug]/page.tsx

"use client";

import { notFound, useParams } from 'next/navigation';
import { useState, useEffect } from 'react';
import { useTagByPath } from '@/hooks/core/tags';
import { BookmarkGrid } from '@/app/(main)/workspaces/[workspaceSlug]/_components/bookmark-grid'
import { ViewPreferencesProvider } from '@/app/(main)/_components/main-layout/providers/view-preferences-provider';
import { Skeleton } from '@/components/ui/skeleton';
import { CreateBookmarkDialog } from '@/app/(main)/_components/dialogs/bookmarks/create-bookmark-dialog';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import type { TransformedTag } from '@/utils/api/tags/client-types';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
interface TagPageProps {}

function TagContent({
  tag,
  workspaceSlug,
  breadcrumbs,
  tagPath
}: {
  tag: TransformedTag;
  tagPath: string[];
  workspaceSlug: string;
  breadcrumbs: Array<{ id: string; name: string; slug: string }>;
}) {
  // For hierarchical paths, we need different filtering logic:
  // - If viewing a single tag (e.g., /docker), show bookmarks with that tag
  // - If viewing a hierarchical path (e.g., /docker/documentation),
  //   show bookmarks that have ALL tags in the path
  const tagIds = tagPath.length > 1
    ? breadcrumbs.map(b => b.id) // Multiple tags: require ALL of them (AND logic)
    : [tag.id]; // Single tag: just filter by that one tag

  const title = breadcrumbs.map(b => b.name).join(' > ');

  return (
    <BookmarkGrid
      title={title}
      tagIds={tagIds}
      showSettings={true}
      disableGrouping={true}
      headerExtra={
        <CreateBookmarkDialog workspaceSlug={workspaceSlug}>
          <Button>
            <Plus className="h-4 w-4" />
            Create Bookmark
          </Button>
        </CreateBookmarkDialog>
      }
    />
  );
}

function TagSkeleton() {
  return (
    <div className="p-2">
      <div className="flex justify-between items-center mb-6">
        <div>
          <Skeleton className="h-9 w-48 mb-2" />
          <Skeleton className="h-5 w-64" />
        </div>
        <Skeleton className="h-10 w-10 rounded" />
      </div>
      <div className="grid grid-cols-1 min-[500px]:grid-cols-2 min-[900px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-3">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <Skeleton key={i} className="h-32 w-full rounded-lg" />
        ))}
      </div>
    </div>
  );
}

function TagPageContent() {
  const params = useParams();
  const workspaceSlug = params.workspaceSlug as string;

  // State to control skeleton visibility with delay
  const [showSkeleton, setShowSkeleton] = useState(false);

  // Handle both single string and array cases for tagSlug
  let tagSlug: string[] | null = null;
  if (typeof params.tagSlug === 'string') {
    tagSlug = [params.tagSlug];
  } else if (Array.isArray(params.tagSlug)) {
    tagSlug = params.tagSlug;
  }

  // Call hook unconditionally with fallback value
  const { data, isLoading, isError } = useTagByPath(
    workspaceSlug,
    tagSlug || ['']  // Provide fallback to ensure hook is always called
  );
  const tag = data?.tag;
  const breadcrumbs = data?.breadcrumbs;

  // Delay showing skeleton to allow transitions to complete
  useEffect(() => {
    let timer: NodeJS.Timeout;

    if (isLoading) {
      // Delay skeleton appearance to allow page transition to complete
      timer = setTimeout(() => {
        setShowSkeleton(true);
      }, 600); // Wait for transitions to complete (500ms + buffer)
    } else {
      // Hide skeleton immediately when loading completes
      setShowSkeleton(false);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isLoading]);

  // Validate after hook calls
  if (!tagSlug || tagSlug.length === 0 || tagSlug.length > 3) {
    notFound();
  }

  // Only show skeleton after delay to prevent flash during transitions
  if (isLoading && showSkeleton) {
    return <TagSkeleton />;
  }

  // While loading but before showing skeleton, render nothing to allow transitions
  if (isLoading) {
    return null;
  }

  if (isError || !tag || !breadcrumbs) {
    notFound();
  }

  return (
    <TagContent
      tag={tag}
      tagPath={tagSlug}
      workspaceSlug={workspaceSlug}
      breadcrumbs={breadcrumbs}
    />
  );
}

export default function TagPage({}: TagPageProps) {
  return (
    <ViewPreferencesProvider>
      <TagPageContent />
    </ViewPreferencesProvider>
  );
}
