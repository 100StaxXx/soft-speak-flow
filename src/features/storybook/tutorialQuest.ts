/** Connect the first-day guide to the real Agenda composer, without creating demo tasks. */
export const TUTORIAL_QUEST_RESULT = 'cosmiq:first-day-quest-result';
export interface TutorialQuestResult { requestId: string; saved: boolean }
export const FIRST_QUEST_SUGGESTION = {
  title: 'Take five minutes for yourself', durationMinutes: 5, category: 'soul' as const,
};
export function reportTutorialQuestResult(requestId: string, saved: boolean) {
  window.dispatchEvent(new CustomEvent<TutorialQuestResult>(TUTORIAL_QUEST_RESULT, {detail: {requestId, saved}}));
}
