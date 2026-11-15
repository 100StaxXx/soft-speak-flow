import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { VoiceInputFeedback } from './VoiceInputFeedback';
afterEach(() => vi.useRealTimers());
it('shows real changing audio levels and draft text with accessible Stop and Cancel controls', () => {
  vi.useFakeTimers(); const stop = vi.fn(), cancel = vi.fn();
  const { container, rerender } = render(<VoiceInputFeedback state="listening" audioLevel={.6} elapsedSeconds={12} transcript="Read at seven" onStop={stop} onCancel={cancel}/>);
  const center = container.querySelector('.voice-input-wave span:nth-child(11)');
  expect(center).toHaveStyle({height:'20.4px'});
  rerender(<VoiceInputFeedback state="listening" audioLevel={1} elapsedSeconds={12} transcript="Read at seven" onStop={stop} onCancel={cancel}/>);
  expect(center).toHaveStyle({height:'32px'});
  act(() => vi.advanceTimersByTime(75));
  expect(container.querySelector('.voice-input-wave span:nth-child(10)')).toHaveStyle({height:'32px'});
  expect(screen.getByText('Read at seven')).toBeVisible(); expect(screen.getByText('0:12 / 1:00')).toBeVisible();
  fireEvent.click(screen.getByRole('button',{name:'Stop recording'})); expect(stop).toHaveBeenCalledOnce();
  rerender(<VoiceInputFeedback state="stopping" onStop={stop} onCancel={cancel}/>);
  expect(screen.getByRole('button',{name:'Stop recording'})).toBeDisabled(); expect(screen.getByRole('status')).toHaveTextContent('Finishing');
  fireEvent.click(screen.getByRole('button',{name:'Cancel'})); expect(cancel).toHaveBeenCalledOnce();
});
it('stays hidden until recording starts and allows cancelling permission setup', () => {
  const stop = vi.fn(), cancel = vi.fn(); const { rerender } = render(<VoiceInputFeedback onStop={stop} onCancel={cancel}/>);
  expect(screen.queryByLabelText('Voice input')).not.toBeInTheDocument();
  rerender(<VoiceInputFeedback state="starting" onStop={stop} onCancel={cancel}/>);
  expect(screen.getByRole('status')).toHaveTextContent('Connecting microphone'); expect(screen.getByRole('button',{name:'Stop recording'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Cancel'})); expect(cancel).toHaveBeenCalled();
});

it('shows one send action and disables it until speech is available and while finalizing', () => {
 const send=vi.fn(), stop=vi.fn(), cancel=vi.fn();
 const {rerender}=render(<VoiceInputFeedback state="listening" onStop={stop} onCancel={cancel} onSend={send}/>);
 expect(screen.getByRole('button',{name:'Send answer'})).toBeDisabled();
 rerender(<VoiceInputFeedback state="listening" transcript="Go for a walk" onStop={stop} onCancel={cancel} onSend={send}/>);
 fireEvent.click(screen.getByRole('button',{name:'Send answer'})); expect(send).toHaveBeenCalledOnce();
 expect(screen.queryByRole('button',{name:'Done'})).not.toBeInTheDocument();
 rerender(<VoiceInputFeedback state="stopping" transcript="Go for a walk" onStop={stop} onCancel={cancel} onSend={send}/>);
 expect(screen.getByRole('button',{name:'Send answer'})).toBeDisabled();
});
