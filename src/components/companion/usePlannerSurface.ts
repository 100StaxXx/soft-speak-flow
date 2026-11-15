import { createContext, useContext } from 'react';
import { QUEST_FORM_STYLES } from '@/components/quest-shared';
import { usePlannerPathfinderAppearance } from '@/hooks/usePlannerPathfinderAppearance';
import { plannerPathfinderTheme } from './plannerPathfinderTheme';

// Only Pathfinder opts in. Shared planner/chat controls retain their existing theme.
export const PathfinderSurfaceContext = createContext(false);
export const pathfinderSurface = {
  ...plannerPathfinderTheme,
  shell: `${QUEST_FORM_STYLES.sheet} pathfinder-shell celebration-dialog relative min-w-0 overflow-hidden rounded-[1.75rem]`,
  shellGloss: 'hidden',
  shellGlow: 'pathfinder-aurora pointer-events-none absolute inset-x-0 top-0 h-40',
  shellBody: 'relative flex min-h-0 min-w-0 flex-col',
  headerBar: 'flex shrink-0 items-center gap-3 border-b border-white/10 px-5 py-4',
  contentWell: 'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
  footerBar: 'pathfinder-footer shrink-0 border-t border-white/10 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]',
  raisedPanel: 'rounded-2xl border border-amber-100/15 bg-white/[0.03] text-foreground shadow-none',
  mutedPanel: 'rounded-xl bg-white/[0.03] text-foreground shadow-none',
  successCard: 'rounded-xl border border-white/10 bg-white/5 text-foreground shadow-none',
  primaryButton: 'celebration-done min-h-11 rounded-full hover:brightness-105 disabled:opacity-45',
  outlineButton: 'min-h-11 rounded-full border border-amber-100/25 bg-white/5 text-amber-50 hover:bg-amber-100/10 hover:text-amber-50 disabled:opacity-45',
  headerIconButton: 'celebration-icon rounded-full border border-amber-100/15 bg-white/5',
  textField: 'min-h-12 w-full min-w-0 rounded-xl border border-white/10 bg-black/10 px-3 py-3 text-base text-foreground placeholder:text-muted-foreground shadow-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-0',
  portalSurface: `${QUEST_FORM_STYLES.popover} pathfinder-portal celebration-dialog`,
  chip: QUEST_FORM_STYLES.subtleBadge,
  sectionEyebrow: 'text-xs font-medium text-muted-foreground',
};

export function usePlannerSurface() {
  const isPathfinder = useContext(PathfinderSurfaceContext);
  const appearance = usePlannerPathfinderAppearance();
  return {
    plannerPathfinderTheme: isPathfinder ? pathfinderSurface : plannerPathfinderTheme,
    themeModeClassName: isPathfinder ? 'agenda-quest-theme' : appearance.themeModeClassName,
  };
}
