import { getGuideIntro, getGuideTitle } from "@/utils/guideIntro";
import { GuideIntroduction } from './GuideIntroduction';
import { useState } from "react";
import { MentorAvatar } from "@/components/MentorAvatar";
import { MENTOR_DISPLAY_ORDER, getMentorDisplaySortIndex } from "@/lib/mentorRoster";
import { cn } from "@/lib/utils";

interface Mentor {
  id: string;
  name: string;
  slug: string;
  archetype: string;
  short_title: string;
  tone_description: string;
  style_description?: string;
  target_user?: string;
  signature_line?: string;
  primary_color: string;
  avatar_url?: string;
  themes: string[];
}

export interface MentorGridProps {
  mentors: Mentor[];
  onSelectMentor: (mentorId: string) => void;
  currentMentorId?: string | null;
  recommendedMentorId?: string | null;
  isSelecting?: boolean;
  appearance?: "default" | "onboarding" | "story";
}

export const MentorGrid = ({
  mentors,
  onSelectMentor,
  currentMentorId,
  recommendedMentorId,
  isSelecting = false,
  appearance = "default",
}: MentorGridProps) => {
  const [selectedMentor, setSelectedMentor] = useState<string | null>(null);
  const isOnboardingAppearance = appearance !== "default";

  // Order mentors: first by MENTOR_ORDER, then any unlisted mentors alphabetically
  const orderedMentors = (() => {
    const orderedBySlug = MENTOR_DISPLAY_ORDER.map(slug =>
      mentors.find(m => m.slug === slug)
    ).filter(Boolean) as Mentor[];
    
    // Find any mentors not in MENTOR_ORDER and add them at the end
    const unlistedMentors = mentors
      .filter(m => !MENTOR_DISPLAY_ORDER.includes(m.slug as typeof MENTOR_DISPLAY_ORDER[number]))
      .sort((a, b) => {
        const sortDelta = getMentorDisplaySortIndex(a.slug) - getMentorDisplaySortIndex(b.slug);
        if (sortDelta !== 0) return sortDelta;
        return a.name.localeCompare(b.name);
      });
    
    return [...orderedBySlug, ...unlistedMentors];
  })();

  const handleMentorClick = (mentorId: string) => {
    setSelectedMentor(mentorId);
  };

  const handleBack = () => {
    setSelectedMentor(null);
  };

  const activeMentor = orderedMentors.find(m => m.id === selectedMentor);

  return (
    <div
      className="story-menu relative w-full max-w-6xl mx-auto"
      data-appearance={appearance}
      data-testid="mentor-grid-root"
    >
      {/* Full Screen Mentor View */}
      {activeMentor && (
        <GuideIntroduction mentor={activeMentor} appearance={appearance}
          onBack={handleBack} onConfirm={() => onSelectMentor(activeMentor.id)}
          isCurrent={currentMentorId === activeMentor.id} isConfirming={isSelecting} />
      )}

      {/* Grid View - Fades out when mentor selected */}
      {!activeMentor && <div className="w-full">
        <div
          className={cn(
            "animate-fade-in",
            isOnboardingAppearance
              ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3"
              : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6 md:gap-8",
          )}
        >
          {orderedMentors.map((mentor) => (
            <button
              type="button"
              aria-label={`Meet ${mentor.name}`}
              key={mentor.id}
              className={cn(
                "group relative cursor-pointer",
                isOnboardingAppearance
                  ? "story-choice overflow-hidden p-5 text-left"
                  : `flex flex-col items-center space-y-3 ${recommendedMentorId === mentor.id ? 'animate-pulse-slow' : ''}`,
              )}
              onClick={() => handleMentorClick(mentor.id)}
            >
              {/* Recommended Badge */}
              {recommendedMentorId === mentor.id && (
                <div className={cn("absolute z-10", isOnboardingAppearance ? "right-4 top-4" : "-top-3 left-1/2 -translate-x-1/2")}>
                  <div className={cn(
                    "rounded-full border shadow-lg",
                    isOnboardingAppearance
                      ? "border-white/12 bg-white/8 px-3 py-1.5 backdrop-blur-md"
                      : "bg-gradient-to-r from-royal-purple to-accent-purple border-royal-purple/30 px-3 py-1",
                  )}>
                    <span className="text-xs font-black uppercase tracking-wide text-pure-white">Recommended</span>
                  </div>
                </div>
              )}
              {isOnboardingAppearance ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-4">
                    <div className="relative">
                      {currentMentorId === mentor.id && (
                        <div className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full border border-white/10 bg-black/35 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/75 backdrop-blur-md">
                          Current
                        </div>
                      )}
                      <MentorAvatar
                        mentorSlug={mentor.slug}
                        mentorName={mentor.name}
                        primaryColor={mentor.primary_color}
                        avatarUrl={mentor.avatar_url}
                        size="md"
                        className="transition-all duration-300 group-hover:scale-105"
                        style={{ boxShadow: `0 0 24px ${mentor.primary_color}50` }}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="story-title text-xl">{mentor.name}</h3>
                      <p className="text-sm uppercase tracking-[0.18em]" style={{ color: mentor.primary_color }}>
                        {getGuideTitle(mentor.slug, mentor.short_title)}
                      </p>
                      <p className="text-sm leading-6 text-white/62">{getGuideIntro(mentor.slug).helps[0]}</p>
                    </div>
                  </div>

                  <p className="text-sm leading-6 text-white/76">{getGuideIntro(mentor.slug).line}</p>

                  <div className="flex flex-wrap gap-2">
                    {(mentor.themes ?? []).slice(0, 3).map((theme) => (
                      <span
                        key={theme}
                        className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-white/68"
                      >
                        {theme}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <div className="relative">
                    {currentMentorId === mentor.id && (
                      <div className="absolute -top-2 left-1/2 -translate-x-1/2 text-xs font-bold text-royal-purple whitespace-nowrap z-10">
                        Current
                      </div>
                    )}
                    <MentorAvatar
                      mentorSlug={mentor.slug}
                      mentorName={mentor.name}
                      primaryColor={mentor.primary_color}
                      avatarUrl={mentor.avatar_url}
                      size="md"
                      className={`transition-all duration-300 group-hover:scale-110 ${
                        recommendedMentorId === mentor.id ? 'ring-2 ring-royal-purple ring-offset-4 ring-offset-obsidian' : ''
                      }`}
                      style={{ 
                        boxShadow: recommendedMentorId === mentor.id 
                          ? `0 0 30px ${mentor.primary_color}60, 0 0 50px rgba(137,81,204,0.3)` 
                          : `0 0 20px ${mentor.primary_color}40`
                      }}
                    />
                  </div>

                  <div className="text-center space-y-1">
                    <h3 className="text-pure-white font-bold text-lg md:text-xl group-hover:text-royal-purple transition-colors">
                      {mentor.name}
                    </h3>
                    <p className="text-steel text-xs md:text-sm" style={{ color: mentor.primary_color }}>
                      {getGuideTitle(mentor.slug, mentor.short_title)}
                    </p>
                  </div>
                </>
              )}
            </button>
          ))}
        </div>
      </div>}
    </div>
  );
};
