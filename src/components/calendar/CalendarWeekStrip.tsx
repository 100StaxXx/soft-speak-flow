import { useId, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { addDays, format, isSameDay, startOfWeek } from "date-fns";
import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

type Props = {
  selectedDate: Date;
  onDateSelect: (date: Date) => void;
  tasksPerDay: Record<string, number>;
};

/** Three adjacent weeks keep dates visible throughout a drag and its settling animation. */
export function CalendarWeekStrip({ selectedDate, onDateSelect, tasksPerDay }: Props) {
  const pillId = useId();
  const targetWeek = startOfWeek(selectedDate).getTime();
  const [anchorWeek, setAnchorWeek] = useState(targetWeek);
  const viewport = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const reduceMotion = useReducedMotion();
  const animation = useRef<ReturnType<typeof animate> | null>(null);
  const suppressClick = useRef(false);
  const gesture = useRef<{
    id: number; x: number; y: number; lastX: number; lastAt: number;
    velocity: number; horizontal: boolean;
  } | null>(null);
  const latest = useRef({ selectedDate, onDateSelect, targetWeek, anchorWeek });
  latest.current = { selectedDate, onDateSelect, targetWeek, anchorWeek };
  const paging = anchorWeek !== targetWeek;
  const direction = Math.sign(targetWeek - anchorWeek);

  useLayoutEffect(() => {
    animation.current?.stop();
    gesture.current = null;
    if (anchorWeek === targetWeek) {
      x.set(0);
      return () => animation.current?.stop();
    }
    const width = viewport.current?.getBoundingClientRect().width ?? 0;
    animation.current = animate(x, -Math.sign(targetWeek - anchorWeek) * width, {
      duration: reduceMotion ? 0 : 0.32,
      ease: [0.22, 1, 0.36, 1],
      onComplete: () => setAnchorWeek(targetWeek),
    });
    return () => animation.current?.stop();
  }, [anchorWeek, targetWeek, reduceMotion, x]);

  const settleBack = () => {
    animation.current?.stop();
    animation.current = animate(x, 0, {
      duration: reduceMotion ? 0 : 0.28,
      ease: [0.22, 1, 0.36, 1],
    });
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    gesture.current = null;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (!start.horizontal || cancelled) {
      settleBack();
      return;
    }
    const width = viewport.current?.getBoundingClientRect().width ?? 0;
    const distance = x.get();
    // A held drag is distance-based; a recent flick may finish a shorter gesture.
    const velocity = performance.now() - start.lastAt < 100 ? start.velocity : 0;
    const passedThreshold = Math.abs(distance) >= width * 0.22;
    const flicked = Math.abs(distance) > 20 && Math.abs(velocity) > 0.45
      && Math.sign(velocity) === Math.sign(distance);
    if (width > 0 && (passedThreshold || flicked)) {
      const next = addDays(selectedDate, distance < 0 ? 1 : -1);
      onDateSelect(next);
      if (startOfWeek(next).getTime() === targetWeek) settleBack();
    } else {
      settleBack();
    }
  };

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    let touch: { id: number; x: number; y: number; lastX: number; lastAt: number; velocity: number; horizontal: boolean } | null = null;
    const back = () => {
      animation.current?.stop();
      animation.current = animate(x, 0, { duration: reduceMotion ? 0 : .28, ease: [.22, 1, .36, 1] });
    };
    const start = (event: TouchEvent) => {
      touch = null;
      if (latest.current.anchorWeek !== latest.current.targetWeek) return;
      if (event.touches.length !== 1) { back(); return; }
      const point = event.touches[0];
      if (point.clientX < 24 || point.clientX > window.innerWidth - 24) return;
      animation.current?.stop();
      suppressClick.current = false;
      touch = { id: point.identifier, x: point.clientX - x.get(), y: point.clientY, lastX: point.clientX, lastAt: performance.now(), velocity: 0, horizontal: false };
    };
    const move = (event: TouchEvent) => {
      if (!touch || latest.current.anchorWeek !== latest.current.targetWeek) { touch = null; return; }
      if (event.touches.length !== 1) { touch = null; back(); return; }
      const point = event.touches[0];
      const dx = point.clientX - touch.x, dy = point.clientY - touch.y;
      if (!touch.horizontal) {
        if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { touch = null; back(); return; }
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        touch.horizontal = true;
        suppressClick.current = true;
      }
      if (event.cancelable) event.preventDefault();
      const now = performance.now();
      touch.velocity = (point.clientX - touch.lastX) / Math.max(1, now - touch.lastAt);
      touch.lastX = point.clientX; touch.lastAt = now;
      const width = element.getBoundingClientRect().width;
      x.set(Math.max(-width, Math.min(width, dx)));
    };
    const end = (event: TouchEvent) => {
      const previous = touch; touch = null;
      if (!previous?.horizontal) return;
      if (event.cancelable) event.preventDefault();
      const width = element.getBoundingClientRect().width, distance = x.get();
      const velocity = performance.now() - previous.lastAt < 100 ? previous.velocity : 0;
      const flick = Math.abs(distance) > 20 && Math.abs(velocity) > .45 && Math.sign(velocity) === Math.sign(distance);
      if (event.type !== 'touchcancel' && width > 0 && (Math.abs(distance) >= width * .22 || flick)) {
        const next = addDays(latest.current.selectedDate, distance < 0 ? 1 : -1);
        latest.current.onDateSelect(next);
        if (startOfWeek(next).getTime() === latest.current.targetWeek) back();
      } else back();
    };
    element.addEventListener('touchstart', start, { passive: true });
    element.addEventListener('touchmove', move, { passive: false });
    element.addEventListener('touchend', end, { passive: false });
    element.addEventListener('touchcancel', end, { passive: false });
    return () => {
      element.removeEventListener('touchstart', start); element.removeEventListener('touchmove', move);
      element.removeEventListener('touchend', end); element.removeEventListener('touchcancel', end);
    };
  }, [x, reduceMotion]);

  return <div
    ref={viewport}
    className="overflow-hidden touch-pan-y select-none"
    style={{ touchAction: "pan-y pinch-zoom" }}
    data-testid="journeys-mobile-date-strip"
    onPointerDown={event => {
      if (paging || event.pointerType === "touch") return;
      if (event.isPrimary === false) {
        gesture.current = null;
        settleBack();
        return;
      }
      if (event.button !== 0) return;
      animation.current?.stop();
      suppressClick.current = false;
      gesture.current = {
        id: event.pointerId, x: event.clientX - x.get(), y: event.clientY,
        lastX: event.clientX, lastAt: performance.now(), velocity: 0, horizontal: false,
      };
    }}
    onPointerMove={event => {
      const start = gesture.current;
      if (!start || start.id !== event.pointerId) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (!start.horizontal) {
        if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
          gesture.current = null;
          settleBack();
          return;
        }
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        start.horizontal = true;
        suppressClick.current = true;
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }
      const now = performance.now();
      start.velocity = (event.clientX - start.lastX) / Math.max(1, now - start.lastAt);
      start.lastX = event.clientX;
      start.lastAt = now;
      const width = event.currentTarget.getBoundingClientRect().width;
      x.set(Math.max(-width, Math.min(width, dx)));
    }}
    onPointerUp={event => finishDrag(event)}
    onPointerCancel={event => finishDrag(event, true)}
    onLostPointerCapture={event => finishDrag(event, true)}
    onClickCapture={event => {
      if ((suppressClick.current || paging) && event.detail !== 0) {
        event.preventDefault();
        event.stopPropagation();
      }
    }}
  >
    <motion.div className="flex cursor-grab active:cursor-grabbing" style={{ x }}>
      {[-1, 0, 1].map(offset => {
        // Today/month jumps use the actual destination in the incoming page.
        const week = paging && offset === direction ? new Date(targetWeek) : addDays(new Date(anchorWeek), offset * 7);
        return <div key={offset} aria-hidden={offset !== 0}
          ref={element => { element?.toggleAttribute("inert", offset !== 0); }}
          className="relative -left-full grid min-w-0 flex-[0_0_100%] grid-cols-7">
          {Array.from({ length: 7 }, (_, i) => addDays(week, i)).map(day => <button
            key={format(day, "yyyy-MM-dd")}
            tabIndex={offset === 0 ? 0 : -1}
            onClick={() => onDateSelect(day)}
            aria-label={format(day, "EEEE, MMMM d, yyyy")}
            aria-pressed={isSameDay(day, selectedDate)}
            aria-current={isSameDay(day, new Date()) ? "date" : undefined}
            className="flex min-h-[66px] flex-col items-center justify-center gap-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="text-[10px] font-medium uppercase text-foreground/70">{format(day, "EEEEE")}</span>
            <span className={cn("relative isolate flex h-8 w-8 items-center justify-center rounded-full text-base", isSameDay(day, selectedDate) ? "text-primary-foreground" : isSameDay(day, new Date()) ? "border-2 border-primary font-semibold text-foreground" : "text-foreground")}>{isSameDay(day, selectedDate) && <motion.span aria-hidden="true" layoutId={reduceMotion ? undefined : pillId + offset} transition={{ duration: 0.18 }} className="absolute inset-0 -z-10 rounded-full bg-primary" />}{format(day, "d")}</span>
            <span className={cn("h-1 w-1 rounded-full", tasksPerDay[format(day, "yyyy-MM-dd")] ? "bg-primary" : "bg-transparent")} />
          </button>)}
        </div>;
      })}
    </motion.div>
  </div>;
}
