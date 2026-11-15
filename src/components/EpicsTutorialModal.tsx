import { TutorialModal } from "@/components/ui/TutorialModal";
import { Compass, Sparkles, Milestone, Users, Trophy } from "lucide-react";

interface EpicsTutorialModalProps {
  open: boolean;
  onClose: () => void;
}

const features = [
  { icon: Sparkles, text: "Explore a suggested campaign or build your own plan" },
  { icon: Milestone, text: "Track progress with milestones along the way" },
  { icon: Users, text: "Invite others when you want to share a campaign" },
  { icon: Trophy, text: "Celebrate victories and earn bonus XP" },
];

export function EpicsTutorialModal({ open, onClose }: EpicsTutorialModalProps) {
  return (
    <TutorialModal
      open={open}
      onClose={onClose}
      icon={Compass}
      title="Your Adventure Awaits"
      subtitle="Turn your big goals into daily adventures—complete recurring quests, track progress, and watch your story unfold."
      features={features}
      footerHint="Campaigns are optional. Review your plan before saving."
      buttonText="Let's Begin"
    />
  );
}
