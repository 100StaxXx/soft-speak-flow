import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useCompanion } from '@/hooks/useCompanion';
import { getNextVisualStageBoundaryLevel } from '@/config/progression';
import { Button } from '@/components/ui/button';
import { useStorybook } from './useStorybook';
import { StoryMotion } from './StoryMotion';
import type { GrowthPath } from '@/shared/seasonalEpisodes';
export function CompanionGrowthPaths({isActive=true,onSavingChange}:{isActive?:boolean;onSavingChange?:(saving:boolean)=>void}) {
 const {companion,canEvolve}=useCompanion({enabled:isActive}),story=useStorybook(isActive),[deferred,setDeferred]=useState(false),[error,setError]=useState('');
 const target=companion?getNextVisualStageBoundaryLevel(companion.current_stage):null;
 const selected=useQuery({queryKey:['cosmiq-story-growth',companion?.id,target],enabled:isActive&&!!companion,queryFn:async()=>{
  const {data,error}=await (supabase as SupabaseClient).from('cosmiq_companion_story_paths').select('path,target_stage').eq('companion_id',companion!.id).order('target_stage',{ascending:false}).limit(1).maybeSingle();if(error)throw error;return data as {path:GrowthPath;target_stage:number}|null;
 }});
 const source=story.data?.episodes.find(e=>e.status==='ready'&&e.script?.growth_paths?.length),chosen=selected.data;
 if(selected.isLoading)return <p role="status">Checking your story direction…</p>;
 if(!story.data?.preferences.enabled||!companion||companion.current_stage<1||selected.isError)return null;
 if(chosen?.target_stage===target||(!canEvolve&&chosen))return <StoryMotion kind="seal"><div className="rounded-2xl border border-amber-100/20 p-4"><h3 className="font-serif text-xl">{chosen.path.label}</h3><p className="mt-2 text-sm text-muted-foreground">{chosen.path.description}</p><p className="mt-2 text-xs text-muted-foreground">Your chosen direction appears in future story art after the earned evolution is claimed.</p></div></StoryMotion>;
 if(!canEvolve||!source)return null;
 return <section className="space-y-3 rounded-2xl border border-amber-100/20 p-5"><h3 className="font-serif text-xl">Choose a story direction</h3><p className="text-sm text-muted-foreground">This optional choice influences future Episode art after you claim your earned evolution. It does not select a different physical form, species, or XP path. You can decide later.</p>
  {!deferred&&source.script!.growth_paths!.map(path=><Button key={path.id} variant="outline" className="h-auto w-full whitespace-normal p-3 text-left" disabled={story.isSaving} onClick={async()=>{onSavingChange?.(true);try{await story.act({action:'growth_path',payload:{episode_id:source.id,path_id:path.id}});await selected.refetch();}catch{setError('This growth choice could not be saved. It may no longer be eligible.');}finally{onSavingChange?.(false);}}}><span><strong className="block">{path.label}</strong><span className="block text-xs font-normal text-muted-foreground">{path.description}</span></span></Button>)}
  <Button variant="ghost" onClick={()=>setDeferred(v=>!v)}>{deferred?'Show growth directions':'Decide later'}</Button>{error&&<p role="alert" className="text-sm">{error}</p>}
 </section>;
}
