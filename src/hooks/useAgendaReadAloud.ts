import { useSyncExternalStore } from 'react';
import { safeLocalStorage } from '@/utils/storage';

const changed = 'cosmiq-agenda-read-aloud';
const sessionChoice = new Map<string, boolean>();
function subscribe(notify: () => void) {
  window.addEventListener(changed, notify);
  window.addEventListener('storage', notify);
  return () => {
    window.removeEventListener(changed, notify);
    window.removeEventListener('storage', notify);
  };
}

export function useAgendaReadAloud(userId?: string | null) {
  const key = userId ? `cosmiq-agenda-read-aloud:${userId}` : '';
  const enabled = useSyncExternalStore(subscribe, () =>
    !!key && (sessionChoice.get(key) ?? (safeLocalStorage.getItem(key) === 'true')), () => false);
  function setEnabled(value: boolean) {
    if (!key) return;
    if (safeLocalStorage.setItem(key, String(value))) sessionChoice.delete(key);
    else sessionChoice.set(key, value);
    window.dispatchEvent(new Event(changed));
  }
  return { enabled, setEnabled };
}
