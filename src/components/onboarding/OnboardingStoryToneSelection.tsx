import { STORY_RELATIONSHIPS, type StoryRelationship } from '@/shared/episodeStoryStyle';
import { useMemo, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import "./onboarding-magic.css";
import { Button } from "@/components/ui/button";
import {
  COMPANION_STORY_TONES,
  type CompanionStoryTone,
} from "@/config/companionCatalog";
import { cn } from "@/lib/utils";

export interface OnboardingStoryToneSelectionValue {
  storyTone: CompanionStoryTone;
  relationshipPreference?: StoryRelationship;
}

interface OnboardingStoryToneSelectionProps {
  initialTone?: CompanionStoryTone;
  initialRelationship?: StoryRelationship;
  onComplete: (selection: OnboardingStoryToneSelectionValue) => void;
  onBack?: () => void;
}

const TONE_WORLDS: Record<CompanionStoryTone, { image: string; line: string }> = {
  romantic_fantasy: { image: "light-initiate", line: "Enchanted encounters. A bond you choose." },
  soft_gentle: { image: "nature", line: "Quiet magic. A softer kind of courage." },
  epic_adventure: { image: "light", line: "Great horizons. Your legend begins." },
  emotional_heartfelt: { image: "light-initiate", line: "Deep bonds. Small moments that matter." },
  dark_intense: { image: "void", line: "Hidden wonders. Courage in the shadows." },
  whimsical_playful: { image: "nature-mythic", line: "Curious worlds. A little unexpected magic." },
};

export const OnboardingStoryToneSelection = ({
  initialTone = "epic_adventure",
  initialRelationship = "friendship",
  onComplete,
  onBack,
}: OnboardingStoryToneSelectionProps) => {
  const [relationship, setRelationship] = useState<StoryRelationship>(initialRelationship);
  const [selectedTone, setSelectedTone] = useState<CompanionStoryTone>(initialTone);

  const selectedToneMeta = useMemo(
    () => COMPANION_STORY_TONES.find((tone) => tone.value === selectedTone) ?? COMPANION_STORY_TONES[0],
    [selectedTone],
  );

  return (
    <div className="onb-magic-page relative z-10 min-h-screen px-4 pt-safe-top pb-safe-bottom">
      <div className="mx-auto w-full max-w-3xl py-8 sm:py-12">
        {onBack && <Button type="button" variant="ghost" onClick={onBack} className="mb-4 text-amber-100/80">Back</Button>}
        <header className="onb-magic-entrance mb-7 text-center">
          <Sparkles aria-hidden="true" className="mx-auto mb-3 h-6 w-6 text-amber-200" />
          <p className="mb-3 text-[10px] uppercase tracking-[0.3em] text-amber-100/65">A story only you can tell</p>
          <h1 className="font-cinzel text-3xl leading-tight text-amber-100 sm:text-4xl">Choose your story tone</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-white/75">
            This shapes your Episodes. Choose the feeling you want to step into.
          </p>
        </header>

        <div className="grid grid-cols-2 gap-3 sm:gap-4" aria-label="Story tones">
          {COMPANION_STORY_TONES.map((tone, index) => {
            const selected = tone.value === selectedTone;
            const world = TONE_WORLDS[tone.value];
            return (
              <button
                key={tone.value}
                type="button"
                onClick={() => setSelectedTone(tone.value)}
                aria-pressed={selected}
                data-selected={selected ? "true" : "false"}
                className={cn("onb-story-book onb-magic-entrance group relative min-h-[190px] overflow-hidden rounded-r-2xl rounded-l-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-100 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950", COMPANION_STORY_TONES.length % 2 === 1 && index === COMPANION_STORY_TONES.length - 1 && "col-span-2 min-h-[148px]")}
                style={{ animationDelay: `${index * 80 + 120}ms` }}
              >
                <img aria-hidden="true" alt="" src={`/companion-habitats/${world.image}.webp`} className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 motion-safe:group-hover:scale-105" />
                <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#090717] via-[#090717]/45 to-[#090717]/5" />
                <span aria-hidden="true" className="onb-book-inlay absolute inset-2 rounded-r-xl rounded-l-sm border border-amber-100/30" />
                <span aria-hidden="true" className="absolute bottom-0 left-0 top-0 w-2 border-r border-amber-100/25 bg-black/40" />
                {selected && <span className="absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-slate-950"><Check aria-hidden="true" className="h-4 w-4" /><span className="sr-only">Selected</span></span>}
                <span className="relative flex min-h-[inherit] flex-col justify-end px-5 pb-5 pt-12">
                  <span className="font-cinzel text-base font-semibold leading-6 text-amber-50">{tone.label}</span>
                  <span className="mt-1.5 text-xs leading-5 text-white/80">{world.line}</span>
                </span>
              </button>
            );
          })}
        </div>

        <fieldset className="mt-6 rounded-2xl border border-amber-100/20 bg-slate-950/50 p-4">
          <legend className="px-2 font-cinzel text-amber-100">The bonds in your story</legend>
          {STORY_RELATIONSHIPS.map(item=><label key={item.value} className="flex items-center gap-3 py-2 text-sm text-white/90"><input type="radio" name="story-relationship" value={item.value} checked={relationship===item.value} onChange={()=>setRelationship(item.value)} className="accent-amber-200"/>{item.label}</label>)}
          <p className="mt-2 text-xs leading-5 text-white/65">You choose who to grow closer to. Your companion will always be family.</p>
        </fieldset>
        <div className="mt-6 text-center">
          <p className="mb-4 text-sm text-amber-100/85" aria-live="polite">Your story: {selectedToneMeta.label}</p>
          <Button type="button" size="lg" onClick={() => onComplete({ storyTone: selectedTone, relationshipPreference: relationship })} className="onb-gold-button h-12 w-full rounded-full text-base sm:max-w-sm">Continue</Button>
          <p className="mt-3 text-xs text-white/60">You can change your story tone later.</p>
        </div>
      </div>
    </div>
  );
};
