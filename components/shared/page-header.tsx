import * as React from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  children,
  className,
}: PageHeaderProps) {
  return (
    <div
      data-page-header
      className={cn(
        "flex flex-wrap items-start sm:items-center justify-between gap-x-6 gap-y-3 pb-4 sm:pb-6 border-b border-border mb-4 sm:mb-6",
        className
      )}
    >
      <div className="space-y-1 flex-1 basis-[18rem] min-w-[min(100%,18rem)]">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-foreground leading-snug">
          {title}
        </h1>
        {description && (
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{description}</p>
        )}
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 max-w-full [&>div]:flex-wrap">
          {children}
        </div>
      )}
    </div>
  );
}
