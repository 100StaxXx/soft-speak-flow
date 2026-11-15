import { useCompanion } from "@/hooks/useCompanion";
import { useCompanionEvolutionPreference } from "@/hooks/useCompanionEvolutionPreference";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function CompanionEvolutionSettings() {
  const { companion } = useCompanion();
  const { deferred, setDeferred } = useCompanionEvolutionPreference(companion?.user_id, companion?.id);
  return <Card className="border-border/50">
    <CardHeader className="pb-3">
      <CardTitle className="text-base">Companion evolution</CardTitle>
      <CardDescription className="text-xs">Keep the form you love for as long as you like. Your XP keeps growing.</CardDescription>
    </CardHeader>
    <CardContent>
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <Label htmlFor="show-evolution-option">Show evolution option</Label>
          <p className="text-xs text-muted-foreground">{deferred ? "Turn this on, then return to Companion whenever you're ready." : "You choose when to evolve. Turning this on never starts an evolution."} This preference applies on this device.</p>
        </div>
        <Switch id="show-evolution-option" checked={!deferred} disabled={!companion?.user_id}
          onCheckedChange={value => setDeferred(!value)} />
      </div>
    </CardContent>
  </Card>;
}
