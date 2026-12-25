import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm transition-all duration-200 ease-glass whitespace-nowrap",
  {
    variants: {
      variant: {
        default:
          "border-white/30 bg-primary text-primary-foreground shadow-sm",
        secondary:
          "border-white/50 dark:border-white/10 bg-secondary/75 text-secondary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:shadow-none",
        outline:
          "border-white/60 dark:border-white/15 bg-white/45 dark:bg-white/5 text-foreground",
        destructive:
          "border-destructive/30 bg-destructive/12 text-destructive",
        success:
          "border-success/30 bg-success/12 text-success",
        warning:
          "border-warning/35 bg-warning/14 text-amber-800 dark:text-amber-300",
        info:
          "border-info/30 bg-info/12 text-info",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { badgeVariants };
