import { MentorGrid, type MentorGridProps } from "@/components/MentorGrid";

/** Shared catalog presentation for onboarding and changing a guide in Settings. */
export function GuideSelection(props: MentorGridProps) {
  return (
    <div className="relative mx-auto w-full max-w-6xl">
      <div className="mb-8 text-center">
        <h1 className="mb-2 text-2xl font-bold text-foreground">Choose Your Guide</h1>
        <p className="text-sm text-muted-foreground">Choose the voice that feels right.</p>
      </div>
      <MentorGrid {...props} />
    </div>
  );
}
