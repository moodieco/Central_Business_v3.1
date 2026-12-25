import * as React from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  change,
  invert = false,
  icon,
  children,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  change?: string | null;
  invert?: boolean;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const isNegative = typeof change === "string" && change.trim().startsWith("-");
  const isGood = invert ? isNegative : !isNegative;

  return (
    <Card className={cn("overflow-hidden glass-card-interactive glass-enter", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </CardDescription>
          {icon && (
            <div className="neu-inset flex h-9 w-9 items-center justify-center rounded-xl text-primary">
              {icon}
            </div>
          )}
        </div>
        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <CardTitle className="text-2xl font-bold tabular-nums tracking-tight text-foreground">
            {value}
          </CardTitle>
          {change && (
            <Badge
              variant={isGood ? "success" : "destructive"}
              className="tabular-nums"
            >
              {isNegative ? (
                <TrendingDown className="h-3 w-3" />
              ) : (
                <TrendingUp className="h-3 w-3" />
              )}
              {change}
            </Badge>
          )}
        </div>
      </CardHeader>
      {(hint || children) && (
        <CardFooter className="flex-col items-start gap-1.5 border-t border-white/40 dark:border-white/[0.06] bg-white/20 dark:bg-white/[0.02] py-2.5 text-xs">
          {children}
          {hint && <span className="text-muted-foreground">{hint}</span>}
        </CardFooter>
      )}
    </Card>
  );
}
