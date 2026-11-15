import { describe, expect, it } from "vitest";
import { generateMentorExplanation, getMentorExplanationAnswers } from "./mentorExplanation";

const mentor = {
  id: "mentor-1",
  slug: "sage",
  name: "The Sage",
  short_title: "Quiet Clarity",
  tone_description: "Direct and calm",
  target_user: "users who need structure",
  themes: ["discipline", "focus"],
};

describe("generateMentorExplanation", () => {
  it("uses current questionnaire keys (focus_area + guidance_tone + mentor_energy)", () => {
    const result = generateMentorExplanation(mentor, {
      focus_area: "discipline",
      guidance_tone: "supportive",
      mentor_energy: "masculine_preference",
    });

    expect(result.paragraph).toContain("You're focused on building discipline");
    expect(result.paragraph).toContain("prefer supportive growth");
    expect(result.paragraph).toContain("asked for a man as your guide");
  });

  it("keeps backward compatibility with legacy keys", () => {
    const result = generateMentorExplanation(mentor, {
      growth_focus: "discipline",
      guidance_style: "direct",
    });

    expect(result.paragraph).toContain("You're focused on building discipline");
    expect(result.paragraph).toContain("prefer straightforward guidance");
  });

  it("handles catalog descriptions containing complete sentences", () => {
    const result = generateMentorExplanation({
      ...mentor,
      tone_description: "Precise, controlled, and execution-focused. Turns chaos into structure without drama.",
      target_user: "Users who want tighter systems.",
    }, { focus_area: "discipline", guidance_tone: "supportive" });
    expect(result.paragraph).toContain("The Sage is precise, controlled, and execution-focused. A good fit for users who want tighter systems.");
    expect(result.paragraph).not.toContain("..");
    expect(result.paragraph).not.toContain(". and");
  });

  it("falls back when growth/guidance tags are missing", () => {
    const result = generateMentorExplanation(mentor, {});
    expect(result.paragraph).toContain("The Sage is direct and calm and is best for users who need structure.");
  });
});

it('explains every chosen focus instead of only the first tag', () => {
  const answers = getMentorExplanationAnswers([
    {questionId:'focus_area',optionId:'clarity_mindset',optionIds:['clarity_mindset','discipline_performance'],tags:['calm','discipline','momentum']},
    {questionId:'guidance_tone',tags:['supportive']},
  ]);
  const result = generateMentorExplanation(mentor, answers);
  expect(result.paragraph).toContain('clarity and mindset');
  expect(result.paragraph).toContain('discipline and performance');
});
