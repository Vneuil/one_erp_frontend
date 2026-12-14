"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.ComponentProps<"input">;

function Input({
  className,
  type,
  onChange,
  onFocus,
  onMouseUp,
  readOnly,
  disabled,
  ...props
}: React.ComponentProps<"input">) {
  const selectOnMouseUpRef = React.useRef(false);
  const isNumber = type === "number";

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    if (isNumber && !disabled && !readOnly && e.currentTarget.value === "0") {
      selectOnMouseUpRef.current = true;
      try {
        e.currentTarget.select();
      } catch {
        // ignore selection errors on unsupported input types
      }
    }
    onFocus?.(e);
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLInputElement>) => {
    if (selectOnMouseUpRef.current) {
      selectOnMouseUpRef.current = false;
      if (isNumber && !disabled && !readOnly && e.currentTarget.value === "0") {
        try {
          e.currentTarget.select();
        } catch {
          // ignore selection errors
        }
      }
    }
    onMouseUp?.(e);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isNumber) {
      const raw = e.target.value;
      const normalized = raw.replace(/^(-?)0+(?=\d)/, "$1");
      if (normalized !== raw) {
        e.target.value = normalized;
      }
    }
    onChange?.(e);
  };

  return (
    <input
      type={type}
      readOnly={readOnly}
      disabled={disabled}
      onFocus={handleFocus}
      onMouseUp={handleMouseUp}
      onChange={handleChange}
      className={cn(
        "flex h-10 w-full min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-base sm:text-sm text-foreground ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary disabled:cursor-not-allowed disabled:opacity-50 transition-colors shadow-xs",
        className
      )}
      {...props}
    />
  );
}

export { Input };
