import {localDateKey,seasonForDate} from '@/shared/seasonalEpisodes';
import { Button } from '@/components/ui/button';
import { ArcSetup } from '@/features/storybook/ArcSetup';
import { useStorybook } from '@/features/storybook/useStorybook';
export function OnboardingArcSetup({onDone}:{onDone:()=>void}) {
 const story=useStorybook();
 const season=seasonForDate(localDateKey(new Date(),story.data?.preferences.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone),story.data?.preferences.hemisphere);
 const arc=story.data?.arcs.find(a=>a.season_key===season.key);
 return <section className="space-y-4"><h2 className="font-serif text-2xl">Where will your first arc begin?</h2>
  <p className="text-sm text-muted-foreground">Your seasonal arc holds the story of your everyday quests. Campaigns are optional bigger goals and can continue across seasons. You can change these choices later in Journey.</p>
  {arc?<ArcSetup arc={arc} onDone={onDone}/>:<>{story.isLoading?<p role="status">Finding your season…</p>:<p>Your seasonal setting can also be chosen from Journey.</p>}{story.isError&&<Button variant="outline" onClick={()=>void story.refetch()}>Retry</Button>}<Button variant="ghost" onClick={onDone}>Choose my setting later</Button></>}
 </section>;
}
