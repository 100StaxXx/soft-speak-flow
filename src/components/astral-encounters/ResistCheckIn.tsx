import { Heart, ArrowRight, Gamepad2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import './encounterMenus.css';

export function ResistCheckIn({ onKeepPlaying, onResisted, onNotResisted }: {
  onKeepPlaying: () => void; onResisted: () => void; onNotResisted: () => void;
}) {
  return <section className="story-menu encounter-menu space-y-5 px-6 py-7 text-center" aria-label="Resist check-in">
    <div aria-hidden="true" className="story-medallion encounter-medallion mx-auto grid h-16 w-16 place-items-center"><Heart className="h-7 w-7" /></div>
    <div className="space-y-2"><p className="story-eyebrow">A moment for yourself</p><h2 className="story-title text-2xl">How are you feeling?</h2></div>
    <p className="encounter-copy text-sm">Did you get through the urge? Your game score doesn't decide your habit progress.</p>
    <div className="space-y-3">
      <Button className="story-action min-h-12 w-full gap-2" onClick={onResisted}>Yes, I resisted<ArrowRight className="h-4 w-4" aria-hidden="true" /></Button>
      <Button variant="outline" className="encounter-secondary min-h-12 w-full" onClick={onNotResisted}>Not this time</Button>
    </div>
    <p className="encounter-copy text-xs">Every check-in is a chance to begin again.</p>
    <div className="border-t border-[#e8d09b26] pt-4"><Button variant="outline" className="encounter-secondary min-h-12 w-full gap-2 text-xs" onClick={onKeepPlaying}><Gamepad2 className="h-4 w-4 shrink-0" aria-hidden="true" />Keep playing · choose any game</Button></div>
  </section>;
}
