"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus, ChevronDown } from "lucide-react";
import { formatPercent } from "./formatMetric";

interface MetricCardProps {
  title: string;
  value: string;
  /** null when not computable, undefined while loading. */
  change?: number | null;
  changeLabel?: string;
  icon?: React.ReactNode;
  isLoading?: boolean;
  actionLabel?: string;
  expanded?: boolean;
}

const trendIcon = (change?: number | null) => {
  if (change === undefined || change === null || change === 0)
    return <Minus className="h-3 w-3" />;
  return change > 0 ? (
    <TrendingUp className="h-3 w-3" />
  ) : (
    <TrendingDown className="h-3 w-3" />
  );
};

const trendColor = (change?: number | null) => {
  if (change === undefined || change === null || change === 0)
    return "text-muted-foreground";
  return change > 0 ? "text-success" : "text-destructive";
};

export function MetricCard({
  title,
  value,
  change,
  changeLabel,
  icon,
  isLoading = false,
  actionLabel,
  expanded = false,
}: MetricCardProps) {
  return (
    <Card
      className={cn(
        "bg-card border-border",
        actionLabel &&
          "cursor-pointer transition-colors group-hover:border-primary/60",
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between p-4 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        {actionLabel ? (
          <ChevronDown
            aria-hidden
            className={cn(
              "h-4 w-4 text-muted-foreground transition-all group-hover:text-primary",
              expanded && "rotate-180 text-primary",
            )}
          />
        ) : (
          icon && <div className="text-primary">{icon}</div>
        )}
      </CardHeader>
      <CardContent className="p-4 pt-0">
        {isLoading ? (
          <div className="h-8 w-24 animate-pulse rounded bg-muted" />
        ) : (
          <div className="text-2xl font-normal tracking-tight tabular-nums">{value}</div>
        )}
        {(change !== undefined || changeLabel) && !isLoading && (
          <div
            className={cn(
              "flex items-center gap-1 text-xs mt-1",
              trendColor(change),
            )}
          >
            {trendIcon(change)}
            <span>
              {change !== undefined &&
                change !== null &&
                formatPercent(change)}
              {changeLabel && ` ${changeLabel}`}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
