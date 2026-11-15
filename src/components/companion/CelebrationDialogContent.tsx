import type { ReactNode } from "react";
import { ChevronLeft, MoreHorizontal, Sparkles, X } from "lucide-react";
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import "./celebration.css";

/** Presentation only: no generation, tracking, or user data requests. */
export function CelebrationDialogContent(
  { page, title, optionsLabel, onOptions, children }: {
    page: "player" | "menu" | "history" | "settings";
    title: string;
    optionsLabel: string;
    onOptions: () => void;
    children: ReactNode;
  },
) {
  return (
    <DialogContent
      hideCloseButton
      className="celebration-dialog max-h-[90dvh] w-[calc(100%-2rem)] max-w-md gap-3 overflow-y-auto rounded-[2rem] p-4 text-white sm:rounded-[2rem] sm:p-5"
    >
      <header className="relative grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-1">
        <button
          type="button"
          className="celebration-icon"
          aria-label={optionsLabel}
          onClick={onOptions}
        >
          {page === "player"
            ? <MoreHorizontal className="h-5 w-5" />
            : <ChevronLeft className="h-5 w-5" />}
        </button>
        <div className="min-w-0 text-center">
          <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.22em] text-amber-100/65">
            {page === "player" ? "Our little moment" : "Little treasures"}
          </p>
          <DialogTitle className="celebration-title text-[22px] font-normal leading-tight tracking-normal">
            {page === "settings"
              ? "Evening moments"
              : page === "history"
              ? "Your little collection"
              : page === "menu"
              ? "Make it your own"
              : title}
          </DialogTitle>
        </div>
        <DialogClose
          className="celebration-icon"
          aria-label="Close celebration"
        >
          <X className="h-4 w-4" />
        </DialogClose>
      </header>
      <div className="celebration-divider" aria-hidden="true">
        <span />
        <Sparkles className="h-4 w-4" />
        <span />
      </div>
      <DialogDescription className="sr-only">
        A short companion celebration based on your day. Playback never changes
        your tasks or XP.
      </DialogDescription>
      {children}
    </DialogContent>
  );
}
