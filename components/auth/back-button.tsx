// @/components/auth/back-button.tsx

"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";

interface BackButtonProps {
  href: string;
  label: string;
  className?: string;
};

export const BackButton = ({
  href,
  label,
  className = "",
}: BackButtonProps) => {
  return (
    <Button
      variant="ghost"
      className={`font-normal w-full ${className}`}
      size="sm"
      asChild
    >
      <Link href={href}>
        {label}
      </Link>
    </Button>
  );
};
