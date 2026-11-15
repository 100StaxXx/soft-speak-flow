import { localDateKey, type Episode, type EpisodePreferences } from '@/shared/seasonalEpisodes';

export function episodeTimeLabel(time = '21:00') {
  const [hour, minute] = time.split(':').map(Number);
  return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, '0')}` : ''} ${hour >= 12 ? 'PM' : 'AM'}`;
}

/** The headline follows the newest story cycle, not an arbitrary old failure.
 * Repairs belong to the original book and never become the next nightly episode. */
export function currentStoryEpisode(episodes: Episode[]) {
  const timestamp = (episode: Episode) => Date.parse(episode.window_end) || 0;
  return episodes.filter(episode => !episode.superseded_by && (!episode.repair_of || episode.status === 'ready') &&
      (episode.reader_requested_at !== null || episode.kind === 'prologue' || episode.status === 'ready'))
    .sort((a,b) => timestamp(b) - timestamp(a))[0];
}

export function earlierUnfinishedChapters(episodes: Episode[]) {
  const latest = currentStoryEpisode(episodes);
  return episodes.filter(episode => !episode.superseded_by && episode.status !== 'ready' && episode.id !== latest?.id);
}

export function chapterFailureDescription(code?:string|null) {
 if(code==='arc_planning_invalid_arc_contract'||code==='arc_review_arc_editorial_mismatch')
  return 'The story plan didn’t fit the earlier chapters, so this episode wasn’t published.';
 if(code==='illustration_story_image_identity_mismatch')
  return 'The illustration didn’t match your character, so this episode wasn’t published.';
 return 'This chapter wasn’t published. Your progress is safe.';
}

export interface StorybookStatus {
  state: 'off' | 'setup' | 'hold' | 'error' | 'queued' | 'preparing' | 'scheduled' | 'waiting' | 'ready';
  title: string;
  description: string;
  action: 'settings' | 'retry' | 'continue' | null;
  episodeId?: string;
}

export function storybookStatus(preferences: EpisodePreferences, episodes: Episode[], now = new Date()): StorybookStatus {
  const current = episodes.filter(episode => !episode.superseded_by);
  const latest = currentStoryEpisode(current);
  const pending = latest?.status !== 'ready' ? latest : undefined;
  if (!preferences.enabled || !preferences.ai_consent) return {
    state: 'off', title: 'Your stories are turned off', description: 'Turn on story creation in Settings when you’re ready.', action: 'settings',
  };
  if (preferences.character_setup_complete === false) return {
    state: 'setup', title: 'One more step before your story', description: 'Choose your story character, or continue with your companion only.', action: 'settings',
  };
  if (pending?.error_code === 'access_required') return {
    state: 'hold', title: 'Your story is on hold', description: 'Check your account access in Settings to continue story creation.', action: 'settings',
  };
  if (pending?.error_code === 'generation_budget_hold' || pending?.error_code === 'provider_quota_unavailable') return {
    state: 'hold', title: 'Episode creation is temporarily paused',
    description: 'We need to restore story creation on our side. Your progress is saved, and your published chapters are still available.', action: null,
  };
  if (pending?.error_code === 'identity_companion_reference_not_ready') return {
    state: 'hold', title: 'Your companion needs to be ready first',
    description: 'Check your companion’s preparation before trying this chapter again.', action: null,
  };
  if (pending) {
    const chapter = pending.kind === 'prologue' ? 'opening chapter' : 'episode';
    if (pending.error_code === 'paid_correction_paused') return {
      state: 'hold', title: 'This chapter needs attention', description: 'Your draft is saved, but it could not pass review. Your published chapters are still available.', action: null,
    };
    if (pending.status === 'error') return {
      state: 'error', title: `We couldn’t finish your ${chapter}`,
      description: chapterFailureDescription(pending.error_code), action: 'retry', episodeId: pending.id,
    };
    if (pending.error_code) return {
      state: 'queued', title: 'Your chapter is delayed',
      description: 'We’ll try again automatically. Your progress is saved, and you can keep reading earlier chapters.', action: null,
    };
    return {
      state: pending.status === 'queued' ? 'queued' : 'preparing',
      title: pending.status === 'queued' ? `Your ${chapter} is in line` : pending.status === 'illustrating' ? 'Adding the illustrations' : `Writing your ${chapter}`,
      description: 'You can keep exploring. Your chapter will appear here when it’s ready.', action: null,
    };
  }
  const timezone = preferences.timezone || 'UTC';
  const today = localDateKey(now, timezone);
  const date = latest?.reader_requested_at || latest?.window_end;
  if (latest?.status === 'ready' && !latest.finished_at && latest.pages?.length) return {
    state: 'ready', title: 'Your Episode is ready to read', description: 'Open your book to pick up where you left off.', action: null,
  };
  if (date && Number.isFinite(Date.parse(date)) && localDateKey(new Date(date), timezone) === today) return {
    state: 'ready', title: 'Today’s Episode is ready', description: `You can create another Episode after midnight in ${timezone.replaceAll('_',' ')}.`, action: null,
  };
  return {
    state: 'waiting', title: 'Your next chapter', action: 'continue',
    description: 'Create one Episode per day when you want to read. Your last story choice carries forward.',
  };
}

/** Never offer manual generation alongside an active job, hold, failure, or today's daily book. */
export function canContinueStory(preferences: EpisodePreferences, episodes: Episode[], now = new Date()) {
  return preferences.character_setup_complete === true && storybookStatus(preferences, episodes, now).action === 'continue' &&
    !episodes.some(e => !e.superseded_by && !e.repair_of && ['queued','writing','illustrating'].includes(e.status));
}
