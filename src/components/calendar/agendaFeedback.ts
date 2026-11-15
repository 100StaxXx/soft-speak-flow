import { format } from "date-fns";
import { toast } from "@/components/ui/sonner";

export function visibleQuestCard(id: string) {
  return Array.from(document.querySelectorAll<HTMLElement>("[data-agenda-quest-id]"))
    .find(card => card.dataset.agendaQuestId === id && card.getBoundingClientRect().height > 0);
}

export function revealQuestCard(id: string) {
  const card = visibleQuestCard(id);
  if (!card) return false;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  card.scrollIntoView?.({ block: "center", inline: "nearest", behavior: reduced ? "instant" : "smooth" });
  card.classList.remove("agenda-arrival");
  void card.offsetWidth;
  card.classList.add("agenda-arrival");
  return true;
}

export function confirmQuestMove(title: string, from: string, to: string, queued: boolean, undo?: () => void) {
  const clock = (value: string) => format(new Date(`2000-01-01T${value}`), "h:mm a");
  toast.success(`${title} moved`, {
    description: `${clock(from)} to ${clock(to)}${queued ? " · Saved on this device" : ""}`,
    action: undo ? { label: "Undo", onClick: undo } : undefined,
  });
}
