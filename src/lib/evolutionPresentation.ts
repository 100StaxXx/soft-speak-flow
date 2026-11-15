const PRESENTED_EVOLUTION_STORAGE_PREFIX = "companion-evolution-presented";
const locallyPresentedEvolutionKeys = new Set<string>();
export const clearLocalEvolutionPresentationGuards = () => locallyPresentedEvolutionKeys.clear();

const getPresentedEvolutionStorageKey = (
  userId: string,
  evolutionId: string,
): string => `${PRESENTED_EVOLUTION_STORAGE_PREFIX}:${userId}:${evolutionId}`;

export const markEvolutionPresentedLocally = (userId: string, evolutionId: string) => {
  const storageKey = getPresentedEvolutionStorageKey(userId, evolutionId);
  locallyPresentedEvolutionKeys.add(storageKey);

  try {
    window.localStorage.setItem(storageKey, new Date().toISOString());
  } catch {
    // localStorage can be unavailable in privacy modes; the RPC remains authoritative.
  }
};

export const wasEvolutionPresentedLocally = (
  userId: string,
  evolutionId: string,
): boolean => {
  const storageKey = getPresentedEvolutionStorageKey(userId, evolutionId);
  if (locallyPresentedEvolutionKeys.has(storageKey)) return true;

  try {
    return Boolean(window.localStorage.getItem(storageKey));
  } catch {
    return false;
  }
};

