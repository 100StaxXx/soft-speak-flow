import {fireEvent,render,screen,within} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import {AICompanionCreator} from './AICompanionCreator';
import {COMPANION_PRESETS} from '@/config/companionCatalog';
describe('Cinematic companion selection',()=>{
 it('browses species and preserves color, element, and the previously chosen story tone',()=>{
  const done=vi.fn();render(<AICompanionCreator onComplete={done} storyTone="epic_adventure"/>);
  expect(screen.queryByText(/Shape Your/)).not.toBeInTheDocument();expect(screen.queryByLabelText('Companion Name')).not.toBeInTheDocument();
  expect(screen.getByRole('heading',{name:'Dragon'})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Next species'}));expect(screen.getByRole('heading',{name:'Wolf'})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Amethyst Mist'}));fireEvent.click(screen.getByRole('button',{name:'Select Ice Egg'}));fireEvent.click(screen.getByRole('button',{name:'Create Egg'}));
  expect(done).toHaveBeenCalledWith({favoriteColor:'#9b6bff',spiritAnimal:'Wolf',coreElement:'ice',storyTone:'epic_adventure',companionName:null});
 });
 it('wraps both directions and supports keyboard navigation',()=>{
  render(<AICompanionCreator onComplete={vi.fn()} storyTone="epic_adventure"/>);fireEvent.click(screen.getByRole('button',{name:'Previous species'}));expect(screen.getByRole('heading',{name:COMPANION_PRESETS.at(-1)!.displayName})).toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole('region',{name:'Choose your companion species'}),{key:'ArrowRight'});expect(screen.getByRole('heading',{name:'Dragon'})).toBeInTheDocument();
  expect(within(screen.getByRole('group',{name:'Favorite Color'})).getAllByRole('button')).toHaveLength(8);
 });
 it('locks choices during creation and keeps restored settings',()=>{
  render(<AICompanionCreator onComplete={vi.fn()} storyTone="epic_adventure" initialSpiritAnimal="phoenix" initialElement="ice" isLoading/>);
  expect(screen.getByRole('heading',{name:'Phoenix'})).toBeInTheDocument();expect(screen.getByRole('button',{name:'Select Ice Egg'})).toHaveAttribute('aria-pressed','true');expect(screen.getByRole('button',{name:'Next species'})).toBeDisabled();
 });
});
