import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {ScheduledQuestCard} from './ScheduledQuestCard';
import {resolveDragStartIntent} from '@/hooks/dragStartIntent';

describe('ScheduledQuestCard', () => {
  it('groups all controls in a compact header for a full-day quest', () => {
    const onComplete=vi.fn(), onOpen=vi.fn();
    const {container}=render(<div style={{height:800}}><ScheduledQuestCard id="work" title="Work" timeLabel="8:00 AM" completed={false} ritual xp={10} overlaps={0} narrow={false} active={false} onOpen={onOpen} onComplete={onComplete} actions={<button>Quest actions</button>}/></div>);
    const header=container.querySelector('.scheduled-quest-header');
    expect(header).toContainElement(screen.getByRole('checkbox'));
    expect(header).toContainElement(screen.getByText('Work'));
    expect(header).toContainElement(screen.getByText('~10'));
    expect(header).toContainElement(screen.getByRole('button',{name:'Quest actions'}));
    fireEvent.click(screen.getByRole('checkbox'));
    expect(onComplete).toHaveBeenCalledOnce();
    expect(onOpen).not.toHaveBeenCalled();
  });
  it('keeps a narrow card tappable and draggable without turning the checkbox into a drag handle', () => {
    const onOpen=vi.fn(), onComplete=vi.fn();
    render(<ScheduledQuestCard id="run" title="Weekly Long Runs" timeLabel="7:45 AM" completed={false} ritual xp={20} overlaps={0} narrow active={false} onOpen={onOpen} onComplete={onComplete} actions={<button>Quest actions</button>}/>);
    const title=screen.getByRole('button',{name:'Show quest details for Weekly Long Runs'});
    const checkbox=screen.getByRole('checkbox');
    expect(resolveDragStartIntent(title,'reschedule')).toBe('allow');
    expect(resolveDragStartIntent(checkbox,'reschedule')).toBe('ignore');
    fireEvent.click(title); expect(onOpen).toHaveBeenCalledOnce(); expect(onComplete).not.toHaveBeenCalled();
    fireEvent.click(checkbox); expect(onComplete).toHaveBeenCalledOnce(); expect(onOpen).toHaveBeenCalledOnce();
    expect(screen.queryByText('Quest actions')).not.toBeInTheDocument();
  });
});

it('keeps short full-width appointments readable and separately actionable',()=>{
 const onComplete=vi.fn(),onOpen=vi.fn();
 const {container}=render(<ScheduledQuestCard id="language" title="Language Practice" timeLabel="7:00 PM" completed={false} ritual={false} xp={10} overlaps={0} narrow={false} compact active={false} onOpen={onOpen} onComplete={onComplete}/>);
 expect(container.querySelector('[data-compact="true"]')).toBeInTheDocument();
 expect(screen.getByText('7:00 PM')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('checkbox'));expect(onComplete).toHaveBeenCalledOnce();expect(onOpen).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Show quest details for Language Practice'}));expect(onOpen).toHaveBeenCalledOnce();
 expect(screen.queryByText('~10')).not.toBeInTheDocument();
});
