import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Send, WifiOff, AlertCircle } from "lucide-react";
import { MentorResponseLoader } from "./MentorResponseLoader";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { hasActiveSupabaseFunctionSession } from "@/services/supabaseFunctionSession";
import { resolveMentorSlugAlias } from "@/lib/mentorRoster";
import { getFallbackResponse, getConnectionErrorFallback } from "@/utils/mentorFallbacks";
import { parseFunctionInvokeError } from "@/utils/supabaseFunctionErrors";
import { MentorChatFeedback } from "./MentorChatFeedback";

interface Message {
  role: "user" | "assistant";
  content: string;
  isFallback?: boolean;
}


interface AskMentorChatProps {
  mentorName: string;
  mentorTone: string;
  mentorSlug?: string;
  mentorId?: string;
  hasActiveHabits?: boolean;
  hasActiveChallenges?: boolean;
  briefingContext?: string;
  comprehensiveMode?: boolean;
}

export const getSmartPrompts = (
  mentorSlug: string | undefined,
  mentorTone: string,
  hasActiveHabits: boolean,
  hasActiveChallenges: boolean
): string[] => {
  const hour = new Date().getHours();
  const resolvedSlug = resolveMentorSlugAlias(mentorSlug);
  const isTough = /tough|direct/i.test(mentorTone);
  const isEmpathetic = /empathetic|supportive/i.test(mentorTone);
  
  const prompts: string[] = [];
  
  if (resolvedSlug === "operator") {
    prompts.push("Help me build a clean plan for today", "Time-block my next few hours");
  } else if (resolvedSlug === "lyra") {
    prompts.push("Help me find the signal", "Show me the pattern I'm missing");
  } else if (resolvedSlug === "sage") {
    prompts.push("I'm overwhelmed. Help me reset", "Give me one calm next step");
  } else if (resolvedSlug === "icon") {
    prompts.push("Is this aligned with who I'm becoming?", "Help me set a better boundary");
  } else if (resolvedSlug === "charles") {
    prompts.push("Call me out and get me moving", "Roast my procrastination");
  } else if (resolvedSlug === "princess") {
    prompts.push("Help me build a soft routine", "Give me a gentle reset");
  } else if (resolvedSlug === "rival") {
    prompts.push("Push me harder", "Break my laziness");
  } else if (hour >= 5 && hour < 12) {
    prompts.push("Help me start my day strong", "What should I focus on today?");
  } else if (hour >= 12 && hour < 17) {
    prompts.push("I need an afternoon boost", "Keep me on track");
  } else {
    prompts.push("Help me reflect on today", "Prepare me for tomorrow");
  }
  
  if (isTough) {
    prompts.push("Give me the hard truth");
  } else if (isEmpathetic) {
    prompts.push("I need some encouragement");
  } else {
    prompts.push("Give me a pep talk");
  }
  
  if (hasActiveHabits || hasActiveChallenges) {
    prompts.push(hasActiveHabits ? "Help me stay consistent" : "Keep me motivated");
  } else {
    prompts.push("Help me build better habits");
  }
  
  return [
    ...prompts.slice(0, 2),
    ...prompts.slice(2).sort(() => Math.random() - 0.5),
  ].slice(0, 3);
};

export const AskMentorChat = ({ 
  mentorName, 
  mentorTone,
  mentorSlug,
  mentorId,
  hasActiveHabits = false,
  hasActiveChallenges = false,
  briefingContext,
  comprehensiveMode = false
}: AskMentorChatProps) => {
  const { user, refreshSession } = useAuth();
  const location = useLocation();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [suggestedPrompts, setSuggestedPrompts] = useState<string[]>([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const hasProcessedInitialMessage = useRef(false);
  
  // Use ref for messages to avoid stale closure in sendMessage callback
  const messagesRef = useRef<Message[]>([]);
  messagesRef.current = messages;

  const sendMessage = useCallback(async (text: string) => {
    if (!user) {
      toast({ title: "Error", description: "You must be logged in", variant: "destructive" });
      return;
    }

    const hasSession = await hasActiveSupabaseFunctionSession(refreshSession);
    if (!hasSession) {
      toast({
        title: "Session expired",
        description: "Please sign in again to chat with your guide.",
        variant: "destructive",
      });
      return;
    }

    const userMsg: Message = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      // Use ref to get fresh conversation history (avoids stale closure)
      const currentMessages = messagesRef.current;
      
      const { data, error } = await supabase.functions.invoke("mentor-chat", {
        body: {
          message: text,
          mentorName,
          mentorTone,
          mentorSlug,
          conversationHistory: currentMessages.filter(message=>!message.isFallback).slice(-10),
          comprehensiveMode,
          briefingContext,
        },
      });

      if (error) throw error;

      if (!data || !data.response) {
        throw new Error("Invalid response from mentor");
      }

      const assistantMsg: Message = { role: "assistant", content: data.response };
      setMessages((prev) => [...prev, assistantMsg]);

      // Save conversation history (non-blocking - don't fail if this errors)
      // Only save if mentorId is defined to maintain data integrity
      if (mentorId) {
        void supabase.from('mentor_chats').insert([
          { user_id: user.id, mentor_id: mentorId, role: 'user', content: text },
          { user_id: user.id, mentor_id: mentorId, role: 'assistant', content: data.response }
        ]).then(({ error }) => { if (error) console.error('Failed to save chat history:', error); });
      }
    } catch (error) {
      console.error("Mentor chat error:", error);
      const parsedError = await parseFunctionInvokeError(error);
      const parsedMessage =
        parsedError.responsePayload?.message ??
        parsedError.responsePayload?.error ??
        parsedError.message;

      // Show the server reason for a daily allowance or temporary request throttle.
      if (parsedError.status === 429) {
        toast({
          title: parsedError.responsePayload?.code === "DAILY_GUIDE_LIMIT_REACHED"
            ? "Daily conversation allowance reached"
            : "Please pause a moment",
          description: parsedMessage || "Please wait a moment before sending another message.",
          variant: "destructive"
        });
        setMessages((prev) => prev.filter((_, index) => index !== prev.length - 1));
        return;
      }

      // Use fallback response instead of just showing error
      const fallback = isOnline
        ? getFallbackResponse(text, mentorName, mentorTone)
        : getConnectionErrorFallback(mentorName);

      const fallbackMsg: Message = {
        role: "assistant",
        content: fallback.content,
        isFallback: true
      };
      setMessages((prev) => [...prev, fallbackMsg]);

      // Show subtle notification that fallback was used
      toast({
        title: "Connection issue",
        description: "Live reply unavailable. Showing fallback guidance.",
        duration: 3000
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast, mentorName, mentorTone, mentorSlug, mentorId, isOnline, comprehensiveMode, briefingContext, refreshSession, user]);

  useEffect(() => {
    setSuggestedPrompts(getSmartPrompts(mentorSlug, mentorTone, hasActiveHabits, hasActiveChallenges));
  }, [mentorSlug, mentorTone, hasActiveHabits, hasActiveChallenges]);

  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [messages]);

  // Monitor online/offline status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Handle initial message from navigation state
  useEffect(() => {
    const initialMessage = location.state?.initialMessage;
    if (initialMessage && !hasProcessedInitialMessage.current) {
      hasProcessedInitialMessage.current = true;
      setShowSuggestions(false);
      sendMessage(initialMessage);
    }
  }, [location.state, sendMessage]);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || isLoading) return;
    setInput("");
    await sendMessage(text);
  };

  const handleSuggestionClick = (suggestion: string) => {
    setShowSuggestions(false);
    sendMessage(suggestion);
  };


  return (
    <div className="guide-chat flex flex-col h-full">
      {/* Offline Banner */}
      {!isOnline && (
        <div className="bg-destructive text-destructive-foreground px-4 py-2 text-sm flex items-center justify-center gap-2">
          <WifiOff className="h-4 w-4" />
          <span>You're offline. Live guide replies are unavailable; fallback guidance is shown.</span>
        </div>
      )}
      
      <div className="guide-chat__messages flex-1" aria-label="Conversation">
        {messages.length === 0 && showSuggestions && (
          <div className="guide-chat__welcome space-y-4">
            <p className="mentor-conversation__eyebrow">Start a conversation</p>
            <p className="text-muted-foreground text-center">
              What is on your mind? Choose a thought below or share your own.
            </p>
            <div className="grid gap-2">
              {suggestedPrompts.map((prompt, idx) => (
                <Button
                  key={idx}
                  variant="outline"
                  className="guide-chat__suggestion justify-start text-left h-auto py-3 px-4 whitespace-normal"
                  onClick={() => handleSuggestionClick(prompt)}
                >
                  {prompt}
                </Button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, idx) => (
          <Card key={idx} className={`guide-chat__bubble ${msg.role === 'user' ? 'guide-chat__bubble--user' : 'guide-chat__bubble--mentor'}`}>
            <div className="flex items-center justify-between mb-1">
              <div className="guide-chat__speaker">
                {msg.role === 'user' ? 'You' : mentorName}
              </div>
              {msg.isFallback && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <AlertCircle className="h-3 w-3" />
                  <span>Fallback guidance</span>
                </div>
              )}
            </div>
            <div className="guide-chat__text whitespace-pre-wrap">{msg.content}</div>
            {/* Feedback buttons for assistant messages */}
            {msg.role === 'assistant' && !msg.isFallback && (
              <MentorChatFeedback messageContent={msg.content} />
            )}
          </Card>
        ))}

        {isLoading && (
          <Card className="guide-chat__bubble guide-chat__bubble--mentor" role="status" aria-label={`${mentorName} is responding`}>
            <MentorResponseLoader mentorName={mentorName} />
          </Card>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSubmit} className="guide-chat__composer">
        <div className="flex gap-2 items-center">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message..."
            aria-label="Message your guide"
            disabled={isLoading}
            className="guide-chat__input flex-1 min-w-0"
          />
          <Button className="guide-chat__send shrink-0" type="submit" disabled={isLoading || !input.trim()} size="icon" aria-label="Send message">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </div>
  );
};
