import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type StepDef = {
  id: string;
  title: string;
  short: string;
};

type Props = {
  steps: StepDef[];
  current: number;
  onSelect?: (index: number) => void;
  furthest: number;
};

export function Stepper({ steps, current, onSelect, furthest }: Props) {
  return (
    <ol className="flex w-full items-stretch overflow-x-auto rounded-xl border border-border/60 bg-card p-2 shadow-sm">
      {steps.map((s, i) => {
        const done = i < current || i < furthest;
        const active = i === current;
        const reachable = i <= furthest;
        return (
          <li key={s.id} className="flex flex-1 items-center gap-2 min-w-0">
            <button
              type="button"
              disabled={!reachable}
              onClick={() => reachable && onSelect?.(i)}
              data-testid={`button-step-${s.id}`}
              className={cn(
                "group flex w-full min-w-[110px] items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors",
                active
                  ? "bg-primary/10 ring-1 ring-primary/40"
                  : reachable
                    ? "hover-elevate"
                    : "opacity-50 cursor-not-allowed",
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : done
                      ? "border-primary/60 bg-primary/15 text-primary"
                      : "border-border bg-secondary text-muted-foreground",
                )}
              >
                {done && !active ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  Step {i + 1}
                </div>
                <div
                  className={cn(
                    "truncate text-sm font-medium",
                    active ? "text-foreground" : "text-foreground/80",
                  )}
                >
                  {s.short}
                </div>
              </div>
            </button>
            {i < steps.length - 1 && (
              <div
                className={cn(
                  "h-px w-6 shrink-0 bg-border",
                  done && "bg-primary/50",
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
