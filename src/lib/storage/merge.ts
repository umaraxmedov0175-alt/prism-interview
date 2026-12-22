import type { PracticeItem } from '@/lib/storage/local-sessions';

/** What this browser remembers about earlier syncs. Entries are item keys. */
export interface SyncState {
  /** Items that were in the account the last time we looked. */
  known: string[];
  /** Items saved here but not in the account yet. */
  dirty: string[];
  /** Items deleted here but not in the account yet. */
  deleted: string[];
}

export const EMPTY_SYNC_STATE: SyncState = { known: [], dirty: [], deleted: [] };

export function itemKey(item: Pick<PracticeItem, 'kind' | 'id'>): string {
  return `${item.kind}:${item.id}`;
}

export function mergeItems(
  local: PracticeItem[],
  remote: PracticeItem[],
  state: SyncState
): { items: PracticeItem[]; dirty: string[] } {
  const known = new Set(state.known);
  const changedHere = new Set(state.dirty);
  const deletedHere = new Set(state.deleted);
  const merged = new Map<string, PracticeItem>();

  for (const item of remote) {
    if (!deletedHere.has(itemKey(item))) merged.set(itemKey(item), item);
  }
  const dirty: string[] = [];
  for (const item of local) {
    const key = itemKey(item);
    const inAccount = merged.has(key);
    // Known but gone from the account: it was deleted in another browser.
    const isNew = !inAccount && !known.has(key);
    if (changedHere.has(key) || isNew) {
      merged.set(key, item);
      dirty.push(key);
    }
  }
  return { items: [...merged.values()], dirty };
}
