"use client";

import * as React from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { MenuPicItem } from "@/lib/navigation-access";

interface MenuPicTooltipProps {
  title: string;
  pics: MenuPicItem[];
  loaded: boolean;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  children: React.ReactElement;
}

export function MenuPicTooltip({
  title,
  pics,
  loaded,
  side = "right",
  align = "start",
  children,
}: MenuPicTooltipProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side={side}
        align={align}
        sideOffset={10}
        collisionPadding={12}
        className="max-w-[240px] min-w-[160px] text-left"
      >
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-foreground border-b border-border/70 pb-1">
            {title}
          </div>
          {loaded && (
            <div className="space-y-0.5 text-[11px] leading-snug">
              <div className="font-semibold text-muted-foreground">PIC :</div>
              {pics.length > 0 ? (
                <ul className="max-h-52 overflow-y-auto space-y-0.5 pr-1 text-foreground">
                  {pics.map((pic) => (
                    <li key={pic.id} className="truncate">
                      {pic.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-muted-foreground">-</div>
              )}
            </div>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
