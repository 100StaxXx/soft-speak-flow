import { AlertTriangle } from "lucide-react";

export function QuestOverlapIndicator({ count }: { count: number }) {
  if (count < 1) return null;
  const label = `Overlaps ${count} scheduled ${count === 1 ? "item" : "items"}`;
  return <span role="img" aria-label={label} title={label}
    className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-amber-200/10 px-1 py-0.5 text-[10px] font-semibold text-amber-200">
    <AlertTriangle className="h-3 w-3" aria-hidden="true" /><span aria-hidden="true">{count}</span>
  </span>;
}
