import { resolveMentorSlugAlias } from "@/lib/mentorRoster";

interface Mentor {
  id: string;
  slug: string;
  name: string;
  short_title: string;
  tone_description: string;
  target_user: string;
  themes?: string[];
}

export interface MentorExplanation {
  title: string;
  subtitle: string;
  paragraph: string;
  bullets: string[];
}

const MENTOR_BULLETS: Record<string, string[]> = {
  sage: [
    "Brings perspective when your mind feels crowded",
    "Keeps you calm enough to hear what actually matters",
    "Turns overwhelm into one steady next step"
  ],
  icon: [
    "Helps you choose from standards instead of insecurity",
    "Sharpens your boundaries without making you louder",
    "Keeps your actions aligned with the version of you you're building"
  ],
  charles: [
    "Calls out procrastination before it turns into a whole day",
    "Keeps accountability sharp, short, and memorable",
    "Turns avoidance into action with a little attitude"
  ],
  princess: [
    "Makes consistency feel supportive instead of punishing",
    "Builds routines that still leave room for softness",
    "Pairs self-respect with steady forward motion"
  ],
  operator: [
    "Builds structure where your day keeps leaking time",
    "Turns intentions into clean execution",
    "Treats your routine like a system worth optimizing"
  ],
  rival: [
    "Uses challenge to wake up your competitive side",
    "Pushes past excuses fast",
    "Makes effort feel like something to prove"
  ],
  reign: [
    "Keeps legacy performance energy available for existing users",
    "Stays focused on ambition, pressure, and standards",
    "Maintains a hard-driving tone without entering new flows"
  ]
};

// Map tags to readable text for explanation paragraph
const TAG_TO_TEXT: Record<string, string> = {
  clarity_mindset: "clarity and mindset",
  emotions_healing: "emotions and healing",
  discipline_performance: "discipline and performance",
  confidence_self_belief: "confidence and self-belief",
  // Growth focus tags
  discipline: "building discipline",
  performance: "peak performance",
  calm: "finding calm",
  mindfulness: "mental clarity",
  healer: "emotional healing",
  healing: "healing and recovery",
  supportive: "supportive growth",
  uplifting: "building confidence",
  confidence: "confidence building",
  momentum: "building momentum",
  
  // Guidance style tags
  tough_love: "direct, no-nonsense guidance",
  direct: "straightforward guidance",
  warm: "gentle, nurturing guidance",
  soft: "soft, compassionate guidance",
  stoic: "calm, thoughtful wisdom",
  high_energy: "high-energy motivation",
  
  // Energy tags
  intense: "intense energy",
  grounded: "grounded energy",
  spiritual: "spiritual guidance",
  intuition: "intuitive guidance",
  feminine_preference: "a woman as your guide",
  masculine_preference: "a man as your guide",
};

export function getMentorExplanationAnswers(answers: {
  questionId: string; optionId?: string; optionIds?: string[]; tags: string[];
}[]): Record<string, string | string[]> {
  return Object.fromEntries(answers.map(answer => [answer.questionId,
    answer.questionId === "focus_area" && answer.optionIds?.length
      ? answer.optionIds : answer.tags[0] || "",
  ]));
}

export function generateMentorExplanation(
  mentor: Mentor,
  selectedAnswers: Record<string, string | string[]>
): MentorExplanation {
  const title = `Your Guide is: ${mentor.name}`;
  const subtitle = mentor.short_title;

  // Support current onboarding question IDs with backward compatibility for legacy keys.
  const growthTag = selectedAnswers["focus_area"] || selectedAnswers["growth_focus"] || "";
  const guidanceValue = selectedAnswers["guidance_tone"] || selectedAnswers["guidance_style"] || "";
  const guidanceTag = Array.isArray(guidanceValue) ? guidanceValue[0] ?? "" : guidanceValue;
  const energyValue = selectedAnswers["mentor_energy"] || selectedAnswers["energy_preference"] || "";
  const energyTag = Array.isArray(energyValue) ? energyValue[0] ?? "" : energyValue;

  // Build paragraph
  let paragraph = "";

  // Catalog descriptions can contain several sentences. Use the introductory
  // tone phrase here; joining full paragraphs produces fragments and double stops.
  const toneDescription = (mentor.tone_description?.trim().split(/[.!?]+(?:\s|$)/)[0] || "supportive")
    .replace(/[.!?]+$/, "").toLowerCase();
  const targetUser = mentor.target_user?.trim().replace(/[.!?]+$/, "");

  const growthValues = [...new Set(Array.isArray(growthTag) ? growthTag : [growthTag])].filter(Boolean);
  const growthParts = growthValues.map(tag => TAG_TO_TEXT[tag] || tag.replace(/_/g, " "));
  const growthText = growthParts.length > 1
    ? `${growthParts.slice(0, -1).join(", ")}, as well as ${growthParts.at(-1)}`
    : growthParts[0] ?? "";
  const guidanceText = TAG_TO_TEXT[guidanceTag] || guidanceTag.replace(/_/g, " ");

  if (growthText && guidanceTag) {
    paragraph = `You're focused on ${growthText} and prefer ${guidanceText}. ${mentor.name} is ${toneDescription}`;
    
    if (targetUser) {
      paragraph += `. A good fit for ${targetUser.charAt(0).toLowerCase() + targetUser.slice(1)}.`;
    } else {
      paragraph += ".";
    }

    if (mentor.themes && mentor.themes.length > 0) {
      const topThemes = mentor.themes.slice(0, 2).join(" and ");
      paragraph += ` They'll support your growth in ${topThemes} in a way that fits how you like to be guided.`;
    }

    const energyText = TAG_TO_TEXT[energyTag];
    if (energyText) {
      paragraph += ` You also asked for ${energyText}.`;
    }
  } else {
    // Fallback if answers missing
    paragraph = `${mentor.name} is ${toneDescription}${targetUser ? ` and is best for ${targetUser}` : ""}.`;
    
    if (mentor.themes && mentor.themes.length > 0) {
      const topThemes = mentor.themes.slice(0, 2).join(" and ");
      paragraph += ` They specialize in ${topThemes}.`;
    }
  }

  // Get bullets
  const shortTitle = mentor.short_title || mentor.name || "guide";
  const resolvedSlug = resolveMentorSlugAlias(mentor.slug) ?? mentor.slug;
  const bullets = MENTOR_BULLETS[resolvedSlug] || [
    `Guides you with ${shortTitle.toLowerCase()}`,
    `Matches your communication style`,
    `Helps you reach your goals`
  ];

  return { title, subtitle, paragraph, bullets };
}
