import type { CSSProperties } from "react";
import { CompanionHabitat } from "./CompanionHabitat";
import { COMPANION_HABITATS } from "@/shared/companionHabitat";
import "./celebrationHabitatMotion.css";

type Props = { element?: string | null; stage: number; active: boolean };

function habitatElement(element: Props["element"]) {
  const key = element?.trim().toLowerCase() ?? "";
  return Object.hasOwn(COMPANION_HABITATS, key) ? key : "neutral";
}

/** Slow movement of the existing habitat only, never the companion portrait. */
export function CelebrationHabitatBackdrop({ element, stage, active }: Props) {
  return (
    <div
      className="celebration-habitat-motion celebration-habitat-backdrop"
      data-testid="celebration-habitat-backdrop"
      data-active={active}
      aria-hidden="true"
    >
      <div className="celebration-habitat-pan">
        <CompanionHabitat element={element} stage={stage} />
      </div>
    </div>
  );
}

/** Edge-weighted atmosphere remains visible with both cutouts and saved video. */
export function CelebrationHabitatAtmosphere(
  { element, stage, active }: Props,
) {
  if (!Number.isFinite(stage) || stage < 1) return null;
  return (
    <div
      className="celebration-habitat-motion celebration-habitat-atmosphere"
      data-testid="celebration-habitat-atmosphere"
      data-element={habitatElement(element)}
      data-active={active}
      aria-hidden="true"
    >
      <div className="celebration-habitat-sky" />
      <div className="celebration-habitat-ground" />
      {Array.from(
        { length: 10 },
        (_, index) => (
          <span
            key={index}
            className="celebration-habitat-particle"
            style={{
              left: `${3 + (index * 29) % 94}%`,
              top: `${(index * 19) % 95}%`,
              "--particle-duration": `${5 + (index * 3) % 5}s`,
              "--particle-delay": `${-((index * 7) % 9)}s`,
              "--particle-drift": `${
                (index % 2 ? 1 : -1) * (10 + index * 2)
              }px`,
              "--particle-size": `${2 + index % 3}px`,
            } as CSSProperties}
          />
        ),
      )}
    </div>
  );
}
