// @/components/auth/header.tsx

import { cn } from "@/lib/utils";
import Image from 'next/image';

interface HeaderProps {
  label: string;
};

export const Header = ({
  label,
}: HeaderProps) => {
  return (
    <div className="flex min-h-full flex-1 flex-col justify-center">
      <div className="mx-auto">
        <Image
          alt="Anchor"
          src="/full-logo-dark.png"
          className="mx-auto h-30 w-150"
          width="150"
          height="30"
          priority
        />
        <h2 className={cn(
          "mt-5 text-center text-2xl font-bold leading-9 tracking-tight text-secondary-foreground",
        )}>
          Sign In
        </h2>
      </div>
      <p className="text-center text-muted-foreground text-sm">
        {label}
      </p>
    </div>
  );
};
