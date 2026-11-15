const SELECTABLE_CONTENT = 'input, textarea, [contenteditable]:not([contenteditable="false"]), [data-native-text-selection="allow"], .allow-text-select';

/** Keep native app chrome nonselectable without breaking editing, paste or legal copy. */
export function installNativeInteractionGuards(targetDocument: Document): () => void {
  const preventChromeSelection = (event: Event) => {
    const target = event.target;
    const element = target instanceof Element ? target : target instanceof Node ? target.parentElement : null;
    if (element?.closest(SELECTABLE_CONTENT)) return;
    event.preventDefault();
  };
  targetDocument.addEventListener("contextmenu", preventChromeSelection, { capture: true });
  targetDocument.addEventListener("selectstart", preventChromeSelection, { capture: true });
  return () => {
    targetDocument.removeEventListener("contextmenu", preventChromeSelection, { capture: true });
    targetDocument.removeEventListener("selectstart", preventChromeSelection, { capture: true });
  };
}
