import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AddBadHabitDialog } from './AddBadHabitDialog';
describe('bad habit saving',()=>{
 it('keeps custom input and shows a failed save, then closes after a successful retry',async()=>{
  const save=vi.fn().mockRejectedValueOnce(new Error('Connection unavailable')).mockResolvedValueOnce({});
  render(<AddBadHabitDialog onAdd={save}/>);
  fireEvent.click(screen.getByRole('button',{name:'Add Bad Habit'}));
  fireEvent.click(screen.getByRole('button',{name:'Custom'}));
  expect(screen.queryByText('Category')).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Habit Name'),{target:{value:'Late scrolling'}});
  fireEvent.click(screen.getByRole('button',{name:'Add Habit'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Connection unavailable');
  expect(screen.getByLabelText('Habit Name')).toHaveValue('Late scrolling');
  fireEvent.click(screen.getByRole('button',{name:'Add Habit'}));
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(save).toHaveBeenCalledTimes(2);
  expect(save).toHaveBeenLastCalledWith({name:'Late scrolling',icon:'🚫'});
 });
 it('accepts only one preset save while the request is pending',async()=>{
  let resolve!:()=>void;const save=vi.fn(()=>new Promise<void>(r=>{resolve=r;}));
  render(<AddBadHabitDialog onAdd={save}/>);
  fireEvent.click(screen.getByRole('button',{name:'Add Bad Habit'}));
  const preset=screen.getByRole('dialog').querySelector('button.text-left,button[class*="text-left"]')!;
  fireEvent.click(preset);fireEvent.click(preset);
  expect(save).toHaveBeenCalledTimes(1);expect(preset).toBeDisabled();
  await act(async()=>resolve());
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
 });
});
