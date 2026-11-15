import { STORY_RELATIONSHIPS, resolveStoryRelationship, type StoryRelationship, EPISODE_STORY_STYLES, resolveEpisodeStoryStyle, type EpisodeStoryStyle } from '@/shared/episodeStoryStyle';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { DEFAULT_EPISODE_PREFERENCES, validateEpisodePreferences, type EpisodePreferences } from '@/shared/seasonalEpisodes';
import { useStorybook } from './useStorybook';
import { StoryCharacterSetup } from './StoryCharacterSetup';
export function EpisodeSettings({setup=false,onDone}:{setup?:boolean;onDone?:()=>void} = {}) {
 const story=useStorybook(),[draft,setDraft]=useState<EpisodePreferences>(DEFAULT_EPISODE_PREFERENCES),[message,setMessage]=useState(''),[character,setCharacter]=useState(false),[dirty,setDirty]=useState(false);
 useEffect(()=>{if(story.data&&!dirty)setDraft(story.data.preferences);},[story.data,dirty]);
 const set=<K extends keyof EpisodePreferences>(key:K,value:EpisodePreferences[K])=>{setDirty(true);setDraft(d=>({...d,[key]:value}));};
 async function save() {
  setMessage('');
  try {
   validateEpisodePreferences(draft);
   if(draft.enabled && story.data?.preferences.character_setup_complete===false){setMessage('Choose your story character or continue with your companion only before starting your first book.');setCharacter(true);return;}
   const changes=Object.fromEntries(Object.entries(draft).filter(([k,v])=>k !== 'character_mode' && k !== 'character_setup_complete' && v!==story.data?.preferences[k as keyof EpisodePreferences]));
   await story.act({action:'preferences',payload:changes});setDirty(false);setMessage('Episode preferences saved. Future books will use these settings.');onDone?.();
  }catch(e){setMessage(e instanceof Error?e.message:'Unable to save. Please try again.');}
 }
 return <section className="space-y-4 rounded-3xl border border-white/15 bg-background/70 p-5" aria-label="Episode settings" id="episode-settings">
  <h2 className="text-xl font-semibold">Episodes & your story</h2>
  <p className="text-sm text-muted-foreground">When you choose to create an Episode, COSMIQ turns your progress and story choices into a private illustrated chapter.</p>
  {story.isError?<p role="alert">Storybook settings aren’t available yet. <Button variant="link" onClick={()=>story.refetch()}>Try again</Button></p>:story.isLoading?<p role="status">Loading your settings…</p>:<>
   <label className="flex gap-3 text-sm"><input type="checkbox" checked={draft.ai_consent} onChange={e=>{setDirty(true);setDraft(d=>({...d,ai_consent:e.target.checked,enabled:e.target.checked?d.enabled:false}));}}/>Allow OpenAI to turn my completed quest titles (including recurring work and classes), campaign milestones, revealed companion evolutions, chosen occasions, approved character, arc preferences and story choices into private stories and illustrations. Journal entries and other people’s private activity are excluded. Shared achievements require the separate permission below.</label>
   <label className="flex gap-3"><input type="checkbox" checked={draft.enabled} disabled={!draft.ai_consent} onChange={e=>set('enabled',e.target.checked)}/>Let me create Episodes from my activity</label>
   <div className="grid gap-4 sm:grid-cols-2">
    <label className="text-sm">Story timezone<input value={draft.timezone} onChange={e=>set('timezone',e.target.value)} className="mt-1 block w-full rounded-xl border bg-background p-3"/><Button size="sm" variant="ghost" onClick={()=>set('timezone',Intl.DateTimeFormat().resolvedOptions().timeZone)}>Use device timezone</Button></label>
    <label className="text-sm">Seasons<select value={draft.hemisphere} onChange={e=>set('hemisphere',e.target.value as 'north'|'south')} className="mt-1 block w-full rounded-xl border bg-background p-3"><option value="north">Northern hemisphere</option><option value="south">Southern hemisphere</option></select></label>
   </div>
   <p className="text-xs text-muted-foreground">Create up to one new Episode per day. Your limit resets at midnight in your story timezone.</p>
   <label className="block text-sm">Story style<select value={resolveEpisodeStoryStyle(draft.story_style,draft.tone)} onChange={e=>set('story_style',e.target.value as EpisodeStoryStyle)} className="mt-1 block w-full rounded-xl border bg-background p-3">{EPISODE_STORY_STYLES.map(style=><option key={style.value} value={style.value}>{style.label}</option>)}</select></label>
   <label className="block text-sm">Relationships in my story<select value={resolveStoryRelationship(draft.relationship_preference)} onChange={e=>set('relationship_preference',e.target.value as StoryRelationship)} className="mt-1 block w-full rounded-xl border bg-background p-3">{STORY_RELATIONSHIPS.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
   <p className="text-xs text-muted-foreground">You choose who to grow closer to. Friendship is a full story of its own. Your companion will always be family.</p>
   <label className="flex gap-3 text-sm"><input type="checkbox" checked={draft.shared_milestones??DEFAULT_EPISODE_PREFERENCES.shared_milestones} disabled={!draft.ai_consent} onChange={e=>set('shared_milestones',e.target.checked)}/>Allow OpenAI to celebrate completed shared milestones in my and my teammates’ private Episodes when every participant agrees. Only the shared milestone title and completion are used, never names, avatars, private notes, or individual activity.</label>
   <label className="flex gap-3 text-sm"><input type="checkbox" checked={draft.suggestions} onChange={e=>set('suggestions',e.target.checked)}/>Show optional suggested quests</label>
   <label className="flex gap-3 text-sm"><input type="checkbox" checked={draft.notifications} onChange={e=>set('notifications',e.target.checked)}/>Notify me when my Episode is ready (requires push notifications)</label>
   {draft.notifications&&<label className="flex gap-3 text-sm"><input type="checkbox" checked={draft.notification_previews===true} onChange={e=>set('notification_previews',e.target.checked)}/>Include a hint from the story on my lock screen</label>}
   <Button onClick={save} disabled={story.isSaving}>{story.isSaving?'Saving…':setup?'Save and continue':'Save Episode settings'}</Button>
  </>}
  {setup&&<Button variant="ghost" disabled={story.isSaving} onClick={onDone}>Set up Episodes later</Button>}
  {message&&<p role="status" className="text-sm">{message}</p>}
  <Button variant="outline" onClick={()=>setCharacter(c=>!c)}>{character?'Close character setup':'Create or change my story character'}</Button>
  {story.data?.preferences.character_setup_complete===false&&<p className="text-sm text-amber-100">Your first book waits for your character. Approve an avatar below, or explicitly choose “Follow my companion only.”</p>}
  {character&&<StoryCharacterSetup/>}
 </section>;
}
