import {describe,expect,it} from 'vitest';
import {buildRhythmChart} from './rhythmChart';
import {CURATED_RHYTHM_TRACKS} from '@/data/curatedRhythmTracks';
import type {ArcadeDifficulty} from '@/types/arcadeDifficulty';
const difficulties:ArcadeDifficulty[]=['beginner','easy','medium','hard','master'];
describe('musical rhythm charts',()=>{
 it.each(difficulties)('%s has rests and varied spacing on the song grid',difficulty=>{
  for(const song of CURATED_RHYTHM_TRACKS){
   const notes=buildRhythmChart(song,difficulty),times=[...new Set(notes.map(note=>note.expectedHitTime))];
   const gaps=times.slice(1).map((time,index)=>Math.round((time-times[index])*song.bpm/60000*4)/4);
   expect(new Set(gaps).size).toBeGreaterThanOrEqual(3);
   expect(Math.max(...gaps)).toBeGreaterThanOrEqual(1.5);
   expect(times[0]).toBeGreaterThanOrEqual(2000);
   expect(times.at(-1)!).toBeGreaterThan((song.duration_seconds-8)*1000);expect(times.at(-1)!).toBeLessThan(song.duration_seconds*1000);
   for(const time of times){const quarterBeats=(time-song.beat_offset_ms)*song.bpm/60000*4;expect(quarterBeats).toBeCloseTo(Math.round(quarterBeats));}
   expect(new Set(notes.map(note=>`${note.lane}:${note.expectedHitTime}`)).size).toBe(notes.length);
  }
 });
 it('replays a learnable chart, adds density with difficulty, and keeps easy charts single-lane',()=>{
  const song=CURATED_RHYTHM_TRACKS[0],easy=buildRhythmChart(song,'easy');
  expect(buildRhythmChart(song,'easy')).toEqual(easy);
  expect(new Set(easy.map(note=>note.expectedHitTime)).size).toBe(easy.length);
  expect(buildRhythmChart(song,'hard').length).toBeGreaterThan(easy.length);
 });
});
