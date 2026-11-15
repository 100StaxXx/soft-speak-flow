import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import {DeleteQuestConfirmation} from './DeleteQuestConfirmation';
describe('recurring quest deletion scope',()=>{
 it('lets a materialized Work occurrence delete only itself or the linked series',async()=>{
  const remove=vi.fn().mockResolvedValue(undefined),close=vi.fn();
  render(<DeleteQuestConfirmation task={{task_text:'Work',parent_template_id:'template'}} open onOpenChange={close} onDelete={remove}/>);
  expect(screen.getByRole('button',{name:'Only this occurrence'})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Entire recurring series'}));
  await waitFor(()=>expect(remove).toHaveBeenCalledWith('series'));
  expect(screen.getByText(/Other quests with the same name/)).toBeInTheDocument();
 });
 it('does not falsely offer single deletion on the original template',()=>{
  render(<DeleteQuestConfirmation task={{task_text:'Work',is_recurring:true}} open onOpenChange={vi.fn()} onDelete={vi.fn()}/>);
  expect(screen.queryByRole('button',{name:'Only this occurrence'})).not.toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Entire recurring series'})).toBeInTheDocument();
 });
 it('keeps the menu open and reports failure instead of claiming deletion',async()=>{
  const close=vi.fn();render(<DeleteQuestConfirmation task={{task_text:'Work',parent_template_id:'template'}} open onOpenChange={close} onDelete={vi.fn().mockRejectedValue(new Error('Connect before deleting a series.'))}/>);
  fireEvent.click(screen.getByRole('button',{name:'Entire recurring series'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Connect');expect(close).not.toHaveBeenCalled();
 });
 it('keeps ordinary quest deletion scoped to one record',async()=>{
  const remove=vi.fn().mockResolvedValue(undefined);render(<DeleteQuestConfirmation task={{task_text:'Work'}} open onOpenChange={vi.fn()} onDelete={remove}/>);
  expect(screen.queryByText('Entire recurring series')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Delete'}));await waitFor(()=>expect(remove).toHaveBeenCalledWith('occurrence'));
 });
});
