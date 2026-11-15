import { memo } from "react";
import { Card } from "@/components/ui/card";
import { Bell, Sparkles, Target, TrendingUp, MessageCircle } from "lucide-react";

interface NotificationExample {
  icon: typeof Bell;
  title: string;
  message: string;
  time: string;
  color: string;
}

const exampleNotifications: NotificationExample[] = [
  { icon: Sparkles, title: "A little fuel for your next step", message: "Your daily pep talk is ready. Take a breath, press play, and find your next step.", time: "Your chosen time", color: "text-primary" },
  { icon: Target, title: "Coming up in 15 minutes", message: "Take a walk. Tap to see the details.", time: "Before a quest", color: "text-blue-400" },
  { icon: TrendingUp, title: "A small ritual, a little momentum", message: "Make room for reading. Tap to open your agenda.", time: "Your ritual time", color: "text-orange-400" },
  { icon: MessageCircle, title: "Keep one good thing from today", message: "What felt good, even for a moment? Save it in your evening reflection.", time: "Evening", color: "text-emerald-400" },
];

export const NotificationPreview = memo(() => {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h3 className="text-lg font-heading font-bold text-foreground">
          What You'll Receive
        </h3>
        <p className="text-sm text-muted-foreground">
          Preview of notifications that will help keep you motivated and on track:
        </p>
      </div>

      <div className="space-y-3">
        {exampleNotifications.map((notification, index) => {
          const Icon = notification.icon;
          return (
            <Card 
              key={index}
              className="p-4 bg-card/50 border-border/50 hover:bg-card/80 transition-all duration-300"
            >
              <div className="flex gap-3 items-start">
                <div className={`p-2 rounded-full bg-background/50 ${notification.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-foreground truncate">
                      {notification.title}
                    </p>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {notification.time}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {notification.message}
                  </p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
        <p className="text-xs text-muted-foreground leading-relaxed">
          <span className="text-primary font-semibold">💡 Tip:</span> These are examples. Your quest and ritual reminders use your schedule, and reflection prompts change each day. Choose which notifications you receive in settings.
        </p>
      </div>
    </div>
  );
});
NotificationPreview.displayName = 'NotificationPreview';
