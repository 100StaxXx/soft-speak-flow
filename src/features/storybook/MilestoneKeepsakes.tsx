import type { Episode, EpisodePage } from '@/shared/seasonalEpisodes';
import { useStoryImage } from './useStorybook';
export function milestoneKeepsakes(episodes:Episode[]) {
 const seen=new Set<string>();
 return episodes.filter(e=>e.status==='ready'&&!e.superseded_by).flatMap(episode=>episode.facts.filter(f=>f.kind==='milestone').flatMap(f=>{
  const page=episode.pages.find(p=>p.identity_verified&&p.image_path&&p.evidence_ids.includes(f.id)) || episode.pages.find(p=>p.identity_verified&&p.image_path);
  if(!page||seen.has(f.id))return [];seen.add(f.id);return [{id:f.id,title:f.title,page,episode}];
 }));
}
function Keepsake({title,page,open}:{title:string;page:EpisodePage;open:()=>void}) {
 const image=useStoryImage(page.image_path);
 return <button onClick={open} className="flex min-h-24 w-full items-center gap-3 rounded-2xl border border-amber-100/20 bg-background/70 p-3 text-left">
  {image.data&&<img src={image.data} alt="" className="h-20 w-20 rounded-lg object-cover"/>}
  <span><strong className="block">{title}</strong><span className="text-xs text-muted-foreground">Milestone keepsake · Open its Episode</span></span>
 </button>;
}
export function MilestoneKeepsakes({episodes,onOpen}:{episodes:Episode[];onOpen:(e:Episode)=>void}) {
 const keepsakes=milestoneKeepsakes(episodes);
 return <details className="rounded-2xl border border-amber-100/20 p-4"><summary className="cursor-pointer font-medium">Milestone keepsakes · {keepsakes.length}</summary><p className="my-3 text-sm text-muted-foreground">Your campaign milestones, remembered through the same artwork and characters as your Episodes.</p>{keepsakes.length?<div className="space-y-3">{keepsakes.map(k=><Keepsake key={k.id} title={k.title} page={k.page} open={()=>onOpen(k.episode)}/>)}</div>:<p className="text-sm text-muted-foreground">When a completed milestone appears in a finished Episode, its keepsake will be waiting here.</p>}</details>;
}
