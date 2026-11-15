import { useEffect, useState } from 'react';
import { resolveMentorImageSource, loadMentorImage } from '@/utils/mentorImageLoader';

/** Decorative still portrait confined to the message player, never the transcript. */
export function GuideMessageBackdrop({slug,avatarUrl}:{slug:string|null;avatarUrl?:string|null}) {
  const [image,setImage]=useState<{key:string;url:string}|null>(null);
  const key=`${slug}:${avatarUrl}`;
  useEffect(()=>{
    let active=true;
    setImage(null);
    if(slug) void resolveMentorImageSource(slug,avatarUrl ?? undefined).then(url=>{if(active && url)setImage({key,url});}).catch(()=>undefined);
    return()=>{active=false;};
  },[slug,avatarUrl,key]);
  if(!image || image.key!==key)return null;
  return <div data-testid="daily-message-portrait" aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
    <img src={image.url} alt="" className="h-full w-full object-cover" style={{objectPosition:'center 25%'}} decoding="async"
      onError={()=>{if(slug)void loadMentorImage(slug).then(url=>setImage(url && url!==image.url?{key,url}:null)).catch(()=>setImage(null));}}/>
    <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/55 to-black/85"/>
  </div>;
}
