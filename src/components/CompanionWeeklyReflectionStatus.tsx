import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CompanionStatAnalysis } from "@/shared/companionStatAnalysis";

interface Props {
  analysis: CompanionStatAnalysis;
  nextAvailableAt?: string | null;
  serverClockOffsetMs?: number;
  isGenerating?: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function CompanionWeeklyReflectionStatus({
  analysis, nextAvailableAt, serverClockOffsetMs = 0, isGenerating = false, isRefreshing, onRefresh,
}: Props) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 15_000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  // Server availability is authoritative; the fallback supports saved pre-rollout responses.
  const next = nextAvailableAt ? Date.parse(nextAvailableAt) : Date.parse(analysis.generatedAt) + 168 * 3_600_000;
  const remaining = Math.max(0, next - (now + serverClockOffsetMs));
  const minutes = Math.ceil(remaining / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const countdown = days > 0 ? `${days}d ${hours}h` : hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
  let availableLabel = "";
  try {
    availableLabel = new Intl.DateTimeFormat(undefined, {
      timeZone: analysis.timezone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
    }).format(new Date(next));
  } catch { /* Older reports can contain an unknown timezone. The countdown still works. */ }
  return (
    <section aria-label="Weekly analysis" className="mb-4 space-y-2 rounded-2xl border border-primary/20 bg-primary/5 p-3">
      <Button type="button" variant="outline" className="h-auto min-h-11 w-full whitespace-normal py-2" onClick={onRefresh}
        disabled={isRefreshing || isGenerating || remaining > 0}>
        <Sparkles className="h-4 w-4 shrink-0" />
        {isRefreshing || isGenerating ? "Reading your week…" : remaining > 0 ? `Next analysis in ${countdown}` : "Analyze this week"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        {remaining > 0 && availableLabel ? `Next: ${availableLabel}. ` : ""}One new card and reading every seven days.
      </p>
    </section>
  );
}
