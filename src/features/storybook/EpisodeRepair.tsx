import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Episode } from '@/shared/seasonalEpisodes';
import { useStorybook } from './useStorybook';
export function EpisodeRepair({episode,onUpdated}:{episode:Episode;onUpdated:()=>void}) {
 const story=useStorybook(),[open,setOpen]=useState(false),[useCurrent,setUseCurrent]=useState(false),[message,setMessage]=useState(''),[started,setStarted]=useState(false);
 const current=story.data?.characters.find(c=>c.approved_at&&c.mode===story.data?.preferences.character_mode);
 const pending=story.data?.episodes.find(e=>e.repair_of===episode.id&&e.status!=='ready');
 return <section className="rounded-2xl border border-white/15 p-3 text-sm">
  <Button variant="ghost" onClick={()=>setOpen(v=>!v)}>Repair character consistency</Button>
  {open&&<div className="mt-2 space-y-3"><p>Make a corrected version using the companion’s original form and reference. Your original book, completed quests, reading progress and choices stay saved.</p>
   {current?<label className="flex items-start gap-3"><input type="checkbox" className="mt-1" checked={useCurrent} onChange={e=>setUseCurrent(e.target.checked)} disabled={started||!!pending}/>Use my currently approved avatar in this version</label>:<p>To include yourself, first approve a character in Storybook settings.</p>}
   <p className="text-xs text-muted-foreground">{useCurrent?'The new version will include your approved avatar throughout.':'This keeps the original character selection. A book without an approved avatar will follow the companion alone.'} Two repairs are available per day. Illustrations may take several minutes.</p>
   <Button disabled={story.isSaving||started||!!pending} onClick={async()=>{try{await story.act({action:'repair',payload:{id:episode.id,use_current_character:useCurrent}});setStarted(true);setMessage('Repair queued. Your original stays readable while the corrected version is made.');onUpdated();}catch(e){setMessage(e instanceof Error?e.message:'Could not start the repair. Please try again.');}}}>{pending||started?'Repair queued':story.isSaving?'Starting…':'Create corrected version'}</Button>
   {message&&<p role="status">{message}</p>}
  </div>}
 </section>;
}
