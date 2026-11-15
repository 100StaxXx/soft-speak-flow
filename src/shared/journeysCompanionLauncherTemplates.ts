import { safeLocalStorage } from "@/utils/storage";
import {
  COMPANION_PLANNER_SURFACE_ACTIONS,
  type CompanionPlannerSurfaceAction,
} from "@/shared/companionPlannerSurfaceActions";
import type { CompanionPlannerLaunchTarget, CompanionPlannerStarterIntent } from "@/types/companionPlanner";

type JourneysCompanionLauncherSurfaceActionId =
  | "plan-day"
  | "upcoming"
  | "goal";

export interface JourneysCompanionLauncherTemplate {
  id:
    | "free-talk"
    | "quest"
    | JourneysCompanionLauncherSurfaceActionId;
  label: string;
  message: string;
  target: CompanionPlannerLaunchTarget;
  starterIntent: CompanionPlannerStarterIntent;
}

export const FREE_TALK_GREETINGS = [
  "Hello!", "Hi!", "Hey!", "Hola!", "What’s up?", "Hi there!",
  "Hey there!", "Howdy!", "Ahoy!", "Hey, friend!", "Hello there!", "Hiya!",
  "Good to see you!", "How’s it going?", "Hey, pal!", "Greetings!",
  "What’s new?", "Hello, friend!", "How goes it?", "Hey, hey!",
  "Bonjour!", "Ciao!", "Aloha!", "Halló!",
];

const recentByUser = new Map<string, string[]>();

const JOURNEYS_LAUNCHER_ACTION_IDS = [
  "plan-day",
  "upcoming",
  "goal",
] as const satisfies readonly JourneysCompanionLauncherSurfaceActionId[];

const JOURNEYS_LAUNCHER_ACTION_ID_SET = new Set<CompanionPlannerSurfaceAction["id"]>(
  JOURNEYS_LAUNCHER_ACTION_IDS,
);

const QUEST_LAUNCHER_TEMPLATE: JourneysCompanionLauncherTemplate = {
  id: "quest",
  label: "Quest?",
  message: "New Quest",
  target: "auto",
  starterIntent: "general",
};

const isJourneysCompanionLauncherAction = (
  action: CompanionPlannerSurfaceAction,
): action is CompanionPlannerSurfaceAction & { id: JourneysCompanionLauncherSurfaceActionId } =>
  JOURNEYS_LAUNCHER_ACTION_ID_SET.has(action.id);

export const getJourneysCompanionLauncherGreeting = ({
  userId = null,
}: { userId?: string | null } = {}) => {
  const key = `agenda-talk-greetings:${userId ?? "anonymous"}`;
  let recent = recentByUser.get(key) ?? [];
  if (!recentByUser.has(key)) {
    try {
      const saved: unknown = JSON.parse(safeLocalStorage.getItem(key) ?? "[]");
      if (Array.isArray(saved)) recent = saved.filter(text => FREE_TALK_GREETINGS.includes(text));
    } catch { /* Start a fresh round if the stored greetings cannot be read. */ }
  }
  let choices = FREE_TALK_GREETINGS.filter(text => !recent.includes(text));
  if (!choices.length) {
    choices = FREE_TALK_GREETINGS.filter(text => text !== recent.at(-1));
    recent = [];
  }
  const greeting = choices[Math.floor(Math.random() * choices.length)];
  const updated = [...recent, greeting];
  recentByUser.set(key, updated);
  safeLocalStorage.setItem(key, JSON.stringify(updated));
  return greeting;
};

export const getJourneysCompanionLauncherTemplates = (
  { userId }: { userId?: string | null; date?: Date } = {},
): JourneysCompanionLauncherTemplate[] => {
  const greeting = getJourneysCompanionLauncherGreeting({ userId });
  const launcherActions = COMPANION_PLANNER_SURFACE_ACTIONS.filter(
    isJourneysCompanionLauncherAction,
  );
  const goalAction = launcherActions.find((action) => action.id === "goal");
  const primaryActions = launcherActions.filter((action) => action.id !== "goal");

  return [
    {
      id: "free-talk",
      label: greeting,
      message: greeting,
      target: "conversation",
      starterIntent: "free_talk_start",
    },
    ...primaryActions,
    QUEST_LAUNCHER_TEMPLATE,
    ...(goalAction ? [goalAction] : []),
  ];
};
