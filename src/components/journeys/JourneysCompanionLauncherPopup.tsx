import { useEffect, useId, useState, type ComponentProps } from "react";
import { ArrowUpRight, Compass, Flag, Shield, Plus, Sparkles, Timer, X } from "lucide-react";
import { PopoverContent } from "@/components/ui/popover";
import { readSafeAreaInsetPx, type FABPopupAlignment } from "@/hooks/useDraggableFAB";
import "./companionQuickActions.css";

export interface CompanionQuickAction {
  id: "quest" | "plan-day" | "focus" | "resist";
  label: string;
  description: string;
  disabled?: boolean;
}

interface Props {
  id?: string;
  alignment: FABPopupAlignment;
  companionLabel: string;
  options: CompanionQuickAction[];
  onSelect: (option: CompanionQuickAction) => void;
  onClose: () => void;
  onNewGoal?: () => void;
  onInteractOutside?: ComponentProps<typeof PopoverContent>["onInteractOutside"];
  onCloseAutoFocus?: ComponentProps<typeof PopoverContent>["onCloseAutoFocus"];
}

const ICONS = { quest: Plus, "plan-day": Compass, focus: Timer, resist: Shield };

export function JourneysCompanionLauncherPopup({
  id, alignment, companionLabel, options, onSelect, onClose, onNewGoal,
  onInteractOutside, onCloseAutoFocus,
}: Props) {
  const titleId = useId();
  const descriptionId = useId();
  const [viewport, setViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  useEffect(() => {
    const resize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  const isShortWide = viewport.height < 480 && viewport.width >= 600;
  const side = isShortWide
    ? alignment.horizontal === "right" ? "left" : "right"
    : alignment.vertical === "bottom" ? "top" : "bottom";
  return (
    <PopoverContent id={id} side={side}
      align={isShortWide ? "center" : alignment.horizontal === "right" ? "end" : "start"} sideOffset={12}
      collisionPadding={{ top: 16 + readSafeAreaInsetPx("top"), bottom: 16 + readSafeAreaInsetPx("bottom"), left: 16 + readSafeAreaInsetPx("left"), right: 16 + readSafeAreaInsetPx("right") }}
      className="companion-quick-panel" aria-labelledby={titleId} aria-describedby={descriptionId}
      data-testid="journeys-companion-launcher-popup" data-popup-horizontal={alignment.horizontal}
      data-popup-vertical={alignment.vertical} onInteractOutside={onInteractOutside} onCloseAutoFocus={onCloseAutoFocus}>
      <div className="companion-quick-constellation" aria-hidden="true"><i /><i /><i /></div>
      <header className="companion-quick-header">
        <div>
          <p className="companion-quick-eyebrow"><Sparkles size={12} aria-hidden="true" /> QUICK ACTIONS</p>
          <h2 id={titleId}>Your next adventure</h2>
          <p id={descriptionId}>A little progress. A little possibility.</p>
        </div>
        <button type="button" onClick={onClose} className="companion-quick-close" aria-label="Close quick actions"><X size={18} /></button>
      </header>
      <div className="companion-quick-grid">
        {options.map(option => {
          const Icon = ICONS[option.id];
          return <button key={option.id} type="button" disabled={option.disabled}
            className="companion-quick-tile" data-action={option.id} onClick={() => onSelect(option)}
            data-tour={`companion-launcher-option-${option.id}`} data-tour-shape="rounded-rect"
            data-testid={`journeys-companion-launcher-option-${option.id}`}>
            <span className="companion-quick-tile-top" aria-hidden="true">
              <span className="companion-quick-icon"><Icon size={22} strokeWidth={1.7} /></span>
              <ArrowUpRight className="companion-quick-arrow" size={15} />
            </span>
            <span className="companion-quick-label">{option.label}</span>
            <span className="companion-quick-description">{option.description}</span>
          </button>;
        })}
      </div>
      {onNewGoal && <button type="button" className="companion-quick-tutorial" onClick={onNewGoal}
        data-tour="companion-launcher-option-goal" data-testid="journeys-companion-launcher-option-goal">
        <Flag size={16} aria-hidden="true" /> New goal <ArrowUpRight size={14} aria-hidden="true" />
      </button>}
      <footer className="companion-quick-footer"><span aria-hidden="true">✦</span><span title={companionLabel}>{companionLabel} at your side</span><span aria-hidden="true">✦</span></footer>
    </PopoverContent>
  );
}
