import {it,expect} from 'vitest';
import {summarizeGrowth,growthWindow,growthEventLabel} from './growthEvidence';
const event={id:'award',attribute:'creativity',amount_awarded:3,source_event:'creative_block_complete',source_key:'creative_block_complete:quest',created_at:'2026-10-27T20:00:00Z'};
const quest={id:'quest',task_text:'Paint a landscape',completed_at:event.created_at,parent_template_id:'template'};
it('uses actual capped award amounts and does not double-count duplicated records',()=>{
 const data=summarizeGrowth([event,event,{...event,id:'capped',amount_awarded:0}],[quest,quest]);expect(data.totals.creativity).toBe(3);expect(data.totals.wisdom).toBe(0);expect(data.recurring).toBe(1);expect(data.quests).toHaveLength(1);
});
it('labels recorded awards with the real quest when available and a plain source otherwise',()=>{expect(growthEventLabel(event,[quest])).toBe('Paint a landscape');expect(growthEventLabel(event,[])).toBe('Creative practice');});
it('spans seven local calendar days across a month boundary',()=>{const now=new Date(2026,10,2,12);const window=growthWindow(now);expect(new Date(window.start).getDate()).toBe(27);expect(new Date(window.start).getHours()).toBe(0);expect(window.end).toBe(now.toISOString());});
