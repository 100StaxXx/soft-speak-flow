import {describe,it,expect} from 'vitest';
import {validateCampaignIdeas,type CampaignEvidence} from './campaignIdeas';
const evidence:CampaignEvidence[]=[{id:'a',kind:'check-in',text:'Work on Cosmiq',date:'2026-10-27'},{id:'b',kind:'quest',text:'Test Cosmiq',date:'2026-10-28'},{id:'c',kind:'interest',text:'Reading'}];
const idea={title:'Shape Cosmiq',goal:'Improve Cosmiq one meaningful step at a time',question:'Which direction matters most?',choices:['Polish the app','Plan the next feature'],evidence_ids:['a','b']};
describe('campaign evidence',()=>{
 it('supports repeated custom projects and preserves citations',()=>expect(validateCampaignIdeas({ideas:[idea]},evidence,[],[])[0].evidence).toHaveLength(2));
 it('does not turn a single check-in into an assumed goal',()=>expect(validateCampaignIdeas({ideas:[{...idea,evidence_ids:['a']}]},evidence,[],[])).toEqual([]));
 it('counts distinct days rather than edits',()=>expect(validateCampaignIdeas({ideas:[idea]},evidence.map(e=>({...e,date:'2026-10-27'})),[],[])).toEqual([]));
 it('allows an explicit interest invitation',()=>expect(validateCampaignIdeas({ideas:[{...idea,title:'A reading rhythm',goal:'Make space for reading',evidence_ids:['c']}]},evidence,[],[])).toHaveLength(1));
 it('rejects invented evidence',()=>expect(validateCampaignIdeas({ideas:[{...idea,evidence_ids:['a','made-up']}]},evidence,[],[])).toEqual([]));
 it('suppresses duplicates and excluded goals',()=>{expect(validateCampaignIdeas({ideas:[idea]},evidence,['Shape Cosmiq'],[])).toEqual([]);expect(validateCampaignIdeas({ideas:[idea]},evidence,[],['Cosmiq'])).toEqual([]);expect(validateCampaignIdeas({ideas:[idea,idea]},evidence,[],[])).toHaveLength(1);});
 it('rejects malformed questions and oversized output',()=>{expect(validateCampaignIdeas({ideas:[{...idea,choices:[]}]},evidence,[],[])).toEqual([]);expect(()=>validateCampaignIdeas({ideas:[idea,idea,idea,idea]},evidence,[],[])).toThrow();});
});
