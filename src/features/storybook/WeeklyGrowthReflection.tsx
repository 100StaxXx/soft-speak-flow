import {useEffect,useState} from 'react';
import {format} from 'date-fns';
import {useNavigate} from 'react-router-dom';
import {useInfiniteQuery} from '@tanstack/react-query';
import type {SupabaseClient} from '@supabase/supabase-js';
import {supabase} from '@/integrations/supabase/client';
import {useAuth} from '@/hooks/useAuth';
import {Button} from '@/components/ui/button';
import {ATTRIBUTE_DESCRIPTIONS} from '@/config/attributeDescriptions';
import type {Episode} from '@/shared/seasonalEpisodes';
import {useGrowthEvidence} from './useGrowthEvidence';
import {STAT_KEYS} from './growthEvidence';
import {useStoryImage} from './useStorybook';
function EarlierReports(){
 const {user}=useAuth();
 const query=useInfiniteQuery({queryKey:['earlier-stat-reports',user?.id],enabled:!!user,initialPageParam:0,queryFn:async({pageParam})=>{const {data,error}=await (supabase as SupabaseClient).from('companion_stat_analyses').select('id,analysis_date,payload').eq('user_id',user!.id).order('analysis_date',{ascending:false}).order('id').range(pageParam,pageParam+19);if(error)throw error;return data;},getNextPageParam:(last,pages)=>last.length===20?pages.length*20:undefined});
 const rows=query.data?.pages.flat()||[];
 return <div className="mt-3 space-y-3">{query.isLoading?<p>Opening saved reports…</p>:query.isError?<Button onClick={()=>void query.refetch()}>Retry saved reports</Button>:rows.length?rows.map(row=><details key={row.id} className="rounded-xl border border-white/10 p-3"><summary>{row.analysis_date} · Earlier stat reflection</summary><p className="mt-2 text-sm">{typeof row.payload?.narrativeBrief==='string'?row.payload.narrativeBrief:'Your original report remains saved.'}</p>{typeof row.payload?.cosmiqTitleCard?.imageUrl==='string'&&<img className="mt-3 rounded-xl" src={row.payload.cosmiqTitleCard.imageUrl} alt="Archived title artwork"/>}<p className="mt-2 text-xs text-muted-foreground">An earlier report; its title art and advice may predate your current story character.</p></details>):<p>No earlier reports saved.</p>}{query.hasNextPage&&<Button disabled={query.isFetchingNextPage} onClick={()=>void query.fetchNextPage()}>More saved reports</Button>}</div>;
}
export function WeeklyGrowthReflection({episodes,onOpen,initialOpen=false,isActive=true}:{episodes:Episode[];onOpen:(episode:Episode)=>void;initialOpen?:boolean;isActive?:boolean}){
 const [open,setOpen]=useState(initialOpen),[archive,setArchive]=useState(false),query=useGrowthEvidence(open&&isActive),navigate=useNavigate();
 useEffect(()=>{if(initialOpen)setOpen(true);},[initialOpen]);
 const book=query.data?episodes.find(e=>e.status==='ready'&&!e.superseded_by&&e.window_end>=query.data!.window.start&&e.window_end<=query.data!.window.end&&e.pages.some(p=>p.identity_verified&&p.image_path)):undefined;
 const image=useStoryImage(book?.pages.find(p=>p.identity_verified&&p.image_path)?.image_path);
 return <section className="story-menu story-surface p-4"><Button variant="ghost" className="story-title h-auto min-h-11 w-full whitespace-normal text-left justify-start px-0 text-lg" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>Your week in the story</Button>{open&&<div className="mt-3 space-y-4">{query.isLoading?<p role="status">Gathering your recorded week…</p>:query.isError?<p role="alert">Your week could not load. <Button variant="link" onClick={()=>void query.refetch()}>Retry</Button></p>:query.data&&<>
 <p className="text-sm text-muted-foreground">{query.data.window.label} · An optional reflection on your last seven days.</p>
 {book&&image.data&&<button aria-label={`Open ${book.title}`} onClick={()=>onOpen(book)} className="w-full text-left"><img src={image.data} alt="Artwork from your Episode" className="max-h-56 w-full rounded-xl object-cover"/><span className="text-sm">Open {book.title}</span></button>}
 <p>{query.data.items.length} completed {query.data.items.length===1?'quest':'quests'}, including {query.data.recurring} recurring {query.data.recurring===1?'commitment':'commitments'}. {query.data.milestones.length} campaign {query.data.milestones.length===1?'milestone':'milestones'} completed.{query.data.quests.length > query.data.items.length && ` Across ${query.data.quests.length} quest completions.`}</p>
 {!query.data.quests.length&&!query.data.milestones.length&&<p className="text-sm text-muted-foreground">A quiet recorded week is okay. Unchecked quests do not tell us how your week felt.</p>}
 {!!query.data.milestones.length&&<ul className="space-y-1">{query.data.milestones.map(m=><li key={m.id}>✓ {m.title}</li>)}</ul>}
 <div><h3 className="font-medium">Recorded companion growth</h3><ul className="mt-2 space-y-1">{STAT_KEYS.filter(key=>query.data!.totals[key]>0).map(key=><li key={key}>{ATTRIBUTE_DESCRIPTIONS[key].name} · +{query.data!.totals[key]} direct points</li>)}</ul><p className="mt-2 text-xs text-muted-foreground">Direct awards only; bonus echo gains are separate. No growth is invented from a story or an unchecked quest.</p></div>
 <p className="font-serif text-lg">What would you like to carry into your next week?</p><p className="text-sm text-muted-foreground">Keep something that helped, make room for an interest, or leave more room for rest. Your goals lead the plan.</p>
 <Button onClick={()=>navigate('/journeys',{state:{companionPlannerLaunchIntent:{id:crypto.randomUUID(),selectedDate:format(new Date(),'yyyy-MM-dd'),starterIntent:'goal_breakdown',message:'Help me plan one small next step based on my goals and interests. Ask what I would like to carry forward from this week; do not optimize my lowest stat.'}}})}>Plan a next step</Button>
 </>}
 <details onToggle={e=>{if(e.currentTarget.open)setArchive(true);}}><summary className="cursor-pointer text-sm">Earlier stat reports</summary>{archive&&<EarlierReports/>}</details>
 </div>}</section>;
}
