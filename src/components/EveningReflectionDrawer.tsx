import { SYSTEM_XP_REWARDS } from "@/config/xpRewards";
import { useId, useRef, useState } from "react";
import { ChevronDown, Heart, Moon, Sparkles, X } from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { VoiceTextarea, useVoiceForm } from "@/components/voice/VoiceTextarea";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useEveningReflection } from "@/hooks/useEveningReflection";
import { useToast } from "@/hooks/use-toast";

import "./eveningReflection.css";

const MOOD_OPTIONS = [
  { emoji: "😊", label: "Great", value: "great" },
  { emoji: "🙂", label: "Good", value: "good" },
  { emoji: "😐", label: "Okay", value: "okay" },
  { emoji: "😔", label: "Low", value: "low" },
  { emoji: "😢", label: "Rough", value: "rough" },
];

interface EveningReflectionDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const MAX_REFLECTION_LENGTH = 800;

export const EveningReflectionDrawer = ({ open, onOpenChange }: EveningReflectionDrawerProps) => {
  const fieldId = useId();
  const { isDictating, onVoiceActivity } = useVoiceForm();
  const { submitReflection, isSubmitting, todaysReflection, previousAdjustment, requestReply, isReplyPending } = useEveningReflection(open);
  const { toast } = useToast();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [mood, setMood] = useState<string>("");
  const [wins, setWins] = useState("");
  const [additionalReflection, setAdditionalReflection] = useState("");
  const [tomorrowAdjustment, setTomorrowAdjustment] = useState("");
  const [gratitude, setGratitude] = useState("");
  const [isDeeperOpen, setIsDeeperOpen] = useState(false);
  const focusScrollPadding = 16;

  const resetForm = () => {
    setMood("");
    setWins("");
    setAdditionalReflection("");
    setTomorrowAdjustment("");
    setGratitude("");
    setIsDeeperOpen(false);
  };

  // Reset form when drawer closes
  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      resetForm();
    }
    onOpenChange(isOpen);
  };

  const handleSubmit = async () => {
    if (!mood) return;

    try {
      await submitReflection({
        mood,
        wins: wins.trim() || undefined,
        additionalReflection: additionalReflection.trim() || undefined,
        tomorrowAdjustment: tomorrowAdjustment.trim() || undefined,
        gratitude: gratitude.trim() || undefined,
      });

      resetForm();
    } catch (error) {
      toast({
        title: "Unable to save reflection",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  const isValid = mood.length > 0;

  const keepFocusedFieldVisible = (target: HTMLTextAreaElement) => {
    requestAnimationFrame(() => {
      const container = scrollContainerRef.current;
      if (!container || !target.isConnected) return;

      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();

      const clippedTop = targetRect.top < containerRect.top + focusScrollPadding;
      const clippedBottom = targetRect.bottom > containerRect.bottom - focusScrollPadding;

      if (!clippedTop && !clippedBottom) {
        return;
      }

      let nextTop = container.scrollTop;

      if (clippedTop) {
        nextTop -= containerRect.top + focusScrollPadding - targetRect.top;
      } else if (clippedBottom) {
        nextTop += targetRect.bottom - (containerRect.bottom - focusScrollPadding);
      }

      const clampedTop = Math.max(0, nextTop);
      if (Math.abs(clampedTop - container.scrollTop) < 1) {
        return;
      }

      container.scrollTo({ top: clampedTop, behavior: "auto" });
    });
  };

  const handleTextareaFocus = (event: React.FocusEvent<HTMLTextAreaElement>) => {
    keepFocusedFieldVisible(event.currentTarget);
  };

  return (
    <Drawer
      open={open}
      onOpenChange={handleOpenChange}
      shouldScaleBackground={false}
      handleOnly={true}
      repositionInputs={false}
    >
      <DrawerContent className="evening-reflection-sheet max-h-[85dvh]">
        <div className="evening-reflection-stars" aria-hidden="true" />
        <DrawerHeader className="evening-reflection-header">
          <div className="evening-reflection-emblem" aria-hidden="true"><Moon /><Sparkles /></div>
          <div className="min-w-0">
            <p className="evening-reflection-eyebrow">A moment beneath the stars</p>
            <DrawerTitle className="evening-reflection-title">Evening Reflection</DrawerTitle>
            <DrawerDescription className="evening-reflection-description">Let the day settle. Keep what matters.</DrawerDescription>
          </div>
          <button type="button" className="evening-reflection-close" aria-label="Close evening reflection" onClick={() => handleOpenChange(false)}><X size={20}/></button>
        </DrawerHeader>
        <div
          ref={scrollContainerRef}
          className="evening-reflection-scroll mx-auto w-full max-w-lg overflow-y-auto overscroll-contain"
          style={{ WebkitOverflowScrolling: 'touch' }}
          data-vaul-no-drag
        >
          {todaysReflection ? (
            <div className="space-y-5">
              <section className="evening-reflection-panel space-y-3" aria-live="polite">
                <h3 className="font-semibold">Your guide’s reply</h3>
                {todaysReflection.mentor_response ? <p>{todaysReflection.mentor_response}</p> : isReplyPending ? (
                  <p>Your reflection is saved. Your guide is writing back.</p>
                ) : (
                  <>
                    <p>Your reflection is saved. You can still get a reply.</p>
                    <Button variant="outline" onClick={() => requestReply(todaysReflection)}>Get my guide’s reply</Button>
                  </>
                )}
              </section>
              {todaysReflection.tomorrow_adjustment && <section className="evening-reflection-panel">
                <h3 className="font-semibold">What you want to try tomorrow</h3>
                <p>{todaysReflection.tomorrow_adjustment}</p>
              </section>}
              <Button className="evening-reflection-submit w-full" onClick={() => handleOpenChange(false)}>Done</Button>
            </div>
          ) : (
            <div className="space-y-5">
              {previousAdjustment && <section className="evening-reflection-panel space-y-1">
                <h3 className="font-semibold">Last night you wanted to try</h3>
                <p>{previousAdjustment}</p>
                <p className="text-sm text-muted-foreground">How did that feel today?</p>
              </section>}

              {/* Mood Selection */}
              <div className="evening-reflection-panel space-y-3">
                <label className="text-sm font-medium text-foreground">
                  How are you feeling tonight?
                </label>
                <div className="evening-reflection-moods" role="group" aria-label="How are you feeling tonight?">
                  {MOOD_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setMood(option.value)}
                      type="button"
                      aria-pressed={mood === option.value}
                      className="evening-reflection-mood"
                    >
                      <span className="text-2xl">{option.emoji}</span>
                      <span className="evening-reflection-mood-label">{option.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Wins */}
              <div className="evening-reflection-panel space-y-2" data-vaul-no-drag>
                <label htmlFor={`${fieldId}-wins`} className="text-sm font-medium text-foreground">
                  What went well today? <span className="text-muted-foreground">(optional)</span>
                </label>
                <VoiceTextarea onVoiceActivity={onVoiceActivity} disabled={!open || isSubmitting}
                  placeholder="A small win, a moment of joy, something you appreciated about today..."
                  id={`${fieldId}-wins`}
                  aria-describedby={`${fieldId}-wins-count`}
                  speechLabel="what went well" value={wins}
                  maxLength={MAX_REFLECTION_LENGTH}
                  onValueChange={setWins}
                  onFocus={handleTextareaFocus}
                  className="evening-reflection-input resize-none min-h-24"
                />
                <p id={`${fieldId}-wins-count`} className="text-xs text-muted-foreground text-right">{wins.length}/{MAX_REFLECTION_LENGTH}</p>
              </div>

              <Collapsible open={isDeeperOpen} onOpenChange={setIsDeeperOpen} data-vaul-no-drag>
                <div className="evening-reflection-deeper">
                  <CollapsibleTrigger asChild>
                    <button
                      type="button"
                      className="evening-reflection-deeper-toggle"
                    >
                      <Sparkles className="h-5 w-5 shrink-0 text-amber-200" aria-hidden="true"/>
                      <div className="flex-1 space-y-1">
                        <p className="text-sm font-medium text-foreground">Go a little deeper</p>
                        <p className="text-xs text-muted-foreground">
                          Optional space for anything else on your mind tonight.
                        </p>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                          isDeeperOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  </CollapsibleTrigger>

                  <CollapsibleContent className="evening-reflection-deeper-content space-y-4">
                    <div className="evening-reflection-panel space-y-2" data-vaul-no-drag>
                      <label htmlFor={`${fieldId}-additionalReflection`} className="text-sm font-medium text-foreground">
                        Anything else you'd like to reflect on from today? <span className="text-muted-foreground">(optional)</span>
                      </label>
                      <VoiceTextarea onVoiceActivity={onVoiceActivity} disabled={!open || isSubmitting}
                        placeholder="Anything else that feels worth naming tonight..."
                        id={`${fieldId}-additionalReflection`}
                  aria-describedby={`${fieldId}-additionalReflection-count`}
                  speechLabel="your reflection" value={additionalReflection}
                        maxLength={MAX_REFLECTION_LENGTH}
                        onValueChange={setAdditionalReflection}
                        onFocus={handleTextareaFocus}
                        className="evening-reflection-input resize-none min-h-24"
                      />
                      <p id={`${fieldId}-additionalReflection-count`} className="text-xs text-muted-foreground text-right">
                        {additionalReflection.length}/{MAX_REFLECTION_LENGTH}
                      </p>
                    </div>

                    <div className="evening-reflection-panel space-y-2" data-vaul-no-drag>
                      <label htmlFor={`${fieldId}-tomorrowAdjustment`} className="text-sm font-medium text-foreground">
                        What's one small adjustment you'd like to make tomorrow? <span className="text-muted-foreground">(optional)</span>
                      </label>
                      <VoiceTextarea onVoiceActivity={onVoiceActivity} disabled={!open || isSubmitting}
                        placeholder="One small shift, boundary, or choice you'd like to try tomorrow..."
                        id={`${fieldId}-tomorrowAdjustment`}
                  aria-describedby={`${fieldId}-tomorrowAdjustment-count`}
                  speechLabel="tomorrow’s adjustment" value={tomorrowAdjustment}
                        maxLength={MAX_REFLECTION_LENGTH}
                        onValueChange={setTomorrowAdjustment}
                        onFocus={handleTextareaFocus}
                        className="evening-reflection-input resize-none min-h-24"
                      />
                      <p id={`${fieldId}-tomorrowAdjustment-count`} className="text-xs text-muted-foreground text-right">
                        {tomorrowAdjustment.length}/{MAX_REFLECTION_LENGTH}
                      </p>
                    </div>
                  </CollapsibleContent>
                </div>
              </Collapsible>

              {/* Gratitude */}
              <div className="evening-reflection-panel space-y-2" data-vaul-no-drag>
                <label htmlFor={`${fieldId}-gratitude`} className="text-sm font-medium text-foreground">
                  <Heart className="mr-1.5 inline h-4 w-4 text-rose-200" aria-hidden="true"/>What are you grateful for? <span className="text-muted-foreground">(optional)</span>
                </label>
                <VoiceTextarea onVoiceActivity={onVoiceActivity} disabled={!open || isSubmitting}
                  placeholder="Something or someone you appreciate today..."
                  id={`${fieldId}-gratitude`}
                  aria-describedby={`${fieldId}-gratitude-count`}
                  speechLabel="your gratitude" value={gratitude}
                  maxLength={MAX_REFLECTION_LENGTH}
                  onValueChange={setGratitude}
                  onFocus={handleTextareaFocus}
                  className="evening-reflection-input resize-none min-h-24"
                />
                <p id={`${fieldId}-gratitude-count`} className="text-xs text-muted-foreground text-right">{gratitude.length}/{MAX_REFLECTION_LENGTH}</p>
              </div>

              {/* Submit Button */}
              <Button
                onClick={handleSubmit}
                disabled={isDictating || !isValid || isSubmitting}
                className="evening-reflection-submit w-full h-12"
              >
                {isSubmitting ? (
                  "Saving..."
                ) : (
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4" />
                    Complete Reflection
                    <span className="text-xs px-2 py-0.5 rounded-full bg-white/20">+{SYSTEM_XP_REWARDS.EVENING_REFLECTION} XP</span>
                  </span>
                )}
              </Button>
            </div>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
};
