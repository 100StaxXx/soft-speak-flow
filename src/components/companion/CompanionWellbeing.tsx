import { useId, useState } from "react";
import "./companionWellbeing.css";
import { dailyWellbeingSuggestions } from "@/shared/dailyWellbeingSuggestions";
import { Brain, Heart, Leaf, Check, Loader2, X } from "lucide-react";
import { safeLocalStorage } from "@/utils/storage";
import { useAuth } from "@/hooks/useAuth";
import { useWellbeingCheckIns } from "@/hooks/useWellbeingCheckIns";
import { getCurrentVisualStageBoundaryLevel } from "@/config/progression";
import { WELLBEING_CATEGORIES, WELLBEING_OPTIONS, type WellbeingCategory } from "@/shared/companionWellbeing";

interface Props {
  companionId: string;
  currentStage: number;
  sourceImageUrl: string;
  isVisible: boolean;
}
type ActivityChoices = { day: string; titles: Partial<Record<WellbeingCategory, string>> };
const readChoices = (key: string, day: string): ActivityChoices => {
  try {
    const saved = JSON.parse(safeLocalStorage.getItem(key) ?? "null");
    if (saved?.day === day && saved.titles && typeof saved.titles === "object") {
      return { day, titles: Object.fromEntries(WELLBEING_CATEGORIES.flatMap(category =>
        WELLBEING_OPTIONS[category].suggestions.some(idea => idea.title === saved.titles[category])
          ? [[category, saved.titles[category]]] : [])) };
    }
  } catch { /* A damaged local hint must never prevent a daily check-off. */ }
  return { day, titles: {} };
};
const icons = { mind: Brain, body: Heart, soul: Leaf };

export function CompanionWellbeing(props: Props) {
  const { user } = useAuth();
  if (!user || getCurrentVisualStageBoundaryLevel(props.currentStage) < 1) return null;
  return <WellbeingCheckOffs key={`${user.id}:${props.companionId}`} isVisible={props.isVisible} userId={user.id} />;
}

function WellbeingCheckOffs({ isVisible, userId }: { isVisible: boolean; userId: string }) {
  const { checked, pending, errors, toggle, loading, loadError, retry, day } = useWellbeingCheckIns();
  const choiceKey = `cosmiq-care-choices:${userId}`;
  const [choices, setChoices] = useState(() => readChoices(choiceKey, day));
  const [selected, setSelected] = useState<WellbeingCategory | null>(null);
  const panelId = useId();
  const option = selected ? WELLBEING_OPTIONS[selected] : null;
  // Profile timezone may arrive after mounting; restore that day's local selection too.
  const currentChoices = choices.day === day ? choices : readChoices(choiceKey, day);
  const dailyIdeas = selected ? dailyWellbeingSuggestions(selected, day, userId) : [];
  // Preserve a completed choice from the previous app version for the rest of today.
  const completedIdea = selected && checked[selected]
    ? option?.suggestions.find(idea => idea.title === currentChoices.titles[selected]) : undefined;
  const ideas = completedIdea && !dailyIdeas.some(idea => idea.title === completedIdea.title)
    ? [...dailyIdeas.slice(0, 2), completedIdea] : dailyIdeas;
  return (
    <section aria-label="Mind Body Soul" className="mt-4 w-full max-w-md text-sm">
      <div className="flex items-center justify-center gap-1" aria-label="Choose a moment">
        {WELLBEING_CATEGORIES.map(category => {
          const Icon = icons[category];
          const label = WELLBEING_OPTIONS[category].label;
          return <button key={category} type="button" aria-label={label}
            aria-pressed={selected === category} aria-expanded={selected === category}
            aria-controls={selected === category ? panelId : undefined}
            disabled={!isVisible} onClick={() => setSelected(old => old === category ? null : category)}
            className={`inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:px-4 ${selected === category ? "bg-white/10 text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
            {checked[category] && <Check className="h-3 w-3" aria-hidden="true" />}
          </button>;
        })}
      </div>
      {selected && option && <div id={panelId} className="mt-2 rounded-2xl bg-black/20 p-4" aria-label={`${option.label} activities`}>
        <div className="flex items-start gap-2">
          <p className="flex-1 text-muted-foreground">{option.description} Only if it feels right.</p>
          <button type="button" aria-label="Close ideas" disabled={!isVisible} onClick={() => setSelected(null)}
            className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <ul className="mt-2 space-y-1">
          {ideas.map(idea => {
            const completed = !!checked[selected] && !pending[selected] && currentChoices.titles[selected] === idea.title;
            return <li key={idea.title}>
            <button type="button" aria-label={`${completed ? "Completed" : "Check off"}: ${idea.title}`}
              disabled={!isVisible || loading || loadError || pending[selected] || checked[selected]}
              onClick={() => {
                const next = { day, titles: { ...currentChoices.titles, [selected]: idea.title } };
                setChoices(next);
                safeLocalStorage.setItem(choiceKey, JSON.stringify(next));
                void toggle(selected);
              }}
              className="min-h-11 w-full rounded-lg py-2 text-left hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-default">
              <span className="block"><span className={completed ? "wellbeing-activity-title line-through text-muted-foreground" : "wellbeing-activity-title"}>{idea.title}</span></span>
              <span className="block text-xs text-muted-foreground">{idea.minutes} min{completed ? " · Completed" : !checked[selected] ? " · Check off" : ""}</span>
            </button>
          </li>;
          })}
        </ul>
        {loadError && <p role="alert" className="mt-2">Couldn't load today's check-offs. <button type="button" disabled={!isVisible} className="min-h-11 underline" onClick={() => void retry()}>Retry</button></p>}
        {errors[selected] && <p role="alert" className="mt-2 text-rose-200">{errors[selected]}</p>}
        {pending[selected] ? <p role="status" className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />Saving check-off…</p> : checked[selected] && <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <p role="status">{option.label} completed for today</p>
          <button type="button" aria-label={`Undo ${option.label} check-off`} disabled={!isVisible || loading || loadError}
            onClick={() => void toggle(selected)} className="min-h-11 rounded-lg px-2 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Undo</button>
        </div>}
      </div>}
    </section>
  );
}
