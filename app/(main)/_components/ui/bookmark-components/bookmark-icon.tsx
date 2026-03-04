// @/app/(main)/_components/ui/bookmark-components/bookmark-icon.tsx

"use client";

import { LucideIcon, Globe, FileText, Video, Image as ImageIcon, Music, Code, Database, Folder } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";

interface BookmarkIconProps {
  icon?: LucideIcon;
  type?: "link" | "document" | "video" | "image" | "audio" | "code" | "database" | "folder";
  className?: string;
  size?: "xs" | "sm" | "md" | "lg";
  faviconUrl?: string | null;
  fallbackToDefault?: boolean;
  stackCount?: number; // Number of bookmarks in stack (only show badge if > 1)
}

const iconMap = {
  link: Globe,
  document: FileText,
  video: Video,
  image: ImageIcon,
  audio: Music,
  code: Code,
  database: Database,
  folder: Folder,
};

const sizeMap = {
  xs: "h-3 w-3",
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-6 w-6",
};

const imageSizeMap = {
  xs: 12,
  sm: 16,
  md: 20,
  lg: 24,
};

export function BookmarkIcon({
  icon: CustomIcon,
  type = "link",
  className,
  size = "md",
  faviconUrl,
  fallbackToDefault = true,
  stackCount
}: BookmarkIconProps) {
  const [faviconError, setFaviconError] = useState(false);
  const Icon = CustomIcon || iconMap[type] || (fallbackToDefault ? Globe : null);
  const showFavicon = faviconUrl && !faviconError;

  return (
    <div className="relative">
      <motion.div
        whileHover={{
          scale: 1.1,
          rotate: 5,
          transition: {
            type: "spring",
            stiffness: 400,
            damping: 25
          }
        }}
        className={cn(
          "flex items-center justify-center rounded-md bg-muted p-2 transition-colors duration-200 hover:bg-muted/80",
          className
        )}
      >
        {showFavicon ? (
          <Image
            src={faviconUrl}
            alt="Site favicon"
            width={imageSizeMap[size]}
            height={imageSizeMap[size]}
            className={sizeMap[size]}
            onError={() => {
              setFaviconError(true);
            }}
            unoptimized // Don't optimize external favicons to avoid issues
          />
        ) : Icon ? (
          <Icon className={cn(
            "text-muted-foreground transition-colors duration-200",
            sizeMap[size]
          )} />
        ) : null}
      </motion.div>

      {/* Stack count badge */}
      {stackCount && stackCount > 1 && (
        <div className="absolute -bottom-1 -right-1 z-10">
          <Badge
            variant="secondary"
            className="bg-background/90 backdrop-blur-sm border text-xs font-medium min-w-[18px] h-4 flex items-center justify-center px-1"
          >
            {stackCount}
          </Badge>
        </div>
      )}
    </div>
  );
}
