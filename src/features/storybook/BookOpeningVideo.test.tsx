import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const check = vi.hoisted(() => vi.fn());
vi.mock('@/shared/companionForegroundVideo', () => ({ videoFrameHasAlpha: check }));
import { BookOpeningVideo } from './BookOpeningVideo';
beforeEach(() => {
  check.mockReturnValue(true);
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
describe('transparent book playback', () => {
  it('keeps the matching poster until a decoded transparent frame is presented', () => {
    const {container} = render(<BookOpeningVideo onFinish={vi.fn()} />);
    const video = screen.getByLabelText('A magical hardcover book opening');
    const poster = container.querySelector('img');
    expect(video).toHaveStyle({opacity: '0'});
    expect(poster).toHaveStyle({opacity: '1'});
    fireEvent.playing(video);
    expect(video).toHaveStyle({opacity: '1'});
    expect(poster).toHaveStyle({opacity: '0'});
  });
  it('never exposes an opaque decoder result and retries WebM before opening the story', () => {
    check.mockReturnValue(false);
    const finish = vi.fn();
    render(<BookOpeningVideo onFinish={finish} />);
    fireEvent.playing(screen.getByLabelText('A magical hardcover book opening'));
    const fallback = screen.getByLabelText('A magical hardcover book opening');
    expect(fallback).toHaveAttribute('src', '/storybook-motion/book-opening-alpha-v3.webm');
    expect(fallback).toHaveStyle({opacity: '0'});
    expect(finish).not.toHaveBeenCalled();
    fireEvent.playing(fallback);
    expect(finish).toHaveBeenCalledTimes(1);
  });
  it('does not trap readers when playback is blocked', async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValue(new DOMException('Blocked', 'NotAllowedError'));
    const finish = vi.fn();
    await act(async () => { render(<BookOpeningVideo onFinish={finish} />); });
    await waitFor(() => expect(finish).toHaveBeenCalledTimes(1));
  });
});
