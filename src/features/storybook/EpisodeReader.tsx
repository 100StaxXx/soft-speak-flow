import { playStorySound } from '@/utils/storySounds';
import { episodeFactItems, specialEpisodeBadge } from '@/shared/episodeSpecialEvents';
import './EpisodeReader.css';
import type { StorybookStatus } from './storybookStatus';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Bookmark } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { EpisodeNotes } from './EpisodeNotes';
import { Button } from '@/components/ui/button';
import type { Episode } from '@/shared/seasonalEpisodes';
import { localDateKey, shiftDateKey } from '@/shared/seasonalEpisodes';
import { storyAction, useStoryImage, loadOriginalBook, loadAdjacentChapter } from './useStorybook';
import { StoryBookCover, StoryMotion } from './StoryMotion';
export function launchTomorrow(navigate:ReturnType<typeof useNavigate>,timezone:string) {
 const date=shiftDateKey(localDateKey(new Date(),timezone),1);
 navigate('/journeys',{state:{companionPlannerLaunchIntent:{id:crypto.randomUUID(),starterIntent:'briefing_followup',target:'planner',selectedDate:date,message:'Prepare me for tomorrow'}}});
}
export function EpisodeReader({episode,history=[],settingId,timezone,storyStatus,onClose,onUpdated,sample=false,onOpenVersion,onOpenChapter,startOpen=false}:{history?:Episode[];settingId?:string;storyStatus?:StorybookStatus|null;startOpen?:boolean;onOpenChapter?:(book:Episode)=>void;onOpenVersion?:(book:Episode)=>void;episode:Episode;timezone:string;onClose:()=>void;onUpdated:()=>void;sample?:boolean}) {
 const navigate=useNavigate(),[opened,setOpened]=useState(startOpen||!!episode.finished_at||episode.position>0),[page,setPage]=useState(Math.min(episode.position,episode.pages.length-1)),[choice,setChoice]=useState(episode.choice_id),[error,setError]=useState(''),[correction,setCorrection]=useState(episode.correction||''),[finished,setFinished]=useState(!!episode.finished_at),[choosing,setChoosing]=useState(false);
 const [resumeRibbon,setResumeRibbon]=useState(!sample && !episode.finished_at && episode.position>0);
 const [finishRibbon,setFinishRibbon]=useState(false);
 const queue=useRef(Promise.resolve()),heading=useRef<HTMLHeadingElement>(null);
 const scrollArea=useRef<HTMLDivElement>(null);
 const current=episode.pages[page],last=page===episode.pages.length-1;
 const illustratedPage=current?.image_path ? current : episode.pages.find(p=>p.image_path);
 const image=useStoryImage(illustratedPage?.image_path);
 useEffect(()=>{
  if(!opened)return;
  if(scrollArea.current)scrollArea.current.scrollTop=0;
  heading.current?.focus({preventScroll:true});
 },[page,opened]);
 const [neighbors,setNeighbors]=useState<{previous:Episode|null;next:Episode|null}|null>(null);
 const [chapterError,setChapterError]=useState(''),[chapterLoading,setChapterLoading]=useState(false),[chapterRetry,setChapterRetry]=useState(0);
 const chapterLock=useRef(false),mounted=useRef(true),unsynced=useRef<{position:number;finished:boolean}|null>(null);
 const canBrowse=!!onOpenChapter&&!sample&&!episode.superseded_by;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{
  if(!canBrowse)return;
  let active=true;
  setNeighbors(null);setChapterError('');
  Promise.all([loadAdjacentChapter(episode,'previous'),loadAdjacentChapter(episode,'next')])
   .then(([previous,next])=>{if(active)setNeighbors({previous,next});})
   .catch(()=>{if(active)setChapterError('Chapters could not load. Please try again.');});
  return()=>{active=false;};
 },[episode.id,canBrowse,chapterRetry]);
 async function openChapter(book:Episode) {
  if(chapterLock.current)return;
  chapterLock.current=true;setChapterLoading(true);setChapterError('');
  try {
   // Finish pending progress writes before fetching the destination's current bookmark.
   await queue.current;
   if(unsynced.current){save(unsynced.current.position,unsynced.current.finished);await queue.current;}
   if(unsynced.current){if(mounted.current)setChapterError('Your place could not be saved. Try changing chapters again when connected.');return;}
   const fresh=await loadOriginalBook(book.id);
   if(fresh.status!=='ready'||fresh.superseded_by)throw new Error('Chapter unavailable');
   if(mounted.current)onOpenChapter?.(fresh);
  } catch {if(mounted.current)setChapterError('This chapter could not open. Please try again.');}
  finally {chapterLock.current=false;if(mounted.current)setChapterLoading(false);}
 }
 function save(position:number,finish=false) {
  if(sample||episode.superseded_by)return;
  queue.current=queue.current.then(async()=>{await storyAction('read',{id:episode.id,position,finished:finish});unsynced.current=null;onUpdated();}).catch(()=>{unsynced.current={position,finished:finish};setError('Reading progress could not sync. Your book is safe; try again when connected.');});
 }
 function turn(next:number) {setResumeRibbon(false);void playStorySound('page');setPage(next);save(next);}
 async function choose(id:string) {if(episode.superseded_by)return;setChoosing(true);try{await storyAction('choice',{id:episode.id,choice_id:id});setChoice(id);onUpdated();}catch{setError('Choice could not be saved. Please try again.');}finally{setChoosing(false);}}
 return <Dialog open onOpenChange={open=>{if(!open)onClose();}}><DialogContent className={opened ? "episode-reader w-[min(calc(100vw-1rem),46rem)] max-h-[92dvh] max-w-none overflow-hidden rounded-3xl p-0 transition-[width,background-color] duration-500 ease-out motion-reduce:transition-none" : "w-[min(92vw,46.125dvh)] max-w-none transition-[width,background-color] duration-500 ease-out motion-reduce:transition-none overflow-hidden rounded-2xl border-0 bg-transparent p-0 shadow-none [&>button]:z-20 [&>button]:rounded-full [&>button]:bg-black/50 [&>button]:p-2"}>
  <div ref={scrollArea} className={opened ? "episode-reader__scroll relative grid max-h-[92dvh] gap-4 overflow-y-auto overscroll-contain [overflow-anchor:none]" : undefined}>
  <header className={opened ? "episode-reader__masthead" : "sr-only"}>
   {opened&&<span aria-hidden="true" className="episode-reader__star">✦</span>}
  <DialogTitle className="episode-reader__title">{sample?'Sample Episode':episode.title}</DialogTitle><DialogDescription className="episode-reader__date">{sample?'A preview of the experience. This is not your personal story.':`${episode.kind==='prologue'?'Your prologue':'Inspired by your day'} · ${new Date(episode.window_end).toLocaleDateString(undefined,{timeZone:timezone})}`}</DialogDescription>
  </header>
  <Tabs defaultValue="story" key={episode.id} className="episode-reader__tabs">
  {opened && <TabsList aria-label="Episode sections" className="episode-reader__tablist">
    <TabsTrigger value="story">Story</TabsTrigger><TabsTrigger value="setting">Setting</TabsTrigger><TabsTrigger value="characters">Characters</TabsTrigger>
  </TabsList>}
  <TabsContent value="story" className="grid gap-4 mt-0">
  {opened&&canBrowse&&<nav aria-label="Chapter navigation" className="space-y-2">
   <div className="flex items-center justify-between gap-2">
    <Button variant="ghost" className="h-auto min-h-11 flex-1 whitespace-normal px-2" disabled={!neighbors?.previous||chapterLoading||choosing} onClick={()=>void openChapter(neighbors!.previous!)}><ChevronLeft className="mr-1 h-4 w-4"/>Previous chapter</Button>
    <Button variant="ghost" className="h-auto min-h-11 flex-1 whitespace-normal px-2" disabled={!neighbors?.next||chapterLoading||choosing} onClick={()=>void openChapter(neighbors!.next!)}>Next chapter<ChevronRight className="ml-1 h-4 w-4"/></Button>
   </div>
   {chapterLoading&&<p role="status" className="text-sm">Opening chapter…</p>}
   {!neighbors&&!chapterError&&<p role="status" className="text-sm">Loading chapters…</p>}
   {chapterError&&<p role="alert" className="text-sm">{chapterError} {!neighbors&&<Button variant="link" onClick={()=>setChapterRetry(v=>v+1)}>Try again</Button>}</p>}
  </nav>}
  {opened&&!sample&&specialEpisodeBadge(episode.facts)&&<p className="w-fit rounded-full border border-amber-200/30 bg-amber-200/10 px-3 py-1 text-xs text-amber-100">{specialEpisodeBadge(episode.facts)}</p>}
  {opened&&episode.superseded_by&&<p className="text-sm text-amber-100">Original version · kept for your memories. Reading this version does not change your current book.</p>}
  {opened&&!sample&&episode.repair_of&&onOpenVersion&&<Button variant="ghost" onClick={async()=>{try{onOpenVersion(await loadOriginalBook(episode.repair_of!));}catch{setError('The earlier version could not load.');}}}>View previous version</Button>}
  {!opened&&image.data&&<img src={image.data} alt="" aria-hidden className="hidden"/>}
  {!opened?<StoryBookCover title={episode.title} onOpen={()=>setOpened(true)}/>:<>
   <StoryMotion kind="page" motionKey={page}><article className="relative space-y-4">
    {resumeRibbon && <i aria-hidden="true" className="episode-ribbon episode-resume" onAnimationEnd={() => setResumeRibbon(false)} />}
    <h2 tabIndex={-1} ref={heading} className="episode-reader__folio">Page {page+1} of {episode.pages.length}</h2>
    {illustratedPage && (image.data
     ? <img src={image.data} alt={episode.pages.find(p=>p.image_path===illustratedPage.image_path)?.scene || 'Episode illustration'} className="aspect-square max-h-[42dvh] w-full rounded-2xl object-contain"/>
     : <div role="status" className="flex aspect-square max-h-[42dvh] items-center justify-center rounded-2xl bg-indigo-950/30">{image.isError?<Button variant="ghost" onClick={()=>image.refetch()}>Reload illustration</Button>:'Unfolding this page…'}</div>)}
    <p className="episode-reader__prose" data-opening={page===0}>{current?.text}</p>
    {!!current?.evidence_ids.length&&<details className="text-sm text-muted-foreground"><summary>Inspired by your day</summary><ul className="mt-2 list-disc pl-5">{episodeFactItems(episode.facts.filter(f=>current.evidence_ids.includes(f.id))).map(f=><li key={f.id}>{f.title}{f.occurrences && f.occurrences > 1 ? ` · ${f.occurrences} completions` : ""}</li>)}</ul></details>}
   </article></StoryMotion>
   <div className="flex items-center justify-between gap-3"><Button variant="ghost" disabled={page===0||chapterLoading} onClick={()=>turn(page-1)}><ChevronLeft className="mr-1 h-4 w-4"/>Previous</Button>{!last?<Button disabled={chapterLoading} onClick={()=>turn(page+1)}>Next page<ChevronRight className="ml-1 h-4 w-4"/></Button>:<Button disabled={chapterLoading} onClick={()=>{if(!finished){void playStorySound('finish');setFinishRibbon(true);}setFinished(true);save(page,true);}}><Bookmark className="mr-2 h-4 w-4"/>{finished?'Episode finished':'Finish Episode'}</Button>}</div>
   {last&&!sample&&!episode.superseded_by&&storyStatus&&<section aria-label="Episode schedule" className="space-y-1 rounded-xl border p-3">
    <h3 className="font-medium">{storyStatus.title}</h3>
    <p className="text-sm text-muted-foreground">{storyStatus.description}</p>
   </section>}
   {last&&finished&&<StoryMotion kind="bookmark"><div className="relative space-y-4 rounded-2xl border border-amber-100/20 bg-amber-100/5 p-4">
    {finishRibbon && <i aria-hidden="true" className="episode-ribbon episode-finish" />}
    {!sample&&!episode.superseded_by&&!!episode.script?.choices.length&&<div className="space-y-2"><h3 className="font-medium">Where might your story go?</h3><p className="text-xs text-muted-foreground">Save a direction for the next Episode you choose to create.</p>{episode.script.choices.map(c=><Button key={c.id} aria-pressed={choice===c.id} variant={choice===c.id?'default':'outline'} className="mr-2 h-auto min-h-11 whitespace-normal text-left" disabled={!!choice||choosing} onClick={()=>choose(c.id)}>{c.label}{choice===c.id?' ✓':''}</Button>)}{choice&&<p className="text-sm">{episode.script.choices.find(c=>c.id===choice)?.consequence}</p>}</div>}
    <h3 className="font-serif text-xl">Tomorrow is still yours to shape</h3><p className="text-sm text-muted-foreground">Review commitments, carry something forward, or make room for rest. Your Guide will help you build a plan before you confirm it.</p>
    <Button onClick={()=>{onClose();if(!sample)launchTomorrow(navigate,timezone);}}>{sample?'Close sample':'Shape tomorrow'}</Button><Button variant="ghost" onClick={onClose}>Return to bookshelf</Button>
   </div></StoryMotion>}
   {!sample&&!episode.superseded_by&&<details className="text-sm"><summary>Something in the story needs correcting?</summary><label className="mt-2 block">What should future Episodes remember?<textarea className="my-2 min-h-20 w-full rounded-xl border bg-background p-3" maxLength={1000} value={correction} onChange={e=>setCorrection(e.target.value)}/></label><Button variant="outline" onClick={async()=>{try{await storyAction('correction',{id:episode.id,text:correction});setError('Correction saved for future Episodes. This published book stays unchanged.');onUpdated();}catch{setError('Correction could not be saved.');}}}>Save correction</Button></details>}
  </>}
  </TabsContent>
  {opened && (['setting','characters'] as const).map(section => <TabsContent key={section} value={section}>
    <EpisodeNotes section={section} episode={episode} page={page} history={history} settingId={settingId}/>
  </TabsContent>)}
  </Tabs>
  {error&&<p role="status" className="text-sm">{error}</p>}
 </div></DialogContent></Dialog>;
}
