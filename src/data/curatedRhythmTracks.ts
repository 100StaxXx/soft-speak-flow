export const CURATED_RHYTHM_TRACKS = [
  {
    "id": "cosmiq-lofi-hip-hop",
    "title": "Lofi Hip Hop",
    "artist": "omfgdude",
    "genre": "Chill Hip-Hop",
    "audio_url": "/sounds/rhythm/lofi-hip-hop.mp3",
    "bpm": 90.06,
    "beat_offset_ms": 319,
    "duration_seconds": 150.127,
    "source_url": "https://opengameart.org/content/lofi-hip-hop"
  },
  {
    "id": "cosmiq-chills",
    "title": "Chills",
    "artist": "Holizna",
    "genre": "Chill Hip-Hop",
    "audio_url": "/sounds/rhythm/chills.mp3",
    "bpm": 96.0,
    "beat_offset_ms": 166,
    "duration_seconds": 174.948,
    "source_url": "https://opengameart.org/content/chills"
  },
  {
    "id": "cosmiq-chill-lofi",
    "title": "Chill Lofi Inspired",
    "artist": "omfgdude",
    "genre": "Chill Hip-Hop",
    "audio_url": "/sounds/rhythm/chill-lofi.mp3",
    "bpm": 79.0,
    "beat_offset_ms": 627,
    "duration_seconds": 123.167,
    "source_url": "https://opengameart.org/node/74097"
  },
  {
    "id": "cosmiq-funky-hip-hop",
    "title": "Funky Hip Hop Lofi Jam",
    "artist": "omfgdude",
    "genre": "Chill Hip-Hop",
    "audio_url": "/sounds/rhythm/funky-hip-hop.mp3",
    "bpm": 85.015,
    "beat_offset_ms": 7,
    "duration_seconds": 189.329,
    "source_url": "https://opengameart.org/content/funky-hip-hop-lofi-jam"
  },
  {
    "id": "cosmiq-the-past",
    "title": "The Past (8 Bit Lofi Hip Hop)",
    "artist": "TAD",
    "genre": "Chill Hip-Hop",
    "audio_url": "/sounds/rhythm/the-past.mp3",
    "bpm": 69.99,
    "beat_offset_ms": 13,
    "duration_seconds": 185.809,
    "source_url": "https://opengameart.org/content/the-past-8-bit-lofi-hip-hop"
  }
] as const;
export type RhythmRating = 'up' | 'down';
/** No back-to-back repeat; preferences influence variety without eliminating tracks forever. */
export function chooseRhythmTrack(previousId: string | null, ratings: Record<string, RhythmRating>, random = Math.random(), recentIds: readonly string[] = []) {
  const recent = new Set([...recentIds.slice(-3), previousId]);
  const fresh = CURATED_RHYTHM_TRACKS.filter(track => !recent.has(track.id));
  const candidates = fresh.length ? fresh : CURATED_RHYTHM_TRACKS.filter(track => track.id !== previousId);
  const weights = candidates.map(track => ratings[track.id] === 'up' ? 3 : ratings[track.id] === 'down' ? .35 : 1);
  let remaining = Math.min(.999999, Math.max(0, random)) * weights.reduce((sum, weight) => sum + weight, 0);
  return candidates.find((_, index) => (remaining -= weights[index]) < 0) || candidates[candidates.length - 1];
}
/** The first playable note stays on the song's actual beat grid, after the approach time. */
export function firstRhythmHit(bpm: number, beatOffsetMs = 0, approachMs = 2000) {
  const beatMs = 60000 / bpm;
  return beatOffsetMs + Math.ceil((approachMs - beatOffsetMs) / beatMs) * beatMs;
}
