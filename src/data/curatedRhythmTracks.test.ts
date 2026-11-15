import { ENCOUNTER_MUSIC } from './encounterMusic';
import { describe, expect, it } from 'vitest';
import { chooseRhythmTrack, CURATED_RHYTHM_TRACKS, firstRhythmHit } from './curatedRhythmTracks';
describe('curated rhythm soundtrack', () => {
  it('covers every song without repeating the previous one', () => {
    const seen = new Set<string>(); let previous: string | null = null;
    for(let i = 0; i < 120; i++) {
      const song = chooseRhythmTrack(previous, {}, (i * .61803398875) % 1);
      expect(song.id).not.toBe(previous); seen.add(song.id); previous = song.id;
    }
    expect(seen.size).toBe(CURATED_RHYTHM_TRACKS.length);
  });
  it('keeps disliked songs available while preferring liked ones', () => {
    const ratings = { [CURATED_RHYTHM_TRACKS[0].id]: 'up' as const, [CURATED_RHYTHM_TRACKS[1].id]: 'down' as const };
    const counts = new Map<string,number>();
    for(let i=0;i<1000;i++) { const song=chooseRhythmTrack(null,ratings,i/1000);counts.set(song.id,(counts.get(song.id)||0)+1); }
    expect(counts.get(CURATED_RHYTHM_TRACKS[0].id)).toBeGreaterThan(counts.get(CURATED_RHYTHM_TRACKS[1].id)!);
    expect(counts.get(CURATED_RHYTHM_TRACKS[1].id)).toBeGreaterThan(0);
  });
  it.each(CURATED_RHYTHM_TRACKS)('aligns the first note to $title', song => {
    const first = firstRhythmHit(song.bpm,song.beat_offset_ms);
    expect(first).toBeGreaterThanOrEqual(2000);
    expect((first-song.beat_offset_ms)/(60000/song.bpm)).toBeCloseTo(Math.round((first-song.beat_offset_ms)/(60000/song.bpm)));
  });
});

it('ships full songs rather than short excerpts',()=>{
 for(const track of CURATED_RHYTHM_TRACKS){expect(track.duration_seconds).toBeGreaterThan(120);expect(track.duration_seconds).toBeLessThan(600);}
});

it('keeps encounter tracks out of the rhythm-game library', () => {
 const battleUrls = new Set<string>(ENCOUNTER_MUSIC);
 for (const track of CURATED_RHYTHM_TRACKS) {
  expect(battleUrls.has(track.audio_url)).toBe(false);
  expect(track.source_url).toContain('https://opengameart.org/');
 }
});
