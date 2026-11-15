import { playStorySound } from '@/utils/storySounds';
import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen } from "lucide-react";
import { BookOpeningVideo, BookOpeningAtmosphere, BOOK_OPENING_POSTER } from "./BookOpeningVideo";
import { useMotionProfile } from "@/hooks/useMotionProfile";
import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';
/** Shared book opening, page turn, bookmark and shelf motion. Page, bookmark and shelf motion complement the shared generated opening. */
export function StoryMotion({children,kind='page',motionKey}:{children:ReactNode;kind?:'book'|'page'|'bookmark'|'shelf'|'seal';motionKey?:string|number}) {
 const osReduced=useReducedMotion(),{profile,signals}=useMotionProfile(),reduced=osReduced||profile==="reduced"||signals.isBackgrounded;
 const initial=reduced?false:kind==='book'?{opacity:0,rotateY:-45,scale:.94}:kind==='bookmark'?{opacity:0,y:-12}:kind==='seal'?{opacity:0,scale:.85}:{opacity:0,x:kind==='page'?12:0,y:kind==='shelf'?8:0};
 return <motion.div key={motionKey} initial={initial} animate={{opacity:1,rotateY:0,scale:1,x:0,y:0}} transition={{duration:reduced?0:kind==='book'?.42:.22,ease:'easeOut'}} style={{transformOrigin:'left center'}}>{children}</motion.div>;
}

/** One cached Higgsfield opening shared by every reader; never blocks the story. */
export function StoryBookCover({title,onOpen}:{title:string;onOpen:()=>void}) {
 const [opening,setOpening]=useState(false),osReduced=useReducedMotion(),{profile,signals}=useMotionProfile();
 const completed=useRef(false),callback=useRef(onOpen);callback.current=onOpen;
 const finish=useCallback(()=>{if(!completed.current){completed.current=true;callback.current();}},[]);
 const reduced=osReduced||profile==='reduced'||signals.isLowPowerMode;
 useEffect(()=>{
  if(!opening)return;
  // Decode/autoplay/network failures must never trap the reader behind a movie.
  const deadline=setTimeout(()=>{if(!completed.current){completed.current=true;callback.current();}},10000);
  return ()=>clearTimeout(deadline);
 },[opening]);
 return <div className="relative aspect-[9/16] w-full overflow-hidden text-amber-50">
  {opening ? <>
    <BookOpeningVideo onFinish={finish} />
    <button type="button" className="absolute bottom-3 right-3 min-h-11 rounded-full border border-white/25 bg-black/70 px-4 text-sm" onClick={finish}>Skip opening</button>
  </> : <button type="button" aria-label={`Open your book: ${title}`} onClick={()=>{void playStorySound('open');if(reduced)finish();else setOpening(true);}}
    className="relative flex h-full w-full flex-col items-center justify-end gap-3 p-7 text-center">
    <BookOpeningAtmosphere />
    <img src={BOOK_OPENING_POSTER} alt="" className="storybook-opening-media absolute inset-0 h-full w-full object-contain" />
    <span className="relative font-serif text-3xl drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">{title}</span><span className="relative flex items-center gap-2 text-sm"><BookOpen className="h-5 w-5"/>Open your book</span>
  </button>}
 </div>;
}
