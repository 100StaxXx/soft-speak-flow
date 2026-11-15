import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFocusedFieldVisibility, revealFocusedTextField } from './focusedFieldVisibility';

const rect = (top: number, height: number) => ({ top, bottom: top + height, left: 0, right: 320, width: 320, height, x: 0, y: top, toJSON() {} } as DOMRect);
let cleanup: (() => void) | undefined;
let viewport: EventTarget & { height: number; offsetTop: number; scale: number };
let touch: boolean;
const originalViewport = Object.getOwnPropertyDescriptor(window, 'visualViewport');

function paneField(options: { top?: number; height?: number; paneTop?: number; paneHeight?: number; modal?: boolean } = {}) {
  const modal = document.createElement('div');
  if (options.modal !== false) modal.setAttribute('role', 'dialog');
  const pane = document.createElement('div');
  pane.style.overflowY = 'auto';
  const field = document.createElement('textarea');
  pane.append(field); modal.append(pane); document.body.append(modal);
  Object.defineProperties(pane, { clientHeight: { value: options.paneHeight ?? 400, configurable: true }, scrollHeight: { value: 1400 } });
  pane.getBoundingClientRect = () => rect(options.paneTop ?? 100, pane.clientHeight);
  field.getBoundingClientRect = () => rect((options.top ?? 650) - pane.scrollTop, options.height ?? 100);
  field.getClientRects = () => [field.getBoundingClientRect()] as unknown as DOMRectList;
  field.focus();
  return { pane, field, modal };
}

beforeEach(() => {
  vi.useFakeTimers(); touch = true;
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: touch })));
  vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
  viewport = Object.assign(new EventTarget(), { height: 800, offsetTop: 0, scale: 1 });
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
});
afterEach(() => {
  cleanup?.(); cleanup = undefined; document.body.replaceChildren();
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers();
  if (originalViewport) Object.defineProperty(window, 'visualViewport', originalViewport);
  else delete (window as unknown as { visualViewport?: VisualViewport }).visualViewport;
});

describe('focused mobile text fields', () => {
  it('centers in the modal scroll area between its header and footer, without moving the page', () => {
    const { pane, field } = paneField();
    revealFocusedTextField();
    expect(pane.scrollTop).toBe(400);
    expect(field.getBoundingClientRect().top).toBe(250);
    expect(window.scrollBy).not.toHaveBeenCalled();
  });

  it('waits for keyboard resizing and uses its final viewport offset', () => {
    cleanup = installFocusedFieldVisibility();
    const { pane, field } = paneField({ paneTop: 100, paneHeight: 600 });
    vi.advanceTimersByTime(100);
    viewport.height = 400; viewport.offsetTop = 50;
    viewport.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(159); expect(pane.scrollTop).toBe(0);
    vi.advanceTimersByTime(1);
    expect(field.getBoundingClientRect().top).toBe(225);
    expect(field.getBoundingClientRect().bottom).toBeLessThan(450);
  });

  it('follows the newly focused field rather than a stale focus callback', () => {
    cleanup = installFocusedFieldVisibility();
    const first = paneField();
    vi.advanceTimersByTime(100);
    const second = paneField({ top: 800 });
    vi.advanceTimersByTime(320);
    expect(first.pane.scrollTop).toBe(0);
    expect(second.pane.scrollTop).toBe(550);
  });

  it('does not recenter a visible field on every keystroke', () => {
    const { pane, field } = paneField({ top: 150 });
    cleanup = installFocusedFieldVisibility();
    field.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(100);
    expect(pane.scrollTop).toBe(0);
  });

  it('reveals an editor moved out of view when its form grows', () => {
    const { pane, field } = paneField();
    cleanup = installFocusedFieldVisibility();
    field.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(100);
    expect(pane.scrollTop).toBe(270);
  });

  it('clamps at the start of a pane and keeps oversized editors stable while typing', () => {
    const { pane, field } = paneField({ top: 100, height: 600 });
    revealFocusedTextField(); expect(pane.scrollTop).toBe(0);
    pane.scrollTop = 100;
    cleanup = installFocusedFieldVisibility();
    field.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(100); expect(pane.scrollTop).toBe(100);
  });

  it('scrolls an ordinary page field without a dialog', () => {
    const field = document.createElement('input'); document.body.append(field);
    field.getBoundingClientRect = () => rect(1000, 50);
    field.getClientRects = () => [field.getBoundingClientRect()] as unknown as DOMRectList;
    field.focus(); revealFocusedTextField();
    expect(window.scrollBy).toHaveBeenCalledWith({ top: 270, behavior: 'instant' });
  });

  it('leaves desktop layouts, read-only fields, and zoomed viewports alone', () => {
    const { pane, field } = paneField();
    touch = false; revealFocusedTextField(); expect(pane.scrollTop).toBe(0);
    touch = true; field.readOnly = true; revealFocusedTextField(); expect(pane.scrollTop).toBe(0);
    field.readOnly = false; viewport.scale = 2; revealFocusedTextField(); expect(pane.scrollTop).toBe(0);
  });

  it('does not move the underlying page for fixed surfaces without a dialog role', () => {
    const { pane, modal } = paneField({ modal: false }); modal.style.position = 'fixed';
    revealFocusedTextField(); expect(pane.scrollTop).toBe(400); expect(window.scrollBy).not.toHaveBeenCalled();
  });

  it('does not chase native viewport panning or manual scrolling while editing', () => {
    const { pane } = paneField();
    cleanup = installFocusedFieldVisibility();
    for (const offset of [40, 0, 80, 0]) {
      viewport.offsetTop = offset;
      viewport.dispatchEvent(new Event('scroll'));
      vi.advanceTimersByTime(200);
    }
    expect(pane.scrollTop).toBe(0);
    expect(window.scrollBy).not.toHaveBeenCalled();
  });

  it('ignores resize notifications whose viewport size did not change', () => {
    const { pane } = paneField();
    cleanup = installFocusedFieldVisibility();
    viewport.offsetTop = 40;
    viewport.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(200);
    expect(pane.scrollTop).toBe(0);
  });

  it('keeps an already visible field still when the keyboard viewport changes', () => {
    const { pane } = paneField({ top: 350 });
    pane.scrollTop = 100;
    cleanup = installFocusedFieldVisibility();
    viewport.height = 400;
    viewport.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(200);
    expect(pane.scrollTop).toBe(100);
  });

  it('moves a clipped page textarea only to the keyboard edge and does not schedule a feedback correction', () => {
    const field = document.createElement('textarea'); document.body.append(field);
    let top = 650;
    viewport.height = 500;
    field.getBoundingClientRect = () => rect(top, 100);
    field.getClientRects = () => [field.getBoundingClientRect()] as unknown as DOMRectList;
    vi.mocked(window.scrollBy).mockImplementation(options => {
      top -= (options as ScrollToOptions).top ?? 0;
      viewport.dispatchEvent(new Event('scroll'));
      viewport.dispatchEvent(new Event('resize'));
    });
    cleanup = installFocusedFieldVisibility();
    field.focus();
    vi.advanceTimersByTime(1000);
    expect(window.scrollBy).toHaveBeenCalledExactlyOnceWith({ top: 270, behavior: 'instant' });
    expect(field.getBoundingClientRect().bottom).toBe(480);
  });

  it('cancels deferred scrolling on blur and removes listeners on unmount', () => {
    cleanup = installFocusedFieldVisibility();
    const { pane, field } = paneField(); field.blur();
    vi.advanceTimersByTime(500); expect(pane.scrollTop).toBe(0);
    field.focus(); cleanup(); cleanup = undefined;
    viewport.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(500); expect(pane.scrollTop).toBe(0);
  });
});
