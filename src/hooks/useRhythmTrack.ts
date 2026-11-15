import { readMediaHistory, rememberMedia } from '@/utils/arcadeMediaRotation';
import { useState, useCallback, useRef } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { chooseRhythmTrack, CURATED_RHYTHM_TRACKS, type RhythmRating } from '@/data/curatedRhythmTracks';

export interface RhythmTrack {
  id: string; audio_url: string; bpm: number; duration_seconds: number; genre: string;
  prompt: string; play_count: number; upvotes: number; downvotes: number; score: number;
  title?: string; artist?: string; beat_offset_ms?: number; source_url?: string;
}
const readRatings = (key: string): Record<string, RhythmRating> => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([, value]) => value === 'up' || value === 'down')) as Record<string, RhythmRating>;
  } catch { return {}; }
};

/** Reviewed songs ship with the app: no generation wait, network dependency, or silent empty library. */
export const useRhythmTrack = () => {
  const { user } = useAuth();
  const preferenceKey = `cosmiq-rhythm-ratings:${user?.id || 'guest'}`;
  const recentKey = `cosmiq-rhythm-last:${user?.id || 'guest'}`;
  const [track, setTrack] = useState<RhythmTrack | null>(null);
  const [userRating, setUserRating] = useState<RhythmRating | null>(null);
  const previous = useRef<string | null>(null);
  const fetchRandomTrack = useCallback(async (_difficulty?: string): Promise<RhythmTrack> => {
    let last = previous.current;
    try { last = localStorage.getItem(recentKey) || last; } catch { /* Storage is optional. */ }
    const ratings = readRatings(preferenceKey);
    const historyKey = `${recentKey}:history`;
    const song = chooseRhythmTrack(last, ratings, Math.random(), readMediaHistory(historyKey));
    rememberMedia(historyKey, song.id);
    previous.current = song.id;
    try { localStorage.setItem(recentKey, song.id); } catch { /* Still playable without storage. */ }
    const rating = ratings[song.id] || null;
    const next = { ...song, prompt: '', play_count: 0, upvotes: rating === 'up' ? 1 : 0,
      downvotes: rating === 'down' ? 1 : 0, score: rating === 'up' ? 1 : rating === 'down' ? -1 : 0 };
    setTrack(next); setUserRating(rating);
    return next;
  }, [preferenceKey, recentKey]);
  const rateTrack = useCallback(async (trackId: string, rating: RhythmRating) => {
    if (!CURATED_RHYTHM_TRACKS.some(song => song.id === trackId)) return false;
    const ratings = { ...readRatings(preferenceKey), [trackId]: rating };
    try { localStorage.setItem(preferenceKey, JSON.stringify(ratings)); } catch { return false; }
    setUserRating(rating);
    setTrack(current => current?.id === trackId ? { ...current, upvotes: rating === 'up' ? 1 : 0,
      downvotes: rating === 'down' ? 1 : 0, score: rating === 'up' ? 1 : -1 } : current);
    return true;
  }, [preferenceKey]);
  const incrementPlayCount = useCallback(async (_trackId: string) => {}, []);
  return { track, isLoading: false, isGenerating: false, error: null, userRating, fetchRandomTrack, rateTrack, incrementPlayCount };
};
