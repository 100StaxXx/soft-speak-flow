export interface CampaignEvidence { id: string; kind: 'interest' | 'aspiration' | 'quest' | 'check-in'; text: string; date?: string; dates?: string[] }
export interface CampaignIdea { key: string; title: string; goal: string; question: string; choices: string[]; evidence: CampaignEvidence[] }
export const ideaKey = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const text = (s: unknown, max: number): s is string => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
/** Ground every suggestion in known evidence; thin behavioral signals are not goals. */
export function validateCampaignIdeas(value: unknown, evidence: CampaignEvidence[], existing: string[], excluded: string[]): CampaignIdea[] {
 const raw = value as {ideas?: unknown[]};
 if (!raw || !Array.isArray(raw.ideas) || raw.ideas.length > 3) throw Error('Invalid campaign ideas');
 const seen = new Set<string>();
 return raw.ideas.flatMap(item => {
  const v = item as Record<string, unknown>;
  if (!v || !text(v.title,100) || !text(v.goal,400) || !text(v.question,220) || !Array.isArray(v.choices) || v.choices.length < 2 || new Set(v.choices).size < 2 || v.choices.length > 3 || !v.choices.every(c=>text(c,100)) || !Array.isArray(v.evidence_ids) || v.evidence_ids.length < 1 || v.evidence_ids.length > 5) return [];
  const sources = evidence.filter(e=>(v.evidence_ids as unknown[]).includes(e.id));
  if (sources.length !== new Set(v.evidence_ids).size) return [];
  if (!sources.some(e=>e.kind==='interest'||e.kind==='aspiration') && new Set(sources.flatMap(e=>e.dates ?? (e.date ? [e.date] : []))).size < 2) return [];
  const key=ideaKey(v.goal), combined=ideaKey(v.title+' '+v.goal);
  const overlaps=(s:string)=>{const k=ideaKey(s);return !!k && (combined.includes(k)||k.includes(ideaKey(v.title as string)));};
  if (seen.has(key) || existing.some(overlaps) || excluded.some(s=>!!ideaKey(s)&&combined.includes(ideaKey(s)))) return [];
  seen.add(key);
  return [{key,title:v.title.trim(),goal:v.goal.trim(),question:v.question.trim(),choices:[...new Set(v.choices as string[])],evidence:sources}];
 });
}
