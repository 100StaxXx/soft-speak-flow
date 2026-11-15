import { useCompanionEvolutionPreference } from "@/hooks/useCompanionEvolutionPreference";
import { memo, useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { PawPrint, User, CalendarDays } from "lucide-react";

import { JourneyPathIcon } from "@/components/JourneyPathIcon";
import { NavLink } from "@/components/NavLink";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { MentorAvatar } from "@/components/MentorAvatar";
import { MentorSwitcher } from "@/components/MentorSwitcher";
import { useCompanion } from "@/hooks/useCompanion";
import { useLongPress } from "@/hooks/useLongPress";
import { Badge } from "@/components/ui/badge";
import { haptics } from "@/utils/haptics";
import { CompanionNavPresence } from "@/components/companion/CompanionNavPresence";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";
import {
  warmDailyTasksQueryFromRemote,
  warmEpicsQueryFromRemote,
} from "@/utils/plannerSync";
import { useMentorConnection } from "@/contexts/MentorConnectionContext";
import { dispatchJourneysResetToToday } from "@/pages/journeysDateSync";

type PrefetchTarget = "mentor" | "journeys" | "campaigns" | "companion";

export const BottomNav = memo(() => {
  const navRef = useRef<HTMLElement | null>(null);
  const suppressGuideNavigationRef = useRef(false);
  const suppressGuideNavigationTimerRef = useRef<number | null>(null);
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { mentorId: resolvedMentorId } = useMentorConnection();
  const { companion, canEvolve } = useCompanion();
  const { deferred: evolutionDeferred } = useCompanionEvolutionPreference(user?.id, companion?.id);
  const [isMentorSwitcherOpen, setIsMentorSwitcherOpen] = useState(false);

  const clearGuideNavigationSuppression = useCallback(() => {
    suppressGuideNavigationRef.current = false;
    if (suppressGuideNavigationTimerRef.current !== null) {
      window.clearTimeout(suppressGuideNavigationTimerRef.current);
      suppressGuideNavigationTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;

    const navElement = navRef.current;
    if (!navElement) return;

    const rootStyle = document.documentElement.style;
    const updateRuntimeOffset = () => {
      const navHeight = Math.max(0, Math.round(navElement.getBoundingClientRect().height));
      rootStyle.setProperty("--bottom-nav-runtime-offset", `${navHeight}px`);
    };

    updateRuntimeOffset();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(updateRuntimeOffset);
      resizeObserver.observe(navElement);
    } else {
      window.addEventListener("resize", updateRuntimeOffset);
      window.addEventListener("orientationchange", updateRuntimeOffset);
    }

    return () => {
      if (resizeObserver) {
        resizeObserver.disconnect();
      } else {
        window.removeEventListener("resize", updateRuntimeOffset);
        window.removeEventListener("orientationchange", updateRuntimeOffset);
      }
      rootStyle.removeProperty("--bottom-nav-runtime-offset");
    };
  }, []);

  useEffect(() => clearGuideNavigationSuppression, [clearGuideNavigationSuppression]);

  const prefetchJourneysTasks = useCallback(() => {
    if (!user?.id) return;

    const today = format(new Date(), "yyyy-MM-dd");
    void Promise.resolve(warmDailyTasksQueryFromRemote(queryClient, user.id, today)).catch(() => undefined);
  }, [queryClient, user?.id]);

  const prefetchCampaigns = useCallback(() => {
    if (!user?.id) return;

    void Promise.resolve(warmEpicsQueryFromRemote(queryClient, user.id)).catch(() => undefined);
  }, [queryClient, user?.id]);

  // Prefetch on hover/focus for even faster perceived navigation
  const handlePrefetch = useCallback((page: PrefetchTarget) => {
    if (page === "journeys") {
      prefetchJourneysTasks();
      return;
    }

    if (page === "campaigns") {
      prefetchCampaigns();
    }
  }, [prefetchCampaigns, prefetchJourneysTasks]);

  const openMentorSwitcher = useCallback(() => {
    suppressGuideNavigationRef.current = true;
    if (suppressGuideNavigationTimerRef.current !== null) {
      window.clearTimeout(suppressGuideNavigationTimerRef.current);
    }
    suppressGuideNavigationTimerRef.current = window.setTimeout(() => {
      clearGuideNavigationSuppression();
    }, 250);
    setIsMentorSwitcherOpen(true);
  }, [clearGuideNavigationSuppression]);

  const handleGuideTabClick = useCallback((event: ReactMouseEvent<HTMLAnchorElement>) => {
    if (suppressGuideNavigationRef.current) {
      event.preventDefault();
      event.stopPropagation();
      clearGuideNavigationSuppression();
      return;
    }

    haptics.light();
  }, [clearGuideNavigationSuppression]);

  const handleJourneysTabClick = useCallback(() => {
    haptics.light();
    dispatchJourneysResetToToday();
  }, []);

  const {
    handlers: guideAvatarLongPressHandlers,
    isActivated: isGuideAvatarLongPressed,
  } = useLongPress({
    onLongPress: () => {
      openMentorSwitcher();
    },
  });

  const { data: selectedMentor, isLoading: mentorLoading } = useQuery({
    queryKey: ["selected-mentor", resolvedMentorId],
    enabled: !!resolvedMentorId,
    staleTime: 10 * 60 * 1000, // Cache mentor data for 10 minutes
    queryFn: async () => {
      if (!resolvedMentorId) {
        throw new Error('No guide selected');
      }

      const { data, error } = await supabase
        .from("mentors")
        .select("slug, name, primary_color") // Select only needed fields
        .eq("id", resolvedMentorId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  return (
    <>
      {isMentorSwitcherOpen ? (
        <MentorSwitcher
          variant="none"
          open={isMentorSwitcherOpen}
          onOpenChange={setIsMentorSwitcherOpen}
        />
      ) : null}
      <nav
        ref={navRef}
        className="fixed bottom-0 left-0 right-0 cosmiq-glass-nav z-50 border-t border-border/40 transition-transform duration-200"
        role="navigation"
        aria-label="Main navigation"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="max-w-lg mx-auto flex items-center justify-around px-2 sm:px-4 py-2.5">
          <NavLink
            to="/mentor"
            className="flex flex-col items-center gap-1 px-3 py-2 rounded-2xl transition-all duration-200 active:scale-95 touch-manipulation min-w-[58px] min-h-[56px]"
            activeClassName="bg-orange-500/12"
            data-tour="mentor-tab"
            onClick={handleGuideTabClick}
            onMouseEnter={() => handlePrefetch('mentor')}
            onFocus={() => handlePrefetch('mentor')}
          >
            {({ isActive }) => (
              <>
                {mentorLoading ? (
                  <div className="h-7 w-7 rounded-full bg-muted animate-pulse" aria-hidden />
                ) : selectedMentor ? (
                  <div
                    {...guideAvatarLongPressHandlers}
                    data-testid="bottom-nav-guide-avatar"
                    className={`rounded-full ${isGuideAvatarLongPressed ? 'opacity-70' : ''}`}
                    style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation' }}
                  >
                    <MentorAvatar
                      mentorSlug={selectedMentor.slug || ''}
                      mentorName={selectedMentor.name}
                      primaryColor={selectedMentor.primary_color || '#000'}
                      size="sm"
                      className="w-7 h-7"
                      showBorder={false}
                    />
                  </div>
                ) : (
                  <User className={`h-6 w-6 transition-colors duration-200 ${isActive ? 'text-orange-300' : 'text-muted-foreground'}`} />
                )}
                <span className={`text-[11px] font-medium transition-colors duration-200 ${isActive ? 'text-orange-200' : 'text-muted-foreground/85'}`}>
                  Guide
                </span>
              </>
            )}
          </NavLink>

          <NavLink
            to="/journeys"
            className="flex flex-col items-center gap-1 px-3 py-2 rounded-2xl transition-all duration-200 active:scale-95 touch-manipulation min-w-[58px] min-h-[56px]"
            activeClassName="bg-cosmiq-glow/12"
            data-tour="quests-tab"
            onClick={handleJourneysTabClick}
            onPointerDown={prefetchJourneysTasks}
            onMouseEnter={() => handlePrefetch('journeys')}
            onFocus={() => handlePrefetch('journeys')}
          >
            {({ isActive }) => (
              <>
                <CalendarDays className={`h-6 w-6 transition-colors duration-200 ${isActive ? 'text-cosmiq-glow' : 'text-muted-foreground'}`} />
                <span className={`text-[11px] font-medium transition-colors duration-200 ${isActive ? 'text-cosmiq-glow' : 'text-muted-foreground/85'}`}>
                  Agenda
                </span>
              </>
            )}
          </NavLink>

          <NavLink
            to="/campaigns"
            className="flex flex-col items-center gap-1 px-3 py-2 rounded-2xl transition-all duration-200 active:scale-95 touch-manipulation min-w-[58px] min-h-[56px]"
            activeClassName="bg-celestial-blue/12"
            data-tour="campaigns-tab"
            onClick={() => haptics.light()}
            onPointerDown={prefetchCampaigns}
            onMouseEnter={() => handlePrefetch('campaigns')}
            onFocus={() => handlePrefetch('campaigns')}
          >
            {({ isActive }) => (
              <>
                <JourneyPathIcon className={`h-6 w-6 transition-colors duration-200 ${isActive ? 'text-celestial-blue' : 'text-muted-foreground'}`} />
                <span className={`text-[11px] font-medium transition-colors duration-200 ${isActive ? 'text-celestial-blue' : 'text-muted-foreground/85'}`}>
                  Journey
                </span>
              </>
            )}
          </NavLink>

          <NavLink
            to="/companion"
            className="flex flex-col items-center gap-1 px-3 py-2 rounded-2xl transition-all duration-200 active:scale-95 touch-manipulation min-w-[58px] min-h-[56px] relative"
            activeClassName="bg-stardust-gold/12"
            data-tour="companion-tab"
            onClick={() => haptics.light()}
            onMouseEnter={() => handlePrefetch('companion')}
            onFocus={() => handlePrefetch('companion')}
          >
            {({ isActive }) => (
              <>
                <div className="relative">
                  <CompanionNavPresence isActive={isActive} />
                  <PawPrint fill="currentColor" className={`h-6 w-6 -rotate-45 transition-colors duration-200 ${isActive ? 'text-stardust-gold' : 'text-muted-foreground'}`} />
                  {companion && canEvolve && (!evolutionDeferred || companion.current_stage === 0) && (
                    <Badge className="absolute -top-1 -right-1 h-4 w-4 p-0 flex items-center justify-center text-[9px] bg-stardust-gold text-black animate-pulse">
                      !
                    </Badge>
                  )}
                </div>
                <span className={`text-[11px] font-medium transition-colors duration-200 ${isActive ? 'text-stardust-gold' : 'text-muted-foreground/85'}`}>
                  Companion
                </span>
              </>
            )}
          </NavLink>
        </div>
      </nav>
    </>
  );
});

BottomNav.displayName = 'BottomNav';
