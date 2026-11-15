import { useState } from 'react';
import { Star } from 'lucide-react';
import { useBadgeCollection } from './useBadgeCollection';
import { BadgeEmblem } from './BadgeEmblem';
import type { BadgeItem, BadgeCollection } from '@/shared/badgeActivity';
import { Button } from '@/components/ui/button';
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription } from '@/components/ui/dialog';

export function BadgeCollections(){return <BadgeCollectionsView query={useBadgeCollection()}/>;}
export function BadgeCollectionsView({query}:{query:{data?:BadgeCollection;isLoading:boolean;isError:boolean;refetch:()=>unknown;act:(action:string,payload:Record<string,unknown>)=>Promise<unknown>}}){
 const [filter,setFilter]=useState('All');const [selected,setSelected]=useState<BadgeItem|null>(null);const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 if(query.isLoading)return <p role="status" className="text-sm text-muted-foreground">Opening your collections…</p>;
 if(query.isError||!query.data)return <div className="rounded-2xl border border-white/10 p-4"><p className="text-sm text-muted-foreground">New collections could not refresh. Your earlier badges are still here.</p><Button variant="ghost" onClick={()=>void query.refetch()}>Refresh collections</Button></div>;
 const {items,favorites}=query.data;
 const categories=[...new Set(items.map(i=>i.category))];const active=categories.includes(filter)?filter:'All';
 const eligible=items.filter(i=>active==='All'||i.category===active);
 const earned=eligible.filter(i=>i.earnedAt).sort((a,b)=>b.earnedAt!.localeCompare(a.earnedAt!));
 const candidates=eligible.filter(i=>!i.earnedAt).sort((a,b)=>b.progress-a.progress||a.id.localeCompare(b.id));
 const leaders=active==='All'?categories.flatMap(c=>candidates.find(i=>i.category===c)||[]):[];
 const next=[...leaders,...candidates.filter(i=>!leaders.includes(i))].slice(0,active==='All'?12:10);
 const chosen=items.filter(i=>favorites.includes(i.id)&&i.earnedAt);
 const detail=selected?items.find(i=>i.id===selected.id):null;
 const cards=(list:BadgeItem[])=> <div className="grid gap-3" style={{gridTemplateColumns:"repeat(auto-fill, minmax(min(100%, 128px), 1fr))"}}>{list.map(item=><button key={item.id} type="button" onClick={()=>{setSelected(item);setError('');}} className="min-w-0 rounded-2xl border border-amber-200/15 bg-gradient-to-b from-violet-400/10 to-black/20 p-4 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200" aria-label={`${item.name}, ${item.earnedAt?'earned':item.difficulty}`}>
  <BadgeEmblem id={item.id} earned={!!item.earnedAt}/><span className="mt-3 block text-sm font-semibold leading-snug">{item.name}</span><span className="mt-1 block text-xs text-muted-foreground">{item.earnedAt?'Earned':item.difficulty}{favorites.includes(item.id)?' · Favorite':''}</span>
  {!item.earnedAt&&<progress className="mt-3 h-1 w-full accent-amber-200" max={100} value={Math.round(item.progress*100)} aria-label={`${item.name} progress`}/>}
 </button>)}</div>;
 async function favorite(){if(!detail||busy)return;setBusy(true);setError('');try{await query.act('favorite',{id:detail.id,selected:!favorites.includes(detail.id)});}catch(e){setError(e instanceof Error?e.message:'Could not save favorite.');}finally{setBusy(false);}}
 return <section aria-label="Badge collections" className="space-y-6">
  {chosen.length>0&&<div><h4 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Star className="h-4 w-4 text-amber-200"/>Your favorites</h4>{cards(chosen)}</div>}
  <div className="flex gap-2 overflow-x-auto pb-2" aria-label="Collections">{['All',...categories].map(c=><button key={c} type="button" aria-pressed={active===c} onClick={()=>setFilter(c)} className={`shrink-0 rounded-full border px-4 py-2 text-sm ${active===c?'border-amber-200/50 bg-amber-200/10 text-amber-100':'border-white/10 text-muted-foreground'}`}>{c}</button>)}</div>
  {earned.length>0&&<details className="rounded-2xl border border-white/10 p-4" open={earned.length<=12}><summary className="mb-3 cursor-pointer text-sm font-semibold">Earned in this collection · {earned.length}</summary>{cards(earned)}</details>}
  {next.length>0&&<div><h4 className="mb-3 text-sm font-semibold">Paths to explore</h4>{cards(next)}</div>}
  <p className="text-sm text-muted-foreground">More collections appear when you begin those activities. Secret badges reveal themselves only when earned. These collections do not require a daily streak.</p>
  <Dialog open={!!detail} onOpenChange={open=>{if(!open)setSelected(null);}}><DialogContent className="max-w-md rounded-3xl border-amber-200/20 bg-[#171829]">
   <DialogHeader><DialogTitle className="font-display text-xl text-amber-100">{detail?.name}</DialogTitle><DialogDescription>{detail?.category} · {detail?.difficulty}</DialogDescription></DialogHeader>
   {detail&&<><BadgeEmblem id={detail.id} earned={!!detail.earnedAt} size="large"/><p className="text-sm leading-relaxed">{detail.requirement}</p>{detail.earnedAt?<><p className="text-sm text-muted-foreground">Earned {new Date(detail.earnedAt).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</p><Button variant="outline" disabled={busy||(!favorites.includes(detail.id)&&favorites.length>=3)} onClick={()=>void favorite()}>{favorites.includes(detail.id)?'Remove favorite':'Add to favorites'}</Button><p className="text-xs text-muted-foreground">Choose up to three earned favorites.</p></>:<><progress className="h-2 w-full accent-amber-200" max={100} value={Math.round(detail.progress*100)} aria-label="Badge progress"/><p className="text-xs text-muted-foreground">Progress reflects the requirement that still has the furthest to go.</p></>}{error&&<p role="alert" className="text-sm">{error}</p>}</>}
  </DialogContent></Dialog>
 </section>;
}
