import { cn } from "@/lib/utils";
import type { ApplicationStatus } from "@/db/schema";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/applications/status";

const tones = {
  neutral: "bg-paper text-ink-soft border-line",
  info: "bg-brand-tint text-brand-strong border-transparent",
  good: "bg-good-tint text-good border-transparent",
  warn: "bg-marigold-tint text-[#8a5a00] border-transparent",
  bad: "bg-bad-tint text-bad border-transparent",
} as const;

export function Badge({ tone = "neutral", className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof tones }) {
  return (
    <span
      className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap", tones[tone], className)}
      {...props}
    />
  );
}

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;
}

/** Match score as a compact meter: the number is the point, the bar is a glance cue. */
export function MatchScore({ score, size = "md" }: { score: number; size?: "md" | "lg" }) {
  const color = score >= 85 ? "bg-good" : score >= 70 ? "bg-brand" : "bg-ink-faint";
  return (
    <div className={cn("flex items-center gap-2", size === "lg" && "gap-3")} aria-label={`Match score ${score} percent`}>
      <span className={cn("font-semibold tabular-nums text-ink", size === "lg" ? "text-3xl tracking-tight" : "text-sm")}>{score}%</span>
      <span className={cn("relative overflow-hidden rounded-full bg-line", size === "lg" ? "h-2 w-24" : "h-1.5 w-14")}>
        <span className={cn("absolute inset-y-0 left-0 rounded-full", color)} style={{ width: `${score}%` }} />
      </span>
    </div>
  );
}
