import { useRef, type TouchEvent, type MouseEvent } from "react";

const INTERACTIVE = 'button, a, input, textarea, select, [role="button"], [contenteditable="true"], [draggable="true"], [data-quest-card-shell], [data-quest-dragging], [data-week-swipe-ignore]';

/** Touch-only paging. A vertical gesture or long press can never become a week swipe. */
export function useWeekSwipe(onSwipe: (direction: -1 | 1) => void, { enabled = true, allowButtons = false } = {}) {
  const gesture = useRef<{ x: number; y: number; at: number } | null>(null);
  const suppressClickUntil = useRef(0);
  return {
    onTouchStartCapture(event: TouchEvent<HTMLElement>) {
      gesture.current = null;
      if (!enabled || event.touches.length !== 1) return;
      const target = event.target as Element;
      if (!allowButtons && target.closest(INTERACTIVE)) return;
      const touch = event.touches[0];
      // Leave iOS's screen-edge navigation alone.
      if (touch.clientX < 24 || touch.clientX > window.innerWidth - 24) return;
      gesture.current = { x: touch.clientX, y: touch.clientY, at: Date.now() };
    },
    onTouchMoveCapture(event: TouchEvent<HTMLElement>) {
      const start = gesture.current;
      if (!start) return;
      if (event.touches.length !== 1) { gesture.current = null; return; }
      const dx = Math.abs(event.touches[0].clientX - start.x);
      const dy = Math.abs(event.touches[0].clientY - start.y);
      if (dy > 18 && dy > dx) gesture.current = null;
    },
    onTouchEndCapture(event: TouchEvent<HTMLElement>) {
      const start = gesture.current;
      gesture.current = null;
      if (!enabled || !start || event.changedTouches.length !== 1) return;
      const dx = event.changedTouches[0].clientX - start.x;
      const dy = event.changedTouches[0].clientY - start.y;
      if (Date.now() - start.at > 550 || Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.7) return;
      suppressClickUntil.current = Date.now() + 400;
      onSwipe(dx < 0 ? 1 : -1);
    },
    onTouchCancelCapture() { gesture.current = null; },
    onClickCapture(event: MouseEvent<HTMLElement>) {
      if (event.detail !== 0 && Date.now() < suppressClickUntil.current) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };
}
