import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "react";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "secondary" | "outline" | "success" | "warning";
}

function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        {
          "bg-indigo-100 text-indigo-800": variant === "default",
          "bg-slate-100 text-slate-800": variant === "secondary",
          "border border-slate-200 text-slate-700": variant === "outline",
          "bg-green-100 text-green-800": variant === "success",
          "bg-amber-100 text-amber-800": variant === "warning",
        },
        className
      )}
      {...props}
    />
  );
}

export { Badge };
