export interface MilestoneCredit {
  id: string;
  title: string;
  basis: "quest" | "ritual" | "minutes" | "helper" | "practice";
  amount: number | null;
  current_value: number | null;
  target_value: number | null;
}

export interface QuestCreditFields {
  completed?: boolean | null;
  session_outcome?: string | null;
  estimated_duration?: number | null;
  actual_time_spent?: number | null;
  agenda_milestone_credit?: MilestoneCredit[] | null;
}

function status(task: QuestCreditFields) {
  switch (task.session_outcome) {
    case "partial": {
      const minutes = task.actual_time_spent;
      if (minutes == null) return "Partially completed";
      return task.estimated_duration ? `${minutes} of ${task.estimated_duration} min recorded` : `${minutes} min recorded`;
    }
    case "dismissed": return "Unconfirmed";
    case "moved": return "Moved";
    case "skipped": return "Skipped";
    default: return "";
  }
}

function explanation(line: MilestoneCredit, task: QuestCreditFields) {
  const { basis, amount } = line;
  if (basis === "minutes") {
    if (amount === null) return "Your minutes were recorded. The original milestone credit is unknown.";
    if (amount != null && amount > 0) return `${amount} min credited from your check-in.`;
    return "This quest added 0 minutes to this target.";
  }
  if (basis === "helper") return "Preparation for this milestone. Completing it adds no direct credit.";
  if (basis === "practice") return "Practice for this milestone. The outcome needs separate confirmation.";
  if (amount === 1) return basis === "ritual" ? "1 session counted for the ritual completed on this day." : "1 session counted for completing this linked quest.";
  if (task.session_outcome === "partial") return "0 sessions credited. This target counts full sessions.";
  return "0 sessions credited. This target counts confirmed completions.";
}

function milestoneLines(task: QuestCreditFields) {
  if (!task.completed && (!task.session_outcome || task.session_outcome === "done")) return [];
  return task.agenda_milestone_credit ?? [];
}

// A narrow time slot still needs to show both the credited minutes and full-session count.
export function compactQuestCredit(task: QuestCreditFields) {
  const lines = milestoneLines(task);
  const minute = lines.find(line => line.basis === "minutes" && (line.amount ?? 0) > 0);
  const session = lines.find(line => line.basis === "quest" || line.basis === "ritual");
  if (task.session_outcome !== "partial" && !(minute && session?.amount)) return null;
  const parts = [];
  if (minute) parts.push(`+${minute.amount} min`);
  if (session) parts.push(session.amount === 1 ? "1 session" : "0 sessions");
  return parts.join(" · ") || status(task);
}

export function questCreditText(task: QuestCreditFields) {
  const outcome = status(task);
  const lines = milestoneLines(task);
  const minute = lines.find(line => line.basis === "minutes" && (line.amount ?? 0) > 0);
  const session = lines.find(line => line.basis === "quest" || line.basis === "ritual");
  const parts: string[] = [];
  if (outcome) parts.push(outcome);
  if (session && task.session_outcome === "partial") {
    parts.push(session.amount ? "1 full session" : "0 full sessions");
  }
  if (minute) parts.push(`+${minute.amount} min toward ${minute.title}`);
  if (session?.amount === 1 && task.session_outcome !== "partial") parts.push(`1 session toward ${session.title}`);
  else if (!minute && lines.length && !outcome) parts.push(`${lines[0].title} · ${explanation(lines[0],task)}`);
  else if (!minute && outcome && !session?.amount && ["dismissed","skipped","moved"].includes(task.session_outcome ?? "")) parts.push("No credit");
  return parts.join(" · ");
}

export function QuestCredit({task, detailed = false}: {task: QuestCreditFields; detailed?: boolean}) {
  const summary = questCreditText(task);
  const lines = milestoneLines(task);
  if (!summary && !lines.length) return null;
  if (!detailed) return <span className="block min-w-0 truncate text-[10px] leading-3 text-sky-100" title={summary}>{summary}</span>;
  return <section aria-label="Milestone credit" className="space-y-2 rounded-xl bg-white/5 p-3 text-sm">
    <h3 className="font-semibold">Milestone credit</h3>
    {status(task) && <p>{status(task)}</p>}
    {lines.map(line => <div key={line.id}>
      <p className="font-medium">{line.title}</p>
      <p>{explanation(line,task)}</p>
      {line.target_value != null && line.current_value != null && ["quest","ritual","minutes"].includes(line.basis) &&
        <p className="text-muted-foreground">{line.current_value} of {line.target_value} {line.basis === "minutes" ? "minutes" : "sessions"}</p>}
    </div>)}
    {!lines.length && <p>{task.agenda_milestone_credit == null ? "Milestone credit details are unavailable for this entry." : "No linked milestone received credit."}</p>}
  </section>;
}
