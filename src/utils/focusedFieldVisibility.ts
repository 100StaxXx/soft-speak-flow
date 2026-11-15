const TEXT_INPUT_TYPES = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number']);
const EDGE_SPACE = 20;

function isTextField(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement) || element.closest('[inert], [aria-hidden="true"]')) return false;
  if (element instanceof HTMLTextAreaElement) return !element.disabled && !element.readOnly;
  if (element instanceof HTMLInputElement) return TEXT_INPUT_TYPES.has(element.type) && !element.disabled && !element.readOnly;
  return element.isContentEditable;
}

function isTouchLayout() {
  return document.body.classList.contains('platform-native-ios')
    || document.body.classList.contains('platform-native-android')
    || window.matchMedia('(any-pointer: coarse)').matches;
}

function visibleBounds(container: HTMLElement | null) {
  const viewport = window.visualViewport;
  let top = viewport?.offsetTop ?? 0;
  let bottom = top + (viewport?.height ?? window.innerHeight);
  for (let ancestor = container; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
    if (ancestor === container || /auto|scroll|hidden|clip/.test(getComputedStyle(ancestor).overflowY)) {
      const rect = ancestor.getBoundingClientRect();
      top = Math.max(top, rect.top + ancestor.clientTop);
      bottom = Math.min(bottom, rect.top + ancestor.clientTop + ancestor.clientHeight);
    }
  }
  // Small text areas still need a usable band when a modal has a tall header/footer.
  const inset = Math.min(EDGE_SPACE, Math.max(0, (bottom - top) / 8));
  return { top: top + inset, bottom: bottom - inset };
}

function fieldScrollDelta(field: HTMLElement, container: HTMLElement | null, center: boolean) {
  const bounds = visibleBounds(container);
  const rect = field.getBoundingClientRect();
  if (bounds.bottom <= bounds.top || !rect.height) return 0;
  if (!center && rect.top >= bounds.top && rect.bottom <= bounds.bottom) return 0;
  if (rect.height > bounds.bottom - bounds.top) {
    // Do not repeatedly yank a tall editor to its top while the user is typing.
    return center ? rect.top - bounds.top : 0;
  }
  if (!center) return rect.top < bounds.top ? rect.top - bounds.top : rect.bottom - bounds.bottom;
  return (rect.top + rect.bottom - bounds.top - bounds.bottom) / 2;
}

/** Scroll the field's own pane, never the page behind a fixed dialog. */
export function revealFocusedTextField(center = true) {
  const field = document.activeElement;
  if (!isTextField(field) || !isTouchLayout() || (window.visualViewport?.scale ?? 1) !== 1) return;
  if (!field.getClientRects().length) return;
  let insideFixedSurface = !!field.closest('[role="dialog"], [role="alertdialog"]');
  for (let parent = field.parentElement; parent && parent !== document.body && parent !== document.documentElement; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    insideFixedSurface ||= style.position === 'fixed';
    if (/auto|scroll/.test(style.overflowY) && parent.scrollHeight > parent.clientHeight) {
      const delta = fieldScrollDelta(field, parent, center);
      if (Math.abs(delta) > 2) {
        parent.scrollTop = Math.max(0, Math.min(parent.scrollHeight - parent.clientHeight, parent.scrollTop + delta));
      }
    }
  }
  if (!insideFixedSurface && !/hidden|clip/.test(getComputedStyle(document.body).overflowY)) {
    // The browser already pans ordinary page inputs for its caret. Only reveal
    // a clipped edge; centering the whole field can fight native iOS scrolling.
    const delta = fieldScrollDelta(field, null, false);
    if (Math.abs(delta) > 2) window.scrollBy({ top: delta, behavior: 'instant' });
  }
}

/** Keyboard resize follows focus asynchronously on iOS. Read geometry after it settles. */
export function installFocusedFieldVisibility() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let shouldCenter = false;
  const cancel = () => { clearTimeout(timer); shouldCenter = false; };
  const schedule = (center: boolean, delay: number) => {
    clearTimeout(timer);
    shouldCenter ||= center;
    timer = setTimeout(() => {
      const centerField = shouldCenter;
      shouldCenter = false;
      revealFocusedTextField(centerField);
    }, delay);
  };
  const viewport = window.visualViewport;
  const viewportSize = () => [viewport?.width ?? window.innerWidth, viewport?.height ?? window.innerHeight];
  let lastSize = viewportSize();
  const focus = () => {
    lastSize = viewportSize();
    schedule(true, 320);
  };
  const resize = () => {
    const size = viewportSize();
    if (size.every((value, index) => Math.abs(value - lastSize[index]) < 1)) return;
    lastSize = size;
    schedule(false, 160);
  };
  const input = () => schedule(false, 80);
  // Do not listen to viewport scroll: native caret panning and our own scroll
  // corrections both emit it. Following those events creates a feedback loop.
  document.addEventListener('focusin', focus);
  document.addEventListener('focusout', cancel);
  document.addEventListener('input', input);
  window.addEventListener('resize', resize);
  viewport?.addEventListener('resize', resize);
  return () => {
    cancel();
    document.removeEventListener('focusin', focus);
    document.removeEventListener('focusout', cancel);
    document.removeEventListener('input', input);
    window.removeEventListener('resize', resize);
    viewport?.removeEventListener('resize', resize);
  };
}
