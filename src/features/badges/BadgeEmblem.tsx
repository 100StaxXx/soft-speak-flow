import { BookOpen,Compass,Flame,Footprints,Hammer,Heart,Leaf,MessageCircle,Palette,Shield,Sparkles,Utensils,Star } from 'lucide-react';
const symbols=[Compass,Flame,Shield,BookOpen,Footprints,Utensils,Palette,Hammer,Heart,MessageCircle,Leaf,Sparkles];
const colors=['#e8c77a','#c9a3f3','#72d8c4','#8ebbef','#c7d485','#efb18e','#c99ce6','#a1ceb8','#ec9faf','#b8a5ee','#8fd4eb','#ead28b'];
/** A distinct medallion for every badge: collection sigil, ten rune arrangements. */
export function BadgeEmblem({id,earned,size='normal'}:{id:string;earned:boolean;size?:'normal'|'large'}){
 const [c,n]=id.replace('cosmiq_badge_','').split('_').map(Number);const Icon=symbols[c-1]||Star;
 return <span aria-hidden="true" className={`relative mx-auto flex items-center justify-center rounded-full border ${size==='large'?'h-28 w-28':'h-16 w-16'} ${earned?'':'opacity-50 grayscale'}`} style={{color:colors[c-1],borderColor:'currentColor',background:'radial-gradient(circle, #41405277, #10121c 72%)',boxShadow:earned?'0 0 24px #e8c77a16':undefined}}>
  <Icon className={size==='large'?'h-10 w-10':'h-6 w-6'} strokeWidth={1.4}/>
  {Array.from({length:n},(_,i)=><span key={i} className="absolute h-1 w-1 rounded-full bg-current" style={{left:`${50+42*Math.cos((i/n*360-90)*Math.PI/180)}%`,top:`${50+42*Math.sin((i/n*360-90)*Math.PI/180)}%`,transform:'translate(-50%, -50%)'}}/>)}
 </span>;
}
