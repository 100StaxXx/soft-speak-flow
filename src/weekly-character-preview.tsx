import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { CompanionStatAnalysisView, CompanionStatAnalysisLoading } from "./components/CompanionStatAnalysisSurface";
import { CompanionWeeklyReflectionStatus } from "./components/CompanionWeeklyReflectionStatus";
import type { CompanionStatAnalysis } from "./shared/companionStatAnalysis";
import "./index.css";
const fixture = {
  analysisDate: "2026-04-18",
  timezone: "America/Los_Angeles",
  generatedAt: "2026-04-18T18:30:00.000Z",
  mentor: {
    id: "mentor-1",
    name: "Eli",
    tone: "Supportive and specific",
    avatarUrl: null,
    primaryColor: "#ff7a59",
  },
  companion: {
    id: "companion-1",
    currentStage: 3,
    currentXp: 240,
  },
  activitySnapshot: {
    activityStartDate: "2026-04-12",
    activityEndDate: "2026-04-18",
    provenanceStartDate: "2026-03-20",
    provenanceEndDate: "2026-04-18",
    morningCheckIns: 4,
    eveningReflections: 3,
    habitCompletions: 5,
    onTimeTasks: 2,
    trackedAttributeEvents: 6,
    streakMilestones: 1,
    hardTaskWins: 2,
    recoveryActions: 1,
    healthActions: 2,
    creativeActions: 1,
    relationshipActions: 1,
    epicLinkedCompletions: 1,
    bounceBackDays: 1,
  },
  statProfile: {
    scores: {
      vitality: 420,
      wisdom: 510,
      discipline: 560,
      resolve: 480,
      creativity: 360,
      alignment: 530,
    },
    dominantStat: "discipline",
    secondaryStat: "alignment",
  },
  statNeeds: {
    vitality: { level: "medium", reasons: ["You've been pushing output harder than recovery."] },
    wisdom: { level: "low", reasons: [] },
    discipline: { level: "low", reasons: [] },
    resolve: { level: "low", reasons: [] },
    creativity: { level: "medium", reasons: ["The week could use a little more originality and play."] },
    alignment: { level: "low", reasons: [] },
  },
  cosmiqTitle: {
    title: "The Oathbound Pathfinder",
    rarity: "rare",
    momentum: "steady",
    dominantStat: "discipline",
    secondaryStat: "alignment",
    rebalanceStat: "creativity",
    fusion: true,
    rebalancePath: "Strengthen Creativity to evolve toward The Soulforged Creator.",
    titleStability: "new",
  },
  cosmiqTitleCard: {
    profileKey: "v1::the-oathbound-pathfinder",
    imageUrl: "https://opbfpbbqvuksuvmtmssd.supabase.co/storage/v1/object/public/cosmiq-title-cards/preload-template-cards/v1/the-wandering-seeker.png",
    imageUrls: ["https://opbfpbbqvuksuvmtmssd.supabase.co/storage/v1/object/public/cosmiq-title-cards/preload-template-cards/v1/the-wandering-seeker.png"],
    status: "ready",
    cached: true,
    promptVersion: 1,
  },
  fantasyTitle: {
    title: "The Oathbound Navigator",
    archetype: "Discipline / Alignment",
    explanation: "A Discipline-led adventurer with Alignment close behind, steady enough to guide the party through the ordinary wilds.",
  },
  momentumState: "coasting",
  recentMissInterpretation: "normal_variance",
  narrativeBrief: "You've kept Discipline online, but Vitality wants a little more intentional support.",
  dailyNarrative: "Discipline-heavy day",
  weeklyNarrative: "Discipline is leading lately, with Alignment close behind. Vitality is the clearest rebalance need next.",
  identityBootstrap: "Here's who you've been lately: Discipline has been your clearest trait.",
  strongestRecentDrivers: [
    {
      key: "discipline:habit_complete",
      label: "Habit completions",
      detail: "3 habit completions contributed 12 Discipline in the last 30 days.",
      sourceType: "attribute_event",
      window: "30d",
      count: 3,
      amount: 12,
    },
  ],
  statBreakdowns: [
    {
      attribute: "vitality",
      score: 420,
      band: "Building",
      status: "Building score with no recent tracked boosts yet",
      primaryReasons: ["No recent tracked boosts were found for Vitality, so this score is mostly a long-run snapshot right now."],
      recentDrivers: [],
    },
    {
      attribute: "wisdom",
      score: 510,
      band: "Strong",
      status: "Strong score with recent tracked momentum",
      primaryReasons: ["2 learning awards contributed 16 Wisdom in the last 30 days."],
      recentDrivers: [
        {
          key: "wisdom:habit_complete_learning",
          label: "Learning-linked habits",
          detail: "2 learning awards contributed 16 Wisdom in the last 30 days.",
          sourceType: "attribute_event",
          window: "30d",
          count: 2,
          amount: 16,
        },
      ],
    },
    {
      attribute: "discipline",
      score: 560,
      band: "Strong",
      status: "Strong score with recent tracked momentum",
      primaryReasons: ["3 habit completions awarded 12 Discipline in the last 30 days."],
      recentDrivers: [],
    },
    {
      attribute: "resolve",
      score: 480,
      band: "Building",
      status: "Building score with recent tracked momentum",
      primaryReasons: ["Resolve picked up recent echo gains."],
      recentDrivers: [],
    },
    {
      attribute: "creativity",
      score: 360,
      band: "Building",
      status: "Building score with no recent tracked boosts yet",
      primaryReasons: ["No recent tracked boosts were found for Creativity, so this score is mostly a long-run snapshot right now."],
      recentDrivers: [],
    },
    {
      attribute: "alignment",
      score: 530,
      band: "Strong",
      status: "Strong score with recent tracked momentum",
      primaryReasons: ["4 morning check-ins contributed 24 Alignment in the last 30 days."],
      recentDrivers: [],
    },
  ],
  summary: "Eli sees consistent momentum in your daily rhythm.",
  suggestedAction: "Pair one morning check-in with one on-time task today.",
};
function Preview() {
  const [phase, setPhase] = useState("ready");
  const analysis = { ...fixture, generatedAt: new Date().toISOString() } as CompanionStatAnalysis;
  return <main className="dark min-h-screen bg-background p-4 text-foreground">
    <div className="mx-auto max-w-xl space-y-4">
      <p className="text-xs text-muted-foreground">Local fixture preview. Sample card art. No account changes.</p>
      <nav className="flex gap-4 text-sm">{["ready", "reading", "card"].map(value => <button key={value} onClick={() => setPhase(value)}>{value}</button>)}</nav>
      <h1 className="text-xl font-semibold">Analyze My Stats</h1>
      <p className="text-sm text-muted-foreground">Your real progress, reflected as a fantasy character.</p>
      {phase === "ready" ? <>
        <CompanionWeeklyReflectionStatus analysis={analysis} isRefreshing={false} onRefresh={() => {}} />
        <CompanionStatAnalysisView analysis={analysis} cached isRegeneratingTitleCard={false} onRegenerateTitleCard={async () => {}} />
      </> : <CompanionStatAnalysisLoading phase={phase === "reading" ? "analysis" : "title-card"} prefersReducedMotion />}
    </div>
  </main>;
}
createRoot(document.getElementById("root")!).render(<Preview />);
