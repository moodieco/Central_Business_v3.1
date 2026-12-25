import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-transparent text-sm font-medium whitespace-nowrap transition-all duration-200 ease-glass outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/45 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "neu-btn-primary bg-primary text-primary-foreground hover:bg-primary/95",
        outline:
          "neu-btn text-foreground hover:text-foreground",
        secondary:
          "neu-btn bg-secondary/80 text-secondary-foreground hover:bg-secondary/95",
        ghost:
          "text-muted-foreground hover:bg-white/40 dark:hover:bg-white/10 hover:text-foreground active:shadow-neu-inset active:scale-[0.98]",
        destructive:
          "bg-destructive/15 text-destructive border-destructive/30 backdrop-blur-sm shadow-neu-btn hover:bg-destructive/25 active:shadow-neu-btn-pressed active:translate-y-px",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-3.5",
        xs: "h-7 rounded-lg px-2 text-xs",
        sm: "h-8 rounded-lg px-2.5 text-xs",
        lg: "h-10 px-5 rounded-xl",
        icon: "h-9 w-9",
        "icon-sm": "h-8 w-8 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";

export { buttonVariants };
