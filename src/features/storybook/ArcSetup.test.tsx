import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, vi, beforeEach } from 'vitest';
import { ArcSetup } from './ArcSetup';
import { seasonalArcTitle, type SeasonalArc } from '@/shared/seasonalEpisodes';
const mocks=vi.hoisted(()=>({save:vi.fn(),generate:vi.fn(),consent:true}));
vi.mock('./useStorybook',()=>({useStorybook:()=>({act:mocks.save,isSaving:false,data:{preferences:{ai_consent:mocks.consent}}})}));
vi.mock('./useArcName',()=>({generateArcName:mocks.generate}));
const arc={id:'arc1',season:'fall',title:'Fall Arc'} as SeasonalArc;
beforeEach(()=>{vi.clearAllMocks();mocks.save.mockResolvedValue({});mocks.consent=true;mocks.generate.mockResolvedValue({status:'preview',title:'The Skyward Canvas'});});
describe('Seasonal arc setup',()=>{
 it('offers an editable seasonal name and optional intention', async()=>{
  const done=vi.fn();render(<ArcSetup arc={arc} onDone={done}/>);
  expect(screen.getByLabelText('Your arc’s name')).toHaveValue('');
  fireEvent.click(screen.getByRole('radio',{name:/Floating islands/}));
  fireEvent.change(screen.getByLabelText('What would you like this season to mean?'),{target:{value:'Make time for creativity'}});
  fireEvent.click(screen.getByRole('button',{name:'Save my arc'}));
  await waitFor(()=>expect(done).toHaveBeenCalled());
  expect(mocks.save).toHaveBeenCalledWith({action:'arc_setup',payload:{arc_id:'arc1',title:'The Skyward Canvas',title_origin:'generated',setting:'floating_isles',intention:'Make time for creativity'}});
 });
 it('does not persist anything when skipped',()=>{
  const done=vi.fn();render(<ArcSetup arc={arc} onDone={done}/>);fireEvent.click(screen.getByRole('button',{name:'Not now'}));
  expect(done).toHaveBeenCalled();expect(mocks.save).not.toHaveBeenCalled();
 });
 it('preserves input when save fails',async()=>{
  mocks.save.mockRejectedValue(new Error('network'));const done=vi.fn();render(<ArcSetup arc={arc} onDone={done}/>);
  fireEvent.change(screen.getByLabelText('Your arc’s name'),{target:{value:'My adventure'}});fireEvent.click(screen.getByRole('button',{name:'Save my arc'}));
  await screen.findByRole('alert');expect(done).not.toHaveBeenCalled();expect(screen.getByLabelText('Your arc’s name')).toHaveValue('My adventure');
 });
 it('preserves existing original names and pins a selected name over later generated titles',()=>{
  expect(seasonalArcTitle({...arc,title:'The Copper Gate'})).toBe('The Copper Gate');
  expect(seasonalArcTitle({...arc,title:'Another generated title',journey_title:'My chosen arc'})).toBe('My chosen arc');
 });
});

it('previews a name from unsaved choices without writing until Save',async()=>{
 render(<ArcSetup arc={arc} onDone={vi.fn()}/>);
 fireEvent.click(screen.getByRole('radio',{name:/Lantern harbor/}));
 fireEvent.change(screen.getByLabelText('What would you like this season to mean?'),{target:{value:'Find balance'}});
 fireEvent.click(screen.getByRole('button',{name:'Generate a name'}));
 await waitFor(()=>expect(screen.getByLabelText('Your arc’s name')).toHaveValue('The Skyward Canvas'));
 expect(mocks.generate).toHaveBeenCalledWith('arc1',{setting:'lantern_harbor',intention:'Find balance'});
 expect(mocks.save).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('radio',{name:/Floating islands/}));
 expect(screen.getByLabelText('Your arc’s name')).toHaveValue('');
});
it('keeps a user chosen name when the context changes',async()=>{
 const done=vi.fn();render(<ArcSetup arc={{...arc,journey_title:'My Copper Gate',title_origin:'custom'}} onDone={done}/>);
 fireEvent.click(screen.getByRole('radio',{name:/Floating islands/}));
 fireEvent.click(screen.getByRole('button',{name:'Save my arc'}));
 await waitFor(()=>expect(done).toHaveBeenCalled());
 expect(mocks.generate).not.toHaveBeenCalled();
 expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({payload:expect.objectContaining({title:'My Copper Gate',title_origin:'custom'})}));
});
it('does not save or close when generation fails',async()=>{
 mocks.generate.mockRejectedValue(new Error('offline'));const done=vi.fn();render(<ArcSetup arc={arc} onDone={done}/>);
 fireEvent.click(screen.getByRole('button',{name:'Save my arc'}));
 await screen.findByRole('alert');expect(mocks.save).not.toHaveBeenCalled();expect(done).not.toHaveBeenCalled();
});
it('allows manual naming without AI consent',async()=>{
 mocks.consent=false;render(<ArcSetup arc={arc} onDone={vi.fn()}/>);
 expect(screen.queryByRole('button',{name:'Generate a name'})).not.toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Your arc’s name'),{target:{value:'My own trail'}});
 fireEvent.click(screen.getByRole('button',{name:'Save my arc'}));
 await waitFor(()=>expect(mocks.save).toHaveBeenCalled());expect(mocks.generate).not.toHaveBeenCalled();
});
