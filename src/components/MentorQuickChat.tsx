import { useState, memo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { MessageCircle, Send } from "lucide-react";
import { useMentorPersonality } from "@/hooks/useMentorPersonality";

const GUIDE_QUESTIONS = [
  "Help me turn a goal into a small quest",
  "Help me choose days for a campaign ritual",
  "I'm overwhelmed. Help me pick one next step",
];

const TOUCH_TAP_MAX_MOVEMENT_PX = 12;
const transparentShellClassName = "bg-transparent backdrop-blur-none shadow-none border-white/[0.08]";

export const MentorQuickChat = memo(() => {
  const navigate = useNavigate();
  const personality = useMentorPersonality();

  const [customQuestion, setCustomQuestion] = useState("");
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleQuestionClick = (question: string) => {
    navigate("/mentor-chat", { state: { initialMessage: question } });
  };

  const handleQuestionPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "touch" || e.pointerType === "pen") {
      touchStartRef.current = { x: e.clientX, y: e.clientY };
      return;
    }
    touchStartRef.current = null;
  };

  const handleQuestionPointerUp = (question: string, e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "touch" || e.pointerType === "pen") {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (!start) return;
      const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      if (moved > TOUCH_TAP_MAX_MOVEMENT_PX) return;
    }

    handleQuestionClick(question);
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customQuestion.trim()) {
      navigate("/mentor-chat", { state: { initialMessage: customQuestion } });
    }
  };

  return (
    <Card
      data-testid="mentor-quick-chat-shell"
      className={`p-6 space-y-5 rounded-2xl relative overflow-hidden ${transparentShellClassName}`}
    >
      <div className="relative z-10 space-y-5">
        <div className="flex items-center justify-center gap-2">
          <div className="relative">
            <MessageCircle className="h-6 w-6 text-primary" />
            <div className="absolute inset-0 bg-primary/20 blur-md rounded-full animate-pulse-slow" />
          </div>
          <h3 className="text-lg font-bold text-foreground">
            {personality?.name ? `Ask ${personality.name}` : "Quick Chat"}
          </h3>
        </div>
        
        {/* Big rounded pill buttons */}
        <div className="space-y-3">
          {GUIDE_QUESTIONS.map((question, index) => (
            <button
              key={index}
              type="button"
              onPointerDown={handleQuestionPointerDown}
              onPointerUp={(e) => handleQuestionPointerUp(question, e)}
              onPointerCancel={() => {
                touchStartRef.current = null;
              }}
              onClick={(e) => {
                // Preserve keyboard activation while avoiding duplicate pointer navigation.
                if (e.detail === 0) handleQuestionClick(question);
              }}
              className="group relative w-full text-center px-6 py-4 rounded-full bg-white/[0.03] backdrop-blur-xl hover:bg-white/[0.06] border border-white/[0.08] hover:border-primary/30 transition-all text-sm font-medium text-foreground hover:scale-[1.02] active:scale-[0.98]"
              style={{ touchAction: "pan-y" }}
            >
              <span className="relative">{question}</span>
            </button>
          ))}
        </div>

        {/* Custom question input */}
        <form onSubmit={handleCustomSubmit} className="flex gap-2">
          <Input
            value={customQuestion}
            onChange={(e) => setCustomQuestion(e.target.value)}
            placeholder="Or type your own..."
            className="flex-1 rounded-full border-2 focus:border-primary/50 transition-all"
          />
          <Button
            type="submit"
            size="icon"
            disabled={!customQuestion.trim()}
            className="rounded-full h-10 w-10 shadow-soft hover:shadow-glow transition-all hover:scale-110 disabled:opacity-50"
            aria-label="Send question"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </Card>
  );
});

MentorQuickChat.displayName = 'MentorQuickChat';
