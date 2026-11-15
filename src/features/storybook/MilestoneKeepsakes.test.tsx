import {describe,it,expect,vi} from 'vitest';
vi.mock('./useStorybook',()=>({useStoryImage:()=>({})}));
import {milestoneKeepsakes} from './MilestoneKeepsakes';
const book:any={id:'book',status:'ready',facts:[{id:'milestone:1',kind:'milestone',title:'First steps'},{id:'quest:1',kind:'quest',title:'Walk'}],pages:[{image_path:'verified.png',identity_verified:true,evidence_ids:['milestone:1']}]};
describe('milestone keepsakes',()=>{
 it('reuses the verified chapter page without generating more images',()=>{const result=milestoneKeepsakes([book]);expect(result).toHaveLength(1);expect(result[0].page.image_path).toBe('verified.png');expect(result[0].title).toBe('First steps');});
 it('ignores unfinished, unverified and superseded versions and deduplicates evidence',()=>{expect(milestoneKeepsakes([{...book,status:'illustrating'},{...book,superseded_by:'new'},{...book,pages:[{...book.pages[0],identity_verified:false}]}])).toEqual([]);expect(milestoneKeepsakes([book,{...book,id:'other'}])).toHaveLength(1);});
});
