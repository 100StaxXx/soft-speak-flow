export function readCreatedCampaignIdeas(userId: string): string[] {
  try { const value = JSON.parse(localStorage.getItem(`cosmiq:campaign-ideas:v1:${userId}:created`) || '[]'); return Array.isArray(value) ? value.filter(key => typeof key === 'string') : []; } catch { return []; }
}
export function markCampaignIdeaCreated(userId: string, ideaKey: string): void {
  try { localStorage.setItem(`cosmiq:campaign-ideas:v1:${userId}:created`, JSON.stringify([...new Set([...readCreatedCampaignIdeas(userId), ideaKey])])); } catch { /* The current screen still hides it when storage is unavailable. */ }
}
