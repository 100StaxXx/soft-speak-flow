import type { ArcadeDifficulty } from '@/types/arcadeDifficulty';
import { firstRhythmHit } from '@/data/curatedRhythmTracks';
export type RhythmLane = 'moon' | 'star' | 'sun';
export interface ChartNote { lane: RhythmLane; expectedHitTime: number }
const lanes: RhythmLane[] = ['moon','star','sun'];
// Eight-beat phrases alternate space, syncopation, and short fills. No uniform note conveyor.
const phrases: Record<ArcadeDifficulty, number[][]> = {
 beginner: [[0,2,3,6],[0,1,4,6]],
 easy: [[0,1,2.5,3,5,7],[0,2,3,3.5,6,7]],
 medium: [[0,.5,1.5,2,3.5,4,5,5.5,7],[0,1,2,2.5,3,4.5,5,6,7.5]],
 hard: [[0,.5,1,1.5,3,4,4.5,5.5,6,6.5,7.5],[0,.5,1.5,2,2.5,3,4,5,5.5,6,7,7.5]],
 master: [[0,.5,.75,1.5,3.25,3.5,4,4.5,5,5.75,6,6.5,7,7.5],[0,.25,1,1.5,2,2.75,3,4,4.5,5,5.5,6.25,6.5,7.5]],
};
/** Stable song-specific charts make a song learnable, with difficulty changing its rhythm. */
export function buildRhythmChart({bpm,duration_seconds,beat_offset_ms=0,id='fallback'}: {
 bpm:number;duration_seconds:number;beat_offset_ms?:number;id?:string;
},difficulty:ArcadeDifficulty): ChartNote[] {
 const beatMs=60000/bpm;
 const first=firstRhythmHit(bpm,beat_offset_ms);
 const end=(Math.min(600,Math.max(30,Number.isFinite(duration_seconds)?duration_seconds:38))-.8)*1000;
 const seed=Array.from(id).reduce((value,char)=>(value*31+char.charCodeAt(0))>>>0,0);
 const notes:ChartNote[]=[];
 for(let phrase=0;first+phrase*8*beatMs<end;phrase++) {
  const pattern=phrases[difficulty][(phrase+seed)%2];
  pattern.forEach((beat,index)=>{
   const expectedHitTime=first+(phrase*8+beat)*beatMs;
   if(expectedHitTime>=end)return;
   const laneIndex=(seed+phrase+index+(index%3===2?1:0))%3;
   notes.push({lane:lanes[laneIndex],expectedHitTime});
   // Occasional two-lane chords, reserved for harder charts and phrase accents.
   if((difficulty==='hard'||difficulty==='master')&&beat===4&&phrase%2===1)
    notes.push({lane:lanes[(laneIndex+1)%3],expectedHitTime});
  });
 }
 return notes;
}
