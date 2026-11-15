import { getGuideIntro, getGuideTitle } from '@/utils/guideIntro';
import { Button } from '@/components/ui/button';
import { Check, ArrowLeft, Sparkles } from 'lucide-react';
import { MentorAvatar } from '@/components/MentorAvatar';
import { cn } from '@/lib/utils';
import './onboarding/onboarding-magic.css';

export interface GuideIntroductionMentor {
  id: string;
  name: string;
  slug: string;
  short_title: string;
  primary_color: string;
  avatar_url?: string;
  archetype?: string;
  mentor_type?: string;
  tone_description?: string;
  target_user?: string;
  signature_line?: string;
}

// The questionnaire match and browsed guide share this exact presentation.
export function GuideIntroduction({ mentor, onConfirm, onBack, onSeeAll,
  seeAllLabel = 'See All Guides', isConfirming = false, isCurrent = false,
  appearance = 'onboarding',
}: {
  mentor: GuideIntroductionMentor;
  onConfirm: () => void;
  onBack?: () => void;
  onSeeAll?: () => void;
  seeAllLabel?: string;
  isConfirming?: boolean;
  isCurrent?: boolean;
  appearance?: 'default' | 'onboarding' | 'story';
}) {
  const intro = getGuideIntro(mentor.slug);
  const isOnboardingAppearance = appearance !== 'default';
  const topControlOffset = 'calc(env(safe-area-inset-top, 0px) + 1rem)';
  const mentorPreviewBottomPadding = appearance === 'onboarding'
    ? 'calc(env(safe-area-inset-bottom, 0px) + 4rem)'
    : 'calc(var(--bottom-nav-runtime-offset, var(--bottom-nav-safe-offset)) + 2rem)';
  if (isOnboardingAppearance) return (
    <div data-testid="guide-introduction"
      className="story-menu fixed inset-0 z-50 overflow-y-auto ios-scroll-container bg-slate-950/45"
      style={{ scrollPaddingBottom: mentorPreviewBottomPadding }}>
      <div data-testid="mentor-preview-content" data-bottom-padding={mentorPreviewBottomPadding}
        className="relative mx-auto flex min-h-[100svh] w-full max-w-lg flex-col justify-center px-4"
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 1.5rem)', paddingBottom: mentorPreviewBottomPadding }}>
        <section className="onb-guide-reveal onb-magic-entrance relative overflow-hidden rounded-[2rem] border border-amber-100/25 px-5 py-7 text-center shadow-2xl sm:px-8 sm:py-9">
          {onBack && <button onClick={onBack} disabled={isConfirming} aria-label="Back to guide grid"
            className="relative mb-4 flex min-h-11 items-center gap-2 rounded-full px-2 text-sm text-amber-100 hover:bg-white/5">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>}
          <p className="relative text-[10px] uppercase tracking-[0.32em] text-amber-100/65">{isCurrent ? 'Current Guide' : 'Your Guide'}</p>
          <div className="relative mx-auto my-6 flex h-48 w-48 items-center justify-center">
            <div aria-hidden="true" className="onb-guide-glow absolute inset-0 rounded-full bg-cyan-200/15 blur-xl" />
            <div aria-hidden="true" className="onb-guide-orbit absolute inset-0 rounded-full border border-amber-100/30">
              <span className="absolute left-5 top-5 h-2 w-2 rounded-full bg-amber-100 shadow-[0_0_12px_#ffecae]" />
              <Sparkles className="absolute bottom-5 right-4 h-4 w-4 text-amber-100/80" />
            </div>
            <div aria-hidden="true" className="absolute inset-3 rounded-full border border-amber-100/20" />
            <MentorAvatar mentorSlug={mentor.slug} mentorName={mentor.name} primaryColor={mentor.primary_color}
              avatarUrl={mentor.avatar_url} size="lg" showBorder={false} className="relative !h-36 !w-36 !rounded-full" />
          </div>
          <h1 className="story-title relative text-4xl leading-tight sm:text-5xl">{mentor.name}</h1>
          <p className="relative mt-3 text-sm leading-relaxed text-amber-100/75">{getGuideTitle(mentor.slug, mentor.short_title)}</p>
          <p className="relative mt-6 text-base leading-relaxed text-white/80">{intro.line}</p>
          <div aria-hidden="true" className="relative mx-auto my-6 h-px w-32 bg-gradient-to-r from-transparent via-amber-100/50 to-transparent" />
          <h2 className="relative text-[10px] uppercase tracking-[0.25em] text-amber-100/65">How they'll help you</h2>
          <ul className="relative mt-4 space-y-3 text-left">
            {intro.helps.map(help => <li key={help} className="flex items-start gap-3 text-sm leading-relaxed text-white/80">
              <Sparkles aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-amber-100" />{help}
            </li>)}
          </ul>
          <div className="relative mt-7 flex flex-col gap-2">
            <Button onClick={onConfirm} disabled={isConfirming}
              className="onb-gold-button min-h-12 h-auto w-full whitespace-normal rounded-full px-5 py-3">
              {isConfirming ? 'Selecting...' : <><Check className="mr-2 h-4 w-4 shrink-0" />{isCurrent ? 'Confirm' : 'Choose'} {mentor.name}</>}
            </Button>
            {onSeeAll && <Button variant="ghost" onClick={onSeeAll} disabled={isConfirming}
              className="min-h-12 h-auto whitespace-normal rounded-full px-5 text-amber-100 hover:bg-white/5">{seeAllLabel}</Button>}
          </div>
        </section>
      </div>
    </div>
  );
  return (
        <div
          data-testid="guide-introduction"
          className={cn(
            "story-menu fixed inset-0 z-50 overflow-y-auto ios-scroll-container",
            isOnboardingAppearance
              ? "bg-[linear-gradient(180deg,rgba(7,7,16,0.9),rgba(7,7,16,0.98))]"
              : "bg-obsidian animate-fade-in",
          )}
          style={{ scrollPaddingBottom: mentorPreviewBottomPadding }}
        >
          {/* Full Size Mentor Image */}
          <div className="absolute inset-0">
            <MentorAvatar
              mentorSlug={mentor.slug}
              mentorName={mentor.name}
              primaryColor={mentor.primary_color}
              avatarUrl={mentor.avatar_url}
              size="xl"
              showBorder={false}
              className={cn(
                "!w-full !h-full !rounded-none",
                isOnboardingAppearance ? "opacity-45" : "opacity-60",
              )}
            />
            {/* Gradient Overlay */}
            <div
              className={cn(
                "absolute inset-0",
                isOnboardingAppearance
                  ? "bg-[linear-gradient(180deg,rgba(7,7,12,0.18),rgba(7,7,12,0.6),rgba(5,5,8,0.96))]"
                  : "bg-gradient-to-t from-obsidian via-obsidian/60 to-transparent",
              )}
            />
          </div>

          {/* Back Button */}
          {onBack && <button
            onClick={onBack}
            className={cn(
              "absolute left-8 z-50 group cursor-pointer transition-colors",
              isOnboardingAppearance
                ? "flex h-12 items-center gap-2 rounded-full border border-white/12 bg-black/35 px-4 text-white backdrop-blur-md hover:bg-black/50"
                : "flex items-center justify-center w-12 h-12 text-pure-white hover:text-royal-gold",
            )}
            style={{ top: topControlOffset }}
            aria-label="Back to guide grid"
          >
            <ArrowLeft className="h-6 w-6 group-hover:-translate-x-1 transition-transform" />
            {isOnboardingAppearance ? <span className="text-sm font-medium">Back</span> : null}
          </button>}

          {/* Current Mentor Indicator */}
          {isCurrent && (
            <div 
              className={cn(
                "absolute right-8 z-10 flex items-center gap-2 px-4 py-2 rounded-full",
                isOnboardingAppearance
                  ? "border border-white/12 bg-black/35 text-white backdrop-blur-md"
                  : "bg-royal-gold/20 border border-royal-gold",
              )}
              style={{ top: topControlOffset }}
            >
              <Check className="h-4 w-4 text-royal-gold" />
              <span className={cn("font-bold text-sm", isOnboardingAppearance ? "text-white" : "text-royal-gold")}>
                Current Guide
              </span>
            </div>
          )}

          {/* Overlayed Content */}
          <div
            data-testid="mentor-preview-content"
            data-bottom-padding={mentorPreviewBottomPadding}
            className={cn(
              "relative z-10 min-h-[100svh] w-full flex flex-col justify-end px-6 py-8 md:px-16 md:py-12 max-w-5xl mx-auto",
              isOnboardingAppearance ? "max-w-6xl" : "",
            )}
            style={{
              paddingTop: 'calc(env(safe-area-inset-top, 0px) + 4rem)',
              paddingBottom: mentorPreviewBottomPadding,
            }}
          >
            <div
              className={cn(
                "space-y-8 animate-velocity-fade-in",
                isOnboardingAppearance ? "onb-stage-panel p-6 md:p-8" : "",
              )}
            >
              {/* Name & Title */}
              <div className="space-y-4">
                {!isOnboardingAppearance && <div className="h-1 w-32 bg-royal-gold animate-scale-in" />}
                <h1 className="story-title text-4xl sm:text-6xl">
                  {mentor.name}
                </h1>
                <p 
                  className="text-lg sm:text-xl font-medium tracking-wide"
                  style={{ color: mentor.primary_color }}
                >
                  {getGuideTitle(mentor.slug, mentor.short_title)}
                </p>
                <p className={cn("max-w-2xl text-xl italic", isOnboardingAppearance ? "text-white/70" : "text-steel")}>
                  {mentor.archetype ?? mentor.mentor_type}
                </p>
              </div>

              {/* Guide background */}
              <div 
                className={cn(
                  "max-w-3xl py-2",
                  isOnboardingAppearance ? "rounded-[1.5rem] border border-white/10 bg-white/[0.04] px-6" : "border-l-4 pl-6",
                )}
                style={{ borderColor: mentor.primary_color }}
              >
                <p className={cn("text-pure-white leading-relaxed", isOnboardingAppearance ? "text-base" : "text-lg md:text-xl")}>
                  {intro.line}
                </p>
              </div>

              {/* Key Info */}
              <div className="grid md:grid-cols-2 gap-6 max-w-3xl">
                <div className={cn(
                  "space-y-3 rounded-lg p-6 backdrop-blur-sm",
                  isOnboardingAppearance
                    ? "border border-white/10 bg-white/[0.04]"
                    : "border border-steel/20 bg-charcoal/80",
                )}>
                  <h3 className={cn(
                    "text-sm font-bold uppercase tracking-wide",
                    isOnboardingAppearance ? "text-white/62" : "text-royal-gold",
                  )}>
                    How they guide
                  </h3>
                  <p className={cn("leading-relaxed", isOnboardingAppearance ? "text-white/74" : "text-steel")}>
                    {isOnboardingAppearance ? intro.helps[0] : mentor.tone_description}
                  </p>
                </div>
                
                <div className={cn(
                  "space-y-3 rounded-lg p-6 backdrop-blur-sm",
                  isOnboardingAppearance
                    ? "border border-white/10 bg-white/[0.04]"
                    : "border border-steel/20 bg-charcoal/80",
                )}>
                  <h3 className={cn(
                    "text-sm font-bold uppercase tracking-wide",
                    isOnboardingAppearance ? "text-white/62" : "text-royal-gold",
                  )}>
                    {isOnboardingAppearance ? "Your next step" : "Best for"}
                  </h3>
                  <p className={cn("leading-relaxed", isOnboardingAppearance ? "text-white/74" : "text-steel")}>
                    {isOnboardingAppearance ? intro.helps[1] : mentor.target_user}
                  </p>
                </div>
              </div>

              {/* Action Button */}
              <div className="flex flex-wrap items-center gap-3 pt-4">
                <Button
                  onClick={onConfirm}
                  disabled={isConfirming}
                  variant="default"
                  className={cn(
                    "story-action min-h-12 h-auto whitespace-normal py-3 px-6 rounded-full transition-colors",
                    isOnboardingAppearance
                      ? "onb-stage-cta rounded-full shadow-[0_18px_50px_rgba(0,0,0,0.28)]"
                      : "bg-transparent border-2 border-royal-purple text-pure-white hover:bg-royal-purple/10 shadow-[0_0_20px_rgba(137,81,204,0.5)] hover:shadow-[0_0_30px_rgba(137,81,204,0.7)]",
                  )}
                  style={isOnboardingAppearance ? {
                    background: `linear-gradient(135deg, ${mentor.primary_color}, rgba(137,81,204,0.92))`,
                  } : undefined}
                >
                  {isConfirming ? (
                    <>Selecting...</>
                  ) : isCurrent ? (
                    <>
                      <Check className="mr-2 h-5 w-5" />
                      Confirm {mentor.name}
                    </>
                  ) : (
                    <>Choose {mentor.name}</>
                  )}
                </Button>
                {onSeeAll && <Button variant="ghost" onClick={onSeeAll} disabled={isConfirming}
                  className="min-h-12 h-auto whitespace-normal rounded-full px-6 text-amber-100 hover:bg-white/5">{seeAllLabel}</Button>}
              </div>
            </div>
          </div>
        </div>
  );
}
