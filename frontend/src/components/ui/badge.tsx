import * as React from "react";

import { cn } from "../../lib/utils";

export function Badge({
  className,
  tone = "neutral",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: "green" | "amber" | "red" | "neutral" }) {
  const tones = {
    green: "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    amber: "border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-300",
    red: "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-300",
    neutral: "border-border bg-muted text-muted-foreground"
  };

  return (
    <span
      className={cn("inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold", tones[tone], className)}
      {...props}
    />
  );
}
