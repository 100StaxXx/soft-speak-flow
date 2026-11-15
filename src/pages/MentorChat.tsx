import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { AskMentorChat } from "@/components/AskMentorChat";
import { TutorialMentorPortrait } from "@/features/storybook/TutorialMentorPortrait";
import { MentorSwitcher } from "@/components/MentorSwitcher";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import "./MentorChat.css";
import { ArrowLeft } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { PageInfoButton } from "@/components/PageInfoButton";
import { PageInfoModal } from "@/components/PageInfoModal";
import { MessageCircle } from "lucide-react";
import { useState } from "react";
import { useHapticFeedback } from "@/hooks/useHapticFeedback";
import { PageTransition } from "@/components/PageTransition";
import { useMentorConnection } from "@/contexts/MentorConnectionContext";
import {
  getConsultMentorIdFromState,
  withConsultMentorState,
} from "@/utils/mentorChatLocationState";


export default function MentorChat() {
  const { user } = useAuth();
  const { profile, loading: profileLoading, error: profileError, refetch: refetchProfile } = useProfile();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPageInfo, setShowPageInfo] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const haptics = useHapticFeedback();
  const {
    mentorId: resolvedMentorId,
    status: mentorConnectionStatus,
    refreshConnection,
  } = useMentorConnection();

  // Get briefing context from navigation state
  const briefingContext = location.state?.briefingContext;
  const comprehensiveMode = location.state?.comprehensiveMode || false;
  const consultMentorId = getConsultMentorIdFromState(location.state);
  const isConsultMode = Boolean(
    consultMentorId &&
    resolvedMentorId &&
    consultMentorId !== resolvedMentorId,
  );
  const currentChatMentorId = isConsultMode ? consultMentorId : resolvedMentorId;

  const { data: mentor, isLoading: mentorLoading, isFetching: mentorFetching, error: mentorError, refetch: refetchMentor } = useQuery({
    queryKey: ['mentor', currentChatMentorId],
    queryFn: async () => {
      if (!currentChatMentorId) return null;
      const { data, error } = await supabase
        .from('mentors')
        .select('*')
        .eq('id', currentChatMentorId)
        .maybeSingle();
      
      if (error) throw error;
      return data;
    },
    enabled: !!currentChatMentorId,
  });

  const { data: primaryMentor } = useQuery({
    queryKey: ['mentor-primary', resolvedMentorId],
    queryFn: async () => {
      if (!resolvedMentorId) return null;
      const { data, error } = await supabase
        .from('mentors')
        .select('id, name')
        .eq('id', resolvedMentorId)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: Boolean(resolvedMentorId && isConsultMode),
  });

  const handleRetry = async () => {
    setIsRetrying(true);
    try {
      await refetchProfile();
      await refreshConnection();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['mentor'] }),
        queryClient.invalidateQueries({ queryKey: ['selected-mentor'] }),
      ]);
      if (resolvedMentorId) {
        await refetchMentor();
      }
    } finally {
      setIsRetrying(false);
    }
  };

  const handleReturnToPrimary = () => {
    navigate("/mentor-chat", {
      replace: true,
      state: withConsultMentorState(location.state, null, location.pathname),
    });
  };

  // Show loading state while profile or mentor is loading
  if (!user || profileLoading || mentorLoading || mentorConnectionStatus === "recovering") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-muted-foreground text-sm">Loading your motivator...</p>
        </div>
      </div>
    );
  }

  if (profileError && !profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center space-y-4 max-w-md">
          <p className="text-lg font-semibold">We couldn't load your profile</p>
          <p className="text-muted-foreground">
            Connection may have dropped while the app was in the background. Try again.
          </p>
          <Button onClick={() => void handleRetry()} disabled={isRetrying || mentorFetching}>
            {isRetrying || mentorFetching ? 'Retrying...' : 'Retry'}
          </Button>
        </div>
      </div>
    );
  }

  if (mentorConnectionStatus === "missing") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center space-y-4 max-w-md">
          <p className="text-lg font-semibold">No guide selected</p>
          <p className="text-muted-foreground">
            Please select a guide to continue.
          </p>
          <Button onClick={() => navigate('/mentor-selection')}>
            Choose Your Guide
          </Button>
        </div>
      </div>
    );
  }

  if (mentorError && !mentor) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center space-y-4 max-w-md">
          <p className="text-lg font-semibold">We couldn't load your guide</p>
          <p className="text-muted-foreground">
            Connection may have dropped while the app was in the background. Try again.
          </p>
          <div className="flex items-center justify-center gap-2">
            <Button onClick={() => void handleRetry()} disabled={isRetrying || mentorFetching}>
              {isRetrying || mentorFetching ? 'Retrying...' : 'Retry'}
            </Button>
            <Button variant="outline" onClick={() => navigate('/mentor-selection')}>
              Choose Guide
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!mentor) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center space-y-4 max-w-md">
          <p className="text-lg font-semibold">Guide unavailable</p>
          <p className="text-muted-foreground">
            We couldn't find your selected guide right now.
          </p>
          <div className="flex items-center justify-center gap-2">
            <Button onClick={() => void handleRetry()} disabled={isRetrying || mentorFetching}>
              {isRetrying || mentorFetching ? 'Retrying...' : 'Retry'}
            </Button>
            <Button variant="outline" onClick={() => navigate('/mentor-selection')}>
              Choose Guide
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PageTransition>
      <div className="mentor-conversation min-h-screen pb-nav-safe pt-safe relative z-10">
        <header className="mentor-conversation__header">
          <nav className="mentor-conversation__toolbar" aria-label="Guide conversation controls">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate('/mentor')}
              aria-label="Back to mentor"
              className="mentor-conversation__icon"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-2">
              <MentorSwitcher variant="button" className="mentor-conversation__consult" />
              <PageInfoButton className="mentor-conversation__icon" onClick={() => {
                haptics.tap();
                setShowPageInfo(true);
              }} />
            </div>
          </nav>

          <div className="mentor-conversation__identity">
            <div className="mentor-conversation__portrait">
              <TutorialMentorPortrait key={mentor.id} slug={mentor.slug || mentor.name} />
            </div>
            <div className="mentor-conversation__intro">
            <p className="mentor-conversation__eyebrow">{isConsultMode ? "A fresh perspective" : "Your guiding voice"}</p>
            <h1 className="mentor-conversation__title">
              {isConsultMode ? `Consult ${mentor.name}` : `Ask ${mentor.name}`}
            </h1>
            <p className="mentor-conversation__subtitle">
              {isConsultMode && primaryMentor?.name
                ? `${primaryMentor.name} remains your primary guide`
                : "A little clarity for your next step."}
            </p>
            </div>
          </div>
        </header>

        <div className="mentor-conversation__content">
          {isConsultMode && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="gold">Primary: {primaryMentor?.name || "Your guide"}</Badge>
              <Badge variant="info">Consulting: {mentor.name}</Badge>
              <Button type="button" variant="outline" size="sm" onClick={handleReturnToPrimary}>
                Return to {primaryMentor?.name || "primary guide"}
              </Button>
            </div>
          )}

          {isConsultMode && (
            <div className="rounded-2xl border border-primary/25 bg-card/45 p-4 backdrop-blur-xl">
              <p className="text-sm font-semibold">Temporary consult</p>
              <p className="mt-1 text-sm text-muted-foreground">
                You&apos;re consulting {mentor.name} for this conversation. {primaryMentor?.name || "Your primary guide"} still powers your briefings, check-ins, and daily pep talks unless you explicitly make a change.
              </p>
            </div>
          )}

          <AskMentorChat
            key={mentor.id}
            mentorName={mentor.name}
            mentorTone={mentor.tone_description}
            mentorSlug={mentor.slug}
            mentorId={mentor.id}
            briefingContext={briefingContext}
            comprehensiveMode={comprehensiveMode}
          />
        </div>
      </div>
      
      
      <PageInfoModal
        open={showPageInfo}
        onClose={() => setShowPageInfo(false)}
        title={isConsultMode ? `About Consulting ${mentor.name}` : "About Your Guide"}
        icon={MessageCircle}
        description={
          isConsultMode
            ? `${mentor.name} is joining this conversation as a consult. ${primaryMentor?.name || "Your primary guide"} is still your main guide across the app.`
            : "Your personal motivator is here to guide and support you on your journey."
        }
        features={[
          "Ask questions and get personalized advice",
          "Receive guidance tailored to your goals",
          "Get encouragement when you need it most",
          "Chat anytime for instant motivation"
        ]}
        tip={
          isConsultMode
            ? `Return to ${primaryMentor?.name || "your primary guide"} anytime, or make ${mentor.name} primary if this voice fits better.`
            : "Your guide's tone and style match your preferences from onboarding."
        }
      />
    </PageTransition>
  );
}
