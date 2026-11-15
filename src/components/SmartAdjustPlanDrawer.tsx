import type { PlannedRitual, RitualCompletion } from "@/utils/ritualPlan";
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import "./journey/smartAdjustPlan.css";
import { 
  Wand2, 
  Loader2,
  Sparkles,
  AlertCircle,
  Check,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  Plus,
  Minus,
  Settings2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn, formatDisplayLabel, stripMarkdown } from "@/lib/utils";
import { useAdjustEpicPlan, type AdjustmentSuggestion } from "@/hooks/useAdjustEpicPlan";
import { SmartRitualAdvisor } from "@/components/journey/SmartRitualAdvisor";
import { useCompanion } from "@/hooks/useCompanion";
import {
  COMPANION_FROSTED_PLANNER_DARK_CLASS,
  getCompanionFrostedThemeStyle,
} from "@/lib/companionFrostedTheme";

interface SmartAdjustPlanDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  epicId: string;
  epicTitle: string;
  habits?: PlannedRitual[];
  completionData?: RitualCompletion[];
  historyReady?: boolean;
  companionFrostedThemeStyle?: CSSProperties;
}

export const SmartAdjustPlanDrawer = memo(function SmartAdjustPlanDrawer({ 
  open, 
  onOpenChange, 
  epicId, 
  epicTitle,
  habits = [],
  completionData,
  historyReady,
  companionFrostedThemeStyle,
}: SmartAdjustPlanDrawerProps) {
  const pending = useRef(false);
  const session = useRef(0);
  const [step, setStep] = useState<'input' | 'preview' | 'saving'>('input');
  const [adjustmentText, setAdjustmentText] = useState('');
  const [showSmartAdvisor, setShowSmartAdvisor] = useState(true);
  
  const {
    suggestions,
    analysis,
    encouragement,
    epicStatus,
    isLoading,
    error,
    generateAdjustments,
    toggleSuggestion,
    getSelectedSuggestions,
    applyAdjustments,
    reset,
  } = useAdjustEpicPlan();
  const { companion } = useCompanion();
  const resolvedCompanionFrostedThemeStyle = useMemo(
    () => companionFrostedThemeStyle ?? getCompanionFrostedThemeStyle(companion?.favorite_color),
    [companionFrostedThemeStyle, companion?.favorite_color],
  );

  const handleSmartAdjustment = (text: string) => {
    setAdjustmentText(text);
    setShowSmartAdvisor(false);
  };

  // Closing or switching campaigns invalidates an outstanding preview request.
  useEffect(() => {
    session.current += 1;
    pending.current = false;
    setStep('input');
    setAdjustmentText('');
    setShowSmartAdvisor(true);
    reset();
  }, [open, epicId, reset]);

  const handleGenerateSuggestions = async () => {
    if (!adjustmentText.trim() || pending.current) return;
    pending.current = true;
    const currentSession = session.current;
    try {
      const success = await generateAdjustments(epicId, 'custom', {
        customRequest: adjustmentText.trim(),
      });
      if (success && currentSession === session.current) setStep('preview');
    } finally {
      if (currentSession === session.current) pending.current = false;
    }
  };

  const handleApply = async () => {
    if (pending.current || !getSelectedSuggestions().length) return;
    pending.current = true;
    const currentSession = session.current;
    setStep('saving');
    try {
      const success = await applyAdjustments(epicId, 'custom', adjustmentText.trim());
      if (currentSession !== session.current) return;
      if (success) {
        pending.current = false;
        handleClose();
      } else {
        setStep('preview');
      }
    } finally {
      if (currentSession === session.current) pending.current = false;
    }
  };

  const handleClose = () => {
    if (step === 'saving') return;
    session.current += 1;
    pending.current = false;
    setStep('input');
    setAdjustmentText('');
    setShowSmartAdvisor(true);
    reset();
    onOpenChange(false);
  };

  const handleBack = () => {
    if (step === 'preview') {
      setStep('input');
    }
  };

  const getSuggestionIcon = (suggestion: AdjustmentSuggestion) => {
    switch (suggestion.action) {
      case 'add': return <Plus className="h-4 w-4 text-green-500" />;
      case 'remove': return <Minus className="h-4 w-4 text-red-500" />;
      default: return <Settings2 className="h-4 w-4 text-amber-200" />;
    }
  };

  return (
    <Drawer
      open={open}
      onOpenChange={(nextOpen) => { if (!nextOpen) handleClose(); }}
      dismissible={step !== 'saving'}
      handleOnly={true}
      shouldScaleBackground={false}
      repositionInputs={false}
    >
      <DrawerContent
        className={cn(COMPANION_FROSTED_PLANNER_DARK_CLASS, "smart-adjust-plan")}
        data-testid="smart-adjust-plan-drawer-content"
        style={resolvedCompanionFrostedThemeStyle}
      >
        <DrawerHeader className="smart-adjust-header">
          <p className="smart-adjust-eyebrow">A little room to grow</p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DrawerTitle className="smart-adjust-title font-cinzel flex items-center gap-3">
              <Wand2 className="h-6 w-6 shrink-0 text-amber-200" />
              Smart Adjust Plan
            </DrawerTitle>
            {epicStatus && (
              <Badge 
                variant="outline" 
                className={cn(
                  "text-xs",
                  epicStatus.progressDelta >= 0 
                    ? "border-green-500/50 text-green-500"
                    : "border-amber-500/50 text-amber-500",
                )}
              >
                {epicStatus.progressDelta >= 0 ? (
                  <TrendingUp className="w-3 h-3 mr-1" />
                ) : (
                  <TrendingDown className="w-3 h-3 mr-1" />
                )}
                {epicStatus.progressDelta >= 0 ? 'On track' : 'Behind'}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {step === 'input' && 'Shape your rituals around the life you’re living.'}
            {step === 'preview' && 'Review and apply the suggested changes'}
            {step === 'saving' && 'Applying changes...'}
          </p>
        </DrawerHeader>

        <div className="smart-adjust-body">
          {error && <p role="alert" className="smart-adjust-error">{error}</p>}
          <AnimatePresence mode="wait">
            {step === 'input' && (
              <motion.div
                key="input"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-4 pb-4"
              >
                {/* Smart Ritual Advisor */}
                {showSmartAdvisor && habits.length > 0 && (
                  <SmartRitualAdvisor
                    habits={habits}
                    completionData={completionData}
                    historyReady={historyReady}
                    onSelectAdjustment={handleSmartAdjustment}
                    onDismiss={() => setShowSmartAdvisor(false)}
                    variant="inline"
                    className="smart-adjust-advisor"
                  />
                )}

                {/* Custom Adjustment Text */}
                <div>
                  <label htmlFor="smart-adjust-request" className="text-xs font-medium text-muted-foreground mb-2 block">
                    Describe your changes
                  </label>
                  <Textarea
                    id="smart-adjust-request"
                    maxLength={2000}
                    disabled={isLoading}
                    value={adjustmentText}
                    onChange={(e) => setAdjustmentText(e.target.value)}
                    placeholder="e.g., I want to add a morning meditation habit, or make my current habits easier..."
                    className="smart-adjust-field min-h-[112px] resize-none"
                  />
                </div>

                {/* Current Stats */}
                <div className="smart-adjust-panel rounded-2xl p-4 space-y-1">
                  <div className="text-xs text-muted-foreground">Current campaign</div>
                  <div className="text-sm font-medium">{epicTitle}</div>
                  <div className="flex gap-3 text-xs text-muted-foreground">
                    <span>{habits.length} rituals</span>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 'preview' && (
              <motion.div
                key="preview"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-4 pb-4"
              >
                {/* Epic Status Summary */}
                {epicStatus && (
                  <Card className="smart-adjust-panel p-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Progress</span>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{Math.round(epicStatus.actualProgress)}%</span>
                        {epicStatus.progressDelta >= 0 ? (
                          <Badge variant="secondary" className="text-emerald-300 bg-green-500/10">
                            <TrendingUp className="h-3 w-3 mr-1" />
                            On track
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-amber-200 bg-amber-500/10">
                            <TrendingDown className="h-3 w-3 mr-1" />
                            Behind
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {epicStatus.daysRemaining} days remaining
                    </div>
                  </Card>
                )}

                {/* Analysis */}
                {analysis && (
                  <p className="text-sm text-muted-foreground">
                    {analysis}
                  </p>
                )}

                {/* Suggestions List */}
                {suggestions.length > 0 ? (
                  <div>
                    <div className="text-xs font-medium text-muted-foreground mb-2">
                      Suggested changes ({suggestions.length})
                    </div>
                    <div className="space-y-3">
                      {suggestions.map((suggestion) => (
                        <Card
                          key={suggestion.id}
                          className={cn(
                            "smart-adjust-suggestion p-4 cursor-pointer transition-colors",
                            suggestion.selected
                              ? "is-selected"
                              : ""
                          )}
                          role="checkbox"
                          aria-checked={!!suggestion.selected}
                          tabIndex={0}
                          onKeyDown={(event) => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); toggleSuggestion(suggestion.id); } }}
                          onClick={() => toggleSuggestion(suggestion.id)}
                        >
                          <div className="flex items-start gap-3">
                            <div className={cn(
                              "flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center",
                              suggestion.selected 
                                ? "bg-amber-200 text-slate-950"
                                : "bg-secondary"
                            )}>
                              {suggestion.selected ? (
                                <Check className="h-4 w-4" />
                              ) : (
                                getSuggestionIcon(suggestion)
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <span className="font-medium text-sm">{suggestion.title}</span>
                                <Badge variant="outline" className="text-xs">
                                  {formatDisplayLabel(suggestion.type)}
                                </Badge>
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {stripMarkdown(suggestion.description)}
                              </p>
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground smart-adjust-panel rounded-2xl p-4">
                    <AlertCircle className="w-4 h-4" />
                    No suggestions yet. Try a different request.
                  </div>
                )}

                <p className="text-xs text-muted-foreground leading-relaxed">
                  Changes apply to your campaign. Quests already in Agenda keep their scheduled times.
                </p>

                {/* Comparison */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="smart-adjust-panel rounded-2xl p-4 text-center">
                    <div className="text-lg font-bold">{habits.length}</div>
                    <div className="text-[10px] text-muted-foreground">Current rituals</div>
                  </div>
                  <div className="smart-adjust-panel smart-adjust-comparison rounded-2xl p-4 text-center">
                    <div className="text-lg font-bold text-amber-200">
                      {habits.length + suggestions.filter(s => s.action === 'add' && s.selected).length - suggestions.filter(s => s.action === 'remove' && s.selected).length}
                    </div>
                    <div className="text-[10px] text-muted-foreground">After changes</div>
                  </div>
                </div>

                {/* Encouragement */}
                {encouragement && (
                  <p className="text-sm text-amber-200 italic text-center">
                    "{encouragement}"
                  </p>
                )}
              </motion.div>
            )}

            {step === 'saving' && (
              <motion.div
                key="saving"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col items-center justify-center py-12"
              >
                <Loader2 className="w-8 h-8 animate-spin text-amber-200 mb-3" />
                <p className="text-sm text-muted-foreground">Updating your rituals...</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <DrawerFooter className="smart-adjust-footer">
          {step === 'input' && (
            <div className="smart-adjust-actions">
              <Button variant="outline" className="smart-adjust-secondary" onClick={handleClose}>
                Cancel
              </Button>
              <Button 
                className="smart-adjust-primary gap-2"
                onClick={handleGenerateSuggestions}
                disabled={isLoading || !adjustmentText.trim()}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Get Suggestions
                  </>
                )}
              </Button>
            </div>
          )}

          {step === 'preview' && (
            <div className="smart-adjust-actions">
              <Button variant="outline" className="smart-adjust-secondary" onClick={handleBack}>
                Back
              </Button>
              <Button 
                className="smart-adjust-primary gap-2"
                onClick={handleApply}
                disabled={getSelectedSuggestions().length === 0}
              >
                Apply {getSelectedSuggestions().length} Change{getSelectedSuggestions().length !== 1 ? 's' : ''}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
});
