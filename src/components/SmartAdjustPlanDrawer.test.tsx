import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ drawerRootProps: [] as Array<Record<string, unknown>>, reset: vi.fn(), generate: vi.fn(), apply: vi.fn(), toggle: vi.fn(), selected: false, error: null as string|null }));
vi.mock('framer-motion', () => ({ AnimatePresence: ({children}:{children:ReactNode}) => <>{children}</>, motion: { div: ({children}:{children:ReactNode}) => <div>{children}</div> } }));
vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({open,children,...props}:{open?:boolean;children?:ReactNode}&Record<string,unknown>) => { mocks.drawerRootProps.push({open,...props}); return open ? <div>{children}</div> : null; },
  DrawerContent: ({children}:{children:ReactNode}) => <div>{children}</div>, DrawerHeader: ({children}:{children:ReactNode}) => <div>{children}</div>,
  DrawerTitle: ({children}:{children:ReactNode}) => <h2>{children}</h2>, DrawerFooter: ({children}:{children:ReactNode}) => <div>{children}</div>,
}));
vi.mock('@/hooks/useAdjustEpicPlan', () => ({ useAdjustEpicPlan: () => ({
  suggestions: [{ id:'one', type:'habit_change', action:'modify', title:'A shorter session', description:'Practice for ten minutes.', selected:mocks.selected }],
  analysis:'Make room to begin.', encouragement:'A little is enough.', epicStatus:null, isLoading:false, error:mocks.error,
  generateAdjustments:mocks.generate, toggleSuggestion:mocks.toggle, getSelectedSuggestions:() => mocks.selected?[{id:'one'}]:[], applyAdjustments:mocks.apply, reset:mocks.reset,
}) }));
vi.mock('@/hooks/useCompanion', () => ({useCompanion:() => ({companion:null})}));
vi.mock('@/components/journey/SmartRitualAdvisor', () => ({ SmartRitualAdvisor: ({onSelectAdjustment}:{onSelectAdjustment:(v:string)=>void}) => <button onClick={() => onSelectAdjustment('Make my rituals easier')}>Simplify Routine</button> }));
import { SmartAdjustPlanDrawer } from './SmartAdjustPlanDrawer';
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); mocks.drawerRootProps.length=0; mocks.selected=false; mocks.error=null; mocks.generate.mockResolvedValue(true); mocks.apply.mockResolvedValue(true); });
const props = {open:true,onOpenChange:vi.fn(),epicId:'epic-1',epicTitle:'Cook more'};
async function preview() { fireEvent.change(screen.getByLabelText('Describe your changes'),{target:{value:'Shorter rituals'}}); fireEvent.click(screen.getByRole('button',{name:'Get Suggestions'})); await screen.findByText('Suggested changes (1)'); }
describe('Smart Adjust Plan flow', () => {
 it('disables input repositioning and prevents an empty request', () => { render(<SmartAdjustPlanDrawer {...props}/>); expect(mocks.drawerRootProps[0]).toMatchObject({repositionInputs:false}); expect(screen.getByRole('button',{name:'Get Suggestions'})).toBeDisabled(); });
 it('keeps the request on input when generation fails', async () => { mocks.generate.mockResolvedValue(false); render(<SmartAdjustPlanDrawer {...props}/>); fireEvent.change(screen.getByLabelText('Describe your changes'),{target:{value:'Help me simplify'}}); fireEvent.click(screen.getByRole('button',{name:'Get Suggestions'})); await waitFor(() => expect(mocks.generate).toHaveBeenCalled()); expect(screen.getByLabelText('Describe your changes')).toHaveValue('Help me simplify'); expect(screen.queryByText('Suggested changes (1)')).toBeNull(); });
 it('allows suggestion selection using a keyboard and Back retains the request', async () => { render(<SmartAdjustPlanDrawer {...props}/>); await preview(); expect(screen.getByRole('button',{name:'Apply 0 Changes'})).toBeDisabled(); fireEvent.keyDown(screen.getByRole('checkbox'),{key:' '}); expect(mocks.toggle).toHaveBeenCalledWith('one'); fireEvent.click(screen.getByRole('button',{name:'Back'})); expect(screen.getByLabelText('Describe your changes')).toHaveValue('Shorter rituals'); });
 it('keeps review available after save failure and closes only after success', async () => { mocks.selected=true; mocks.apply.mockResolvedValueOnce(false).mockResolvedValueOnce(true); render(<SmartAdjustPlanDrawer {...props}/>); await preview(); fireEvent.click(screen.getByRole('button',{name:'Apply 1 Change'})); await screen.findByRole('button',{name:'Apply 1 Change'}); expect(props.onOpenChange).not.toHaveBeenCalled(); fireEvent.click(screen.getByRole('button',{name:'Apply 1 Change'})); await waitFor(() => expect(props.onOpenChange).toHaveBeenCalledWith(false)); });
 it('blocks dismissal while saving', async () => { mocks.selected=true; mocks.apply.mockReturnValue(new Promise(() => {})); render(<SmartAdjustPlanDrawer {...props}/>); await preview(); fireEvent.click(screen.getByRole('button',{name:'Apply 1 Change'})); await screen.findByText('Updating your rituals...'); expect(mocks.drawerRootProps.at(-1)?.dismissible).toBe(false); });
 it('shows errors inline and clears the form when switching campaigns', () => { mocks.error='Please try again.'; const view=render(<SmartAdjustPlanDrawer {...props}/>); expect(screen.getByRole('alert')).toHaveTextContent('Please try again.'); fireEvent.change(screen.getByLabelText('Describe your changes'),{target:{value:'My request'}}); view.rerender(<SmartAdjustPlanDrawer {...props} epicId="epic-2"/>); expect(screen.getByLabelText('Describe your changes')).toHaveValue(''); });
});
