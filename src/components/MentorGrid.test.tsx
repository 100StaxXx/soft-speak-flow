import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MentorGrid } from "./MentorGrid";
import { MentorResult } from './MentorResult';
import { ACTIVE_MENTOR_SLUGS } from '@/lib/mentorRoster';
import { getGuideIntro } from '@/utils/guideIntro';

vi.mock("@/components/MentorAvatar", () => ({
  MentorAvatar: ({ mentorName }: { mentorName: string }) => (
    <div data-testid={`mentor-avatar-${mentorName.toLowerCase()}`} />
  ),
}));

const mentors = [
  {
    id: "mentor-1",
    name: "The Sage",
    slug: "sage",
    archetype: "coach",
    short_title: "Quiet Clarity",
    tone_description: "Calm and clear",
    style_description: "Calm and clear",
    target_user: "Focused builders",
    signature_line: "Build the system, then trust it.",
    primary_color: "#7B68EE",
    themes: ["discipline", "clarity"],
  },
  {
    id: "mentor-2",
    name: "The Princess",
    slug: "princess",
    archetype: "healer",
    short_title: "Soft Discipline",
    tone_description: "Warm and steady",
    style_description: "Warm and steady",
    target_user: "Tender-hearted seekers",
    signature_line: "We begin by breathing.",
    primary_color: "#F97316",
    themes: ["healing", "calm"],
  },
];

describe("MentorGrid", () => {
  it("keeps the default appearance outside onboarding", () => {
    render(
      <MentorGrid
        mentors={mentors}
        onSelectMentor={vi.fn()}
        recommendedMentorId="mentor-1"
      />,
    );

    expect(screen.getByTestId("mentor-grid-root")).toHaveAttribute("data-appearance", "default");
    expect(screen.getByText("The Sage")).toBeInTheDocument();
    expect(screen.getByText("Recommended")).toBeInTheDocument();
  });

  it("shows the onboarding preview treatment when appearance is onboarding", () => {
    render(
      <MentorGrid
        mentors={mentors}
        onSelectMentor={vi.fn()}
        appearance="onboarding"
      />,
    );

    expect(screen.getByTestId("mentor-grid-root")).toHaveAttribute("data-appearance", "onboarding");
    fireEvent.click(screen.getByText("The Sage"));
    expect(screen.queryByText("Guide Preview")).not.toBeInTheDocument();
    expect(screen.getByTestId("guide-introduction")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /choose the sage/i })).toBeInTheDocument();
    expect(screen.getByTestId("mentor-preview-content")).toHaveAttribute(
      "data-bottom-padding",
      "calc(env(safe-area-inset-bottom, 0px) + 4rem)",
    );
  });

  it("reserves bottom navigation space in the default mentor preview", () => {
    render(
      <MentorGrid
        mentors={mentors}
        onSelectMentor={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText("The Sage"));

    expect(screen.getByRole("button", { name: /choose the sage/i })).toBeInTheDocument();
    expect(screen.getByTestId("mentor-preview-content")).toHaveAttribute(
      "data-bottom-padding",
      "calc(var(--bottom-nav-runtime-offset, var(--bottom-nav-safe-offset)) + 2rem)",
    );
  });
});

it('opens story guide cards using an accessible button and preserves navigation clearance',()=>{
 render(<MentorGrid mentors={mentors} appearance="story" onSelectMentor={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:'Meet The Sage'}));
 expect(screen.getByRole('button',{name:/choose the sage/i})).toBeInTheDocument();
 expect(screen.getByTestId('mentor-preview-content')).toHaveAttribute('data-bottom-padding','calc(var(--bottom-nav-runtime-offset, var(--bottom-nav-safe-offset)) + 2rem)');
});


it.each(ACTIVE_MENTOR_SLUGS)('keeps %s consistent from questionnaire match through browsing and choosing', slug => {
  const mentor = { ...mentors[0], id: slug, slug, name: slug };
  const intro = getGuideIntro(slug);
  const confirm = vi.fn(), browse = vi.fn(), select = vi.fn();
  const match = render(<MentorResult mentor={mentor} appearance="onboarding"
    explanation={{title: '', subtitle: '', paragraph: '', bullets: []}}
    onConfirm={confirm} onSeeAll={browse} />);
  expect(screen.getByText(intro.line)).toBeInTheDocument();
  intro.helps.forEach(help => expect(screen.getByText(help)).toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', {name: `Choose ${slug}`}));
  expect(confirm).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', {name: 'See All Guides'}));
  expect(browse).toHaveBeenCalledOnce(); match.unmount();
  render(<MentorGrid mentors={[mentor]} appearance="onboarding" onSelectMentor={select} />);
  fireEvent.click(screen.getByRole('button', {name: `Meet ${slug}`}));
  expect(screen.getByText(intro.line)).toBeInTheDocument();
  intro.helps.forEach(help => expect(screen.getByText(help)).toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', {name: 'Back to guide grid'}));
  expect(screen.queryByTestId('guide-introduction')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', {name: `Meet ${slug}`}));
  fireEvent.click(screen.getByRole('button', {name: `Choose ${slug}`}));
  expect(select).toHaveBeenCalledExactlyOnceWith(mentor.id);
});
