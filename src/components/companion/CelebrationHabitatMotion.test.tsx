import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  CelebrationHabitatAtmosphere,
  CelebrationHabitatBackdrop,
} from "./CelebrationHabitatMotion";
import {
  COMPANION_HABITATS,
  getCompanionHabitatPath,
} from "@/shared/companionHabitat";

describe("Celebration habitat motion", () => {
  for (const element of Object.keys(COMPANION_HABITATS)) {
    it.each([1, 5, 13, 21, 36, 56, 81])(
      `${element} keeps the matching habitat at level %s`,
      (stage) => {
        const view = render(
          <>
            <CelebrationHabitatBackdrop
              element={element}
              stage={stage}
              active
            />
            <CelebrationHabitatAtmosphere
              element={element}
              stage={stage}
              active
            />
          </>,
        );
        expect(screen.getByTestId("companion-habitat").querySelector("img"))
          .toHaveAttribute("src", getCompanionHabitatPath(element, stage));
        const atmosphere = screen.getByTestId("celebration-habitat-atmosphere");
        expect(atmosphere).toHaveAttribute("data-element", element);
        expect(atmosphere).toHaveAttribute("data-active", "true");
        expect(atmosphere).toHaveAttribute("aria-hidden", "true");
        expect(atmosphere.querySelectorAll(".celebration-habitat-particle"))
          .toHaveLength(10);
        expect(view.container.querySelector("video,canvas")).toBeNull();
      },
    );
  }
  it("pauses in place without unmounting the scenery or particles", () => {
    const view = render(
      <>
        <CelebrationHabitatBackdrop element="ice" stage={1} active />
        <CelebrationHabitatAtmosphere element="ice" stage={1} active />
      </>,
    );
    const habitat = screen.getByTestId("companion-habitat");
    const atmosphere = screen.getByTestId("celebration-habitat-atmosphere");
    const particle = atmosphere.querySelector("span");
    view.rerender(
      <>
        <CelebrationHabitatBackdrop element="ice" stage={1} active={false} />
        <CelebrationHabitatAtmosphere element="ice" stage={1} active={false} />
      </>,
    );
    expect(screen.getByTestId("companion-habitat")).toBe(habitat);
    expect(screen.getByTestId("celebration-habitat-backdrop")).toHaveAttribute(
      "data-active",
      "false",
    );
    expect(atmosphere).toHaveAttribute("data-active", "false");
    expect(atmosphere.querySelector("span")).toBe(particle);
  });
  it("normalizes element names and uses safe neutral atmosphere for unknown elements", () => {
    const view = render(
      <CelebrationHabitatAtmosphere element=" ICE " stage={1} active />,
    );
    expect(screen.getByTestId("celebration-habitat-atmosphere"))
      .toHaveAttribute("data-element", "ice");
    view.rerender(
      <CelebrationHabitatAtmosphere element="unknown" stage={1} active />,
    );
    expect(screen.getByTestId("celebration-habitat-atmosphere"))
      .toHaveAttribute("data-element", "neutral");
  });
  it("does not add environment effects to eggs or invalid stages", () => {
    const view = render(
      <CelebrationHabitatAtmosphere element="fire" stage={0} active />,
    );
    expect(view.container).toBeEmptyDOMElement();
    view.rerender(
      <CelebrationHabitatAtmosphere element="fire" stage={NaN} active />,
    );
    expect(view.container).toBeEmptyDOMElement();
  });
});
