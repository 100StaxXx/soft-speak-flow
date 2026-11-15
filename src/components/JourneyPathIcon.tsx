import type { SVGProps } from "react";

/** A winding path that tapers toward the horizon, drawn for navigation sizes. */
export function JourneyPathIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" {...props}>
      <path d="M3 22C1 16 7 13 11 11C17 8 9 6 13 2H15C13 6 21 7 19 11C17 15 10 17 16 22Z" />
    </svg>
  );
}
