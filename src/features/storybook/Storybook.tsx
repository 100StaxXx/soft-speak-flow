import {WeeklyGrowthReflection} from './WeeklyGrowthReflection';
import { MilestoneKeepsakes } from './MilestoneKeepsakes';
import { CompanionGrowthPaths } from "./CompanionGrowthPaths";
import { useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { localDateKey, seasonalArcTitle, type Episode } from '@/shared/seasonalEpisodes';
import { loadOriginalBook, loadBooks, useStorybook, useStoryImage } from './useStorybook';
import { EpisodeReader } from './EpisodeReader';
import { EpisodeSettings } from './EpisodeSettings';
import { StoryMotion } from './StoryMotion';
import { canContinueStory, earlierUnfinishedChapters, storybookStatus } from './storybookStatus';
import { StorybookStatusCard } from './StorybookStatusCard';
const EarlierMemories=lazy(()=>import('@/components/CompanionStoryJournal').then(m=>({default:m.CompanionStoryJournal})));
export function BookCard({episode,onOpen,timezone}:{episode:Episode;onOpen:()=>void;timezone:string}) {
 const image=useStoryImage(episode.pages[0]?.image_path);
 return <button onClick={onOpen} className="flex w-full items-center gap-4 rounded-2xl border border-white/10 bg-background/60 p-3 text-left transition-colors hover:border-amber-100/40">
  {image.data?<img src={image.data} alt="" loading="lazy" className="h-20 w-16 rounded-md object-cover shadow-lg"/>:<span className="flex h-20 w-16 shrink-0 items-center justify-center rounded-md bg-indigo-950"><BookOpen className="text-amber-100"/></span>}
  <span><span className="block font-serif text-lg">{episode.title}</span><span className="text-xs text-muted-foreground">{episode.kind==='prologue'?'Prologue':localDateKey(new Date(episode.window_end),timezone)} · {episode.finished_at?'Read again':episode.position?'Continue reading':'Open book'}</span></span>
 </button>;
}
export function Storybook({isActive=true,layoutMode}:{isActive?:boolean;layoutMode?:'mobile'|'desktop'|string}) {
 const location=useLocation(),consumedLink=useRef<string|null>(null);
 const story=useStorybook(isActive),[selected,setSelected]=useState<Episode|null>(null),[settings,setSettings]=useState(false),[earlier,setEarlier]=useState(false),[older,setOlder]=useState<Episode[]>([]),[more,setMore]=useState(true),[loadingMore,setLoadingMore]=useState(false),[error,setError]=useState('');
 const episodes=[...(story.data?.episodes||[]),...older].filter((e,i,all)=>all.findIndex(x=>x.id===e.id)===i),ready=episodes.filter(e=>e.status==='ready'&&!e.superseded_by);
 const [chapterOpen,setChapterOpen]=useState(false);
 const readable=ready.find(e=>e.pages?.length) ?? story.data?.lastReadable;
 const openLast=readable ? ()=>{setChapterOpen(true);setSelected(readable);} : undefined;
 const earlierUnfinished=earlierUnfinishedChapters(episodes);
 const status=story.data?storybookStatus(story.data.preferences,episodes):null;
 const [retrying,setRetrying]=useState(false),[retryMessage,setRetryMessage]=useState('');
 const retryLock=useRef(false),continueLock=useRef(false);
 const [continuing,setContinuing]=useState(false);
 const canContinue=story.data ? canContinueStory(story.data.preferences,episodes) : false;
 async function continueStory(){
  if(!canContinue||continueLock.current)return;
  continueLock.current=true;setContinuing(true);setError('');setRetryMessage('');
  try{
   const chapter=await story.act({action:'continue'});
   if(!chapter?.id)throw new Error('Missing chapter');
   const saved=ready.find(book=>book.id===chapter.id);
   if(chapter.status==='ready' && saved){setChapterOpen(true);setSelected(saved);}
   else setRetryMessage(chapter.status==='ready'?'Today’s chapter is on your shelf.':chapter.status==='error'?'Today’s chapter could not be published.':'Your next chapter is in line.');
  }catch{setError('Couldn’t confirm your chapter. Refresh Storybook and try again.');}
  finally{continueLock.current=false;setContinuing(false);}
 }
 async function retryChapter(episodeId = status?.action==='retry' ? status.episodeId : undefined){
  if(!episodeId || !episodes.some(episode=>episode.id===episodeId&&episode.status==='error'&&!episode.superseded_by) || retryLock.current)return;
  retryLock.current=true;setRetrying(true);setError('');setRetryMessage('');
  try{await story.act({action:'retry',payload:{id:episodeId}});setRetryMessage('Your chapter is back in line. You can keep exploring while it is prepared.');}
  catch{setError('We couldn’t confirm that your chapter restarted. Check your connection and refresh Storybook before trying again.');}
  finally{retryLock.current=false;setRetrying(false);}
 }
 useEffect(()=>{
  const id=new URLSearchParams(location.search).get('episode');
  if(!id || !story.data || !story.user || consumedLink.current===id)return;
  let active=true;
  const open=(book:Episode)=>{if(active&&book.status==='ready'){consumedLink.current=id;setSelected(book);}};
  const book=story.data.episodes.find(e=>e.id===id);
  if(book)open(book);
  else if(/^[0-9a-f-]{36}$/i.test(id))void loadOriginalBook(id).then(open).catch(()=>{if(active)setError('This Episode could not be opened.');});
  return ()=>{active=false;};
 },[location.search,story.data,story.user?.id]);
 async function loadMore(){if(!story.user||!episodes.length)return;setLoadingMore(true);try{const rows=await loadBooks(story.user.id,episodes[episodes.length-1].window_end);setOlder(v=>[...v,...rows]);setMore(rows.length===60);}catch{setError('Earlier books could not load. Please try again.');}finally{setLoadingMore(false);}}
 return <div className="space-y-5" data-testid="cosmiq-storybook">
  <div className="flex items-center justify-between gap-3"><div><h2 className="font-serif text-2xl">Your Storybook</h2><p className="text-sm text-muted-foreground">One life. A growing collection of adventures.</p></div><Button variant="ghost" onClick={()=>setSettings(s=>!s)}>Settings</Button></div>
  {settings&&<EpisodeSettings/>}
  <CompanionGrowthPaths isActive={isActive}/>
  {story.isLoading&&<p role="status">Opening your bookshelf…</p>}
  {story.isError&&<p role="alert">Your books could not load. <Button variant="link" onClick={()=>story.refetch()}>Try again</Button></p>}
  <WeeklyGrowthReflection isActive={isActive} episodes={ready} onOpen={setSelected} initialOpen={new URLSearchParams(location.search).get('weekly')==='true'}/>
  <MilestoneKeepsakes episodes={ready} onOpen={setSelected}/>
  {status&&!story.isLoading&&!story.isError&&<StorybookStatusCard status={status} retrying={retrying} disabled={story.isSaving||retrying} onSettings={()=>setSettings(true)} onReadLast={status.action==='retry'||status.state==='hold' ? openLast : undefined} onRetry={()=>void retryChapter()}/>}
  {canContinue && !story.isError && <Button disabled={continuing || story.isSaving} onClick={()=>void continueStory()}>{continuing?'Creating…':'Create my next Episode'}</Button>}
  {retryMessage&&status?.state!=='ready'&&status?.state!=='preparing'&&status?.state!=='hold'&&<p role="status" className="text-sm leading-relaxed">{retryMessage}</p>}
  {ready.length>0&&<StoryMotion kind="shelf"><div className="space-y-3"><h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">{ready[0].finished_at?'Latest Episode':'Continue your story'}</h3><BookCard timezone={story.data?.preferences.timezone||'UTC'} episode={ready[0]} onOpen={()=>setSelected(ready[0])}/></div></StoryMotion>}
  {story.data?.arcs.map(arc=>{const books=ready.filter(e=>e.arc_id===arc.id);return books.length>0?<section key={arc.id} className="space-y-3"><h3 className="font-serif text-xl">{seasonalArcTitle(arc)} <span className="font-sans text-xs text-muted-foreground">{arc.starts_on.slice(0,4)}</span></h3><p className="text-sm text-muted-foreground">{arc.summary}</p><div className="grid gap-3 sm:grid-cols-2">{books.map(e=><BookCard timezone={story.data?.preferences.timezone||'UTC'} key={e.id} episode={e} onOpen={()=>setSelected(e)}/>)}</div></section>:null;})}
  {story.data && earlierUnfinished.length>0 && <details className="rounded-2xl border border-white/10 p-4">
   <summary className="cursor-pointer text-sm font-medium">Earlier chapters · {earlierUnfinished.length} unfinished</summary>
   <div className="mt-3 space-y-3">{earlierUnfinished.map(episode=>{
    const chapterStatus=storybookStatus(story.data!.preferences,[{...episode,repair_of:null,reader_requested_at:episode.reader_requested_at??episode.window_end}]);
    const chapterDate=Number.isFinite(Date.parse(episode.window_end))?new Date(episode.window_end).toLocaleDateString(undefined,{timeZone:story.data!.preferences.timezone||'UTC',month:'short',day:'numeric',year:'numeric'}):'Earlier chapter';
    return <div key={episode.id} aria-label={`${chapterDate}${episode.repair_of?' repair':''}`}>
     <p className="mb-2 text-sm text-muted-foreground">{chapterDate}{episode.repair_of?' · Book repair':''}</p>
     <StorybookStatusCard status={chapterStatus} retrying={retrying} disabled={story.isSaving||retrying} onSettings={()=>setSettings(true)} onReadLast={episode.status==='error' ? openLast : undefined} onRetry={()=>void retryChapter(episode.id)}/>
    </div>;
   })}</div>
  </details>}
  {more&&(story.data?.episodes.length||0)>=60&&<Button variant="outline" disabled={loadingMore} onClick={loadMore}>{loadingMore?'Loading…':'Earlier Episodes'}</Button>}
  {error&&<p role="alert">{error}</p>}
  <details open={earlier} onToggle={e=>setEarlier(e.currentTarget.open)} className="rounded-2xl border border-white/10 p-4"><summary className="cursor-pointer font-medium">Earlier memories</summary><p className="my-3 text-sm text-muted-foreground">Your original companion chapters stay here.</p>{earlier&&<Suspense fallback={<p>Opening earlier memories…</p>}><EarlierMemories isActive={isActive} layoutMode={layoutMode as 'mobile'|'desktop'}/></Suspense>}</details>
  {selected&&<EpisodeReader key={selected.id} episode={selected} history={episodes} settingId={story.data?.arcs.find(arc=>arc.id===selected.arc_id)?.story_setting} storyStatus={story.isError ? null : status} timezone={story.data?.preferences.timezone||'UTC'} startOpen={chapterOpen} onOpenChapter={book=>{setChapterOpen(true);setSelected(book);}} onOpenVersion={book=>{setChapterOpen(false);setSelected(book);}} onClose={()=>{setSelected(null);setChapterOpen(false);}} onUpdated={()=>{void story.refetch();}}/>}
 </div>;
}
