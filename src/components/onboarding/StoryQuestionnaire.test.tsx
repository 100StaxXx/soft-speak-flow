import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StoryQuestionnaire, type OnboardingAnswer } from "./StoryQuestionnaire";

vi.mock("framer-motion", async () => {
  const React = await import("react");

  const motion = new Proxy(
    {},
    {
      get: (_target, key) => {
        const tag = typeof key === "string" ? key : "div";
        return ({ children, ...props }: any) => React.createElement(tag, props, children);
      },
    },
  );

  return {
    motion,
    AnimatePresence: ({ children }: { children: unknown }) => <>{children}</>,
    useReducedMotion: () => false,
  };
});

const renderQuestionnaire = (
  isSubmitting = false,
  initialAnswers: OnboardingAnswer[] = [],
  faction: "starfall" | "void" | "stellar" = "stellar",
) => {
  const onComplete = vi.fn();
  render(
    <StoryQuestionnaire
      faction={faction}
      onComplete={onComplete}
      isSubmitting={isSubmitting}
      initialAnswers={initialAnswers}
    />,
  );

  return { onComplete };
};

const clickContinue = () => {
  fireEvent.click(screen.getByRole("button", { name: /continue/i }));
};

const answerCurrentQuestion = (answerName: RegExp | string) => {
  fireEvent.click(screen.getByRole("button", { name: answerName }));
  clickContinue();
};

describe("StoryQuestionnaire", () => {
  it("disables back, answer buttons, and continue while submitting", () => {
    const { onComplete } = renderQuestionnaire(true);

    const backButton = screen.getByRole("button", { name: /back/i });
    const firstOption = screen.getByRole("button", { name: /\bman\b/i });
    const continueButton = screen.getByRole("button", { name: /continue/i });

    expect(backButton).toBeDisabled();
    expect(firstOption).toBeDisabled();
    expect(continueButton).toBeDisabled();

    fireEvent.click(firstOption);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("selects an answer first and advances only after continue", () => {
    renderQuestionnaire();

    const firstOption = screen.getByRole("button", { name: /woman/i });
    const continueButton = screen.getByRole("button", { name: /continue/i });

    expect(firstOption).toHaveAttribute("aria-pressed", "false");
    expect(continueButton).toBeDisabled();

    fireEvent.touchStart(firstOption);

    expect(screen.getByRole("button", { name: /woman/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /continue/i })).not.toBeDisabled();
    expect(screen.getByText(/would you prefer your guide/i)).toBeInTheDocument();

    fireEvent.touchStart(screen.getByRole("button", { name: /continue/i }));

    expect(screen.getByText(/what do you want to work on right now/i)).toBeInTheDocument();
  });

  it("ignores a delayed press from the previous question after advancing", () => {
    renderQuestionnaire();

    fireEvent.click(screen.getByRole("button", { name: /woman/i }));
    const firstQuestionContinue = screen.getByRole("button", { name: /continue/i });
    fireEvent.click(firstQuestionContinue);

    expect(screen.getByText(/what do you want to work on right now/i)).toBeInTheDocument();

    fireEvent.click(firstQuestionContinue);

    expect(screen.getByText(/what do you want to work on right now/i)).toBeInTheDocument();
    expect(screen.queryByText(/how do you want guidance to feel/i)).not.toBeInTheDocument();
  });

  it("falls back instead of crashing when a runtime faction value is unrecognized", () => {
    renderQuestionnaire(false, [], "legacy_faction" as any);

    expect(screen.getByText(/would you prefer your guide/i)).toBeInTheDocument();
    expect(screen.getByText(/the stars align to reveal your guide/i)).toBeInTheDocument();
  });

  it("restores the previous selection when moving back", () => {
    renderQuestionnaire();

    answerCurrentQuestion(/woman/i);
    fireEvent.click(screen.getByRole("button", { name: /emotions & healing/i }));
    clickContinue();

    fireEvent.click(screen.getByRole("button", { name: /back/i }));

    expect(screen.getByText(/what do you want to work on right now/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /emotions & healing/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /continue/i })).not.toBeDisabled();
  });

  it("resumes at the next unanswered question when initial answers are provided", () => {
    renderQuestionnaire(false, [
      {
        questionId: "visual_persona",
        optionId: "visual_persona_female",
        answer: "Female",
        tags: ["visual_persona_female"],
      },
      {
        questionId: "mentor_energy",
        optionId: "feminine_presence",
        answer: "Woman",
        tags: ["feminine_preference"],
      },
      {
        questionId: "focus_area",
        optionId: "clarity_mindset",
        answer: "Clarity & mindset",
        tags: ["calm", "discipline"],
      },
    ]);

    expect(screen.getByText(/how do you want guidance to feel/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /back/i }));
    expect(screen.getByText(/what do you want to work on right now/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /clarity & mindset/i })).toHaveAttribute("aria-pressed", "true");
  });

  it("aligns legacy saved answers by question id instead of index", () => {
    renderQuestionnaire(false, [
      {
        questionId: "mentor_energy",
        optionId: "feminine_presence",
        answer: "Woman",
        tags: ["feminine_preference"],
      },
      {
        questionId: "focus_area",
        optionId: "clarity_mindset",
        answer: "Clarity & mindset",
        tags: ["calm", "discipline"],
      },
    ]);

    expect(screen.getByText(/how do you want guidance to feel/i)).toBeInTheDocument();
  });

  it("dedupes touchstart and click on the final continue action", () => {
    const { onComplete } = renderQuestionnaire();

    answerCurrentQuestion(/woman/i);
    answerCurrentQuestion(/clarity & mindset/i);
    answerCurrentQuestion(/gentle & compassionate/i);
    answerCurrentQuestion(/clear principles and logic/i);
    expect(screen.getByRole("button", { name: /I'm a student/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /My schedule changes often/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /My schedule is flexible/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /I run a business|building something after work/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /i work regular hours/i }));

    const continueButton = screen.getByRole("button", { name: /continue/i });
    fireEvent.touchStart(continueButton);
    fireEvent.click(continueButton);

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith([
      expect.objectContaining({ questionId: "mentor_energy", optionId: "feminine_presence" }),
      expect.objectContaining({ questionId: "focus_area", optionId: "clarity_mindset" }),
      expect.objectContaining({ questionId: "guidance_tone", optionId: "gentle_compassionate" }),
      expect.objectContaining({ questionId: "progress_style", optionId: "principles_logic" }),
      expect.objectContaining({ questionId: "schedule_archetype", optionId: "nine_to_five" }),
    ]);
  });

  it("dedupes pointerdown and click on the final continue action", () => {
    const { onComplete } = renderQuestionnaire();

    answerCurrentQuestion(/woman/i);
    answerCurrentQuestion(/clarity & mindset/i);
    answerCurrentQuestion(/gentle & compassionate/i);
    answerCurrentQuestion(/clear principles and logic/i);
    fireEvent.click(screen.getByRole("button", { name: /i work regular hours/i }));

    const continueButton = screen.getByRole("button", { name: /continue/i });
    fireEvent.pointerDown(continueButton, { pointerType: "mouse" });
    fireEvent.click(continueButton);

    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});


it("allows several focus choices, deselection and back navigation without losing them", () => {
  const { onComplete } = renderQuestionnaire();
  answerCurrentQuestion(/no preference/i);
  fireEvent.click(screen.getByRole("button", { name: /clarity & mindset/i }));
  fireEvent.click(screen.getByRole("button", { name: /discipline & performance/i }));
  expect(screen.getByRole("button", { name: /clarity & mindset/i })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: /discipline & performance/i })).toHaveAttribute("aria-pressed", "true");
  clickContinue();
  fireEvent.click(screen.getByRole("button", { name: /back/i }));
  expect(screen.getByRole("button", { name: /discipline & performance/i })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: /clarity & mindset/i }));
  fireEvent.click(screen.getByRole("button", { name: /discipline & performance/i }));
  expect(screen.getByRole("button", { name: /continue/i })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /confidence & self-belief/i }));
  fireEvent.click(screen.getByRole("button", { name: /emotions & healing/i }));
  clickContinue();
  answerCurrentQuestion(/gentle & compassionate/i);
  answerCurrentQuestion(/emotional reassurance/i);
  answerCurrentQuestion(/i work regular hours/i);
  const focus = onComplete.mock.calls[0][0].find((answer: OnboardingAnswer) => answer.questionId === 'focus_area');
  expect(focus.optionIds).toEqual(['emotions_healing', 'confidence_self_belief']);
  expect(focus.tags).toEqual(['healing', 'supportive', 'confidence']);
});

it("restores multiple focus choices while accepting old single-choice saved answers", () => {
  renderQuestionnaire(false, [{questionId:'mentor_energy',optionId:'either_works',answer:'No preference',tags:[]}, {questionId:'focus_area',optionId:'clarity_mindset',optionIds:['clarity_mindset','confidence_self_belief'],answer:'Saved focuses',tags:[]}]);
  fireEvent.click(screen.getByRole('button',{name:/back/i}));
  expect(screen.getByRole('button',{name:/clarity & mindset/i})).toHaveAttribute('aria-pressed','true');
  expect(screen.getByRole('button',{name:/confidence & self-belief/i})).toHaveAttribute('aria-pressed','true');
});


it("keeps a readable accessible name when a multi-choice answer is selected and deselected", () => {
  renderQuestionnaire();
  answerCurrentQuestion(/no preference/i);
  fireEvent.click(screen.getByRole("button", { name: "A Clarity & mindset" }));
  const selected = screen.getByRole("button", { name: /Clarity & mindset/ });
  expect(selected).toHaveAttribute("aria-pressed", "true");
  expect(selected).toHaveAccessibleName("A Clarity & mindset");
  fireEvent.click(selected);
  const deselected = screen.getByRole("button", { name: /Clarity & mindset/ });
  expect(deselected).toHaveAccessibleName("A Clarity & mindset");
  expect(deselected).toHaveAttribute("aria-pressed", "false");
});
