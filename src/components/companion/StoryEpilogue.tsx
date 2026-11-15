import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { CompanionPostcard } from '@/hooks/useCompanionPostcards';
import { readStoryMetadata, orderEarnedChapters } from '@/shared/storyExperience';
export function StoryEpilogue({epicId,userId,postcards}:{epicId:string;userId:string;postcards:CompanionPostcard[]}) {
 const [open,setOpen]=useState(false);
 const {data,error,isLoading}=useQuery({queryKey:['story-epilogue',epicId,userId],enabled:open && !!userId,
  queryFn:async()=>{
   const [milestones,choices]=await Promise.all([
    supabase.from('epic_milestones').select('id,title,completed_at').eq('epic_id',epicId).eq('user_id',userId).not('completed_at','is',null).order('completed_at'),
    supabase.from('companion_narrative_choices').select('id,option_label').eq('epic_id',epicId).eq('user_id',userId).order('created_at'),
   ]);
   if(milestones.error || choices.error)throw milestones.error || choices.error;
   return {milestones:milestones.data,choices:choices.data};
  },staleTime:60_000});
 const ordered=orderEarnedChapters(postcards),last=ordered.at(-1);
 const resolved=ordered.flatMap(p=>readStoryMetadata(p.story_metadata).consequences||[]).filter(c=>c.resolved);
 return <details onToggle={e=>setOpen(e.currentTarget.open)} className="overflow-hidden rounded-2xl border border-amber-200/25 bg-slate-950/85 text-white">
  <summary className="min-h-12 cursor-pointer p-4 font-semibold text-amber-100">Your epilogue · look back on this adventure</summary>
  {open && <div className="space-y-4 px-4 pb-5">
   {last && <img src={last.image_url} alt={last.location_name} loading="lazy" className="max-h-64 w-full rounded-xl object-cover"/>}
   <p className="text-sm text-slate-300">The chapters you earned and the choices you made remain yours to revisit.</p>
   {isLoading&&<p role="status">Gathering your moments…</p>}{error&&<p role="status">Your milestones couldn’t be loaded. Your saved chapters are still here.</p>}
   {!!data?.milestones.length&&<div><h4 className="font-semibold">What you accomplished</h4><ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-slate-200">{data.milestones.map(m=><li key={m.id}>{m.title}</li>)}</ul></div>}
   {!!data?.choices.length&&<div><h4 className="font-semibold">Choices you carried forward</h4><ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-slate-200">{data.choices.map(c=><li key={c.id}>{c.option_label}</li>)}</ul></div>}
   {!!resolved.length&&<div><h4 className="font-semibold">Threads that found an ending</h4>{resolved.map((c,i)=><blockquote key={`${c.memory_id}:${i}`} className="mt-2 border-l-2 border-amber-200/40 pl-3 text-sm">{c.evidence}</blockquote>)}</div>}
   <p className="text-sm text-slate-300">{last?`Your last saved scene remains at ${last.location_name}. Return whenever you like.`:'Your adventure is here whenever you want to return.'}</p>
  </div>}
 </details>;
}
