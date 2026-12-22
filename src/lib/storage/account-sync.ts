import {
  clearAllUserData,
  listPracticeItems,
  replacePracticeItems,
  setChangeListener,
  type PracticeItem,
  type PracticeKind,
} from '@/lib/storage/local-sessions';
import { EMPTY_SYNC_STATE, itemKey, mergeItems, type SyncState } from '@/lib/storage/merge';
import { createClient } from '@/lib/supabase/client';

const TABLE = 'practice_items';
const PUSH_DELAY_MS = 800;
const LOAD_TIMEOUT_MS = 5000;

export type SyncStatus = 'browser-only' | 'saving' | 'saved' | 'failed';

let userId: string | null = null;
let status: SyncStatus = 'browser-only';
let timer: ReturnType<typeof setTimeout> | undefined;
let pushing: Promise<void> = Promise.resolve();
const watchers = new Set<() => void>();

export function getSyncStatus(): SyncStatus {
  return status;
}

export function watchSyncStatus(watcher: () => void): () => void {
  watchers.add(watcher);
  return () => watchers.delete(watcher);
}

function setStatus(next: SyncStatus) {
  status = next;
  watchers.forEach((watcher) => watcher());
}

const stateKey = (user: string) => `prism_sync_v1:${user}`;

function readState(user: string): SyncState {
  try {
    const value = JSON.parse(localStorage.getItem(stateKey(user)) ?? 'null');
    const lists = [value?.known, value?.dirty, value?.deleted];
    return lists.every(Array.isArray) ? value : EMPTY_SYNC_STATE;
  } catch {
    return EMPTY_SYNC_STATE;
  }
}

function updateState(user: string, change: (state: SyncState) => SyncState) {
  localStorage.setItem(stateKey(user), JSON.stringify(change(readState(user))));
}

const add = (list: string[], keys: string[]) => [...new Set([...list, ...keys])];
const without = (list: string[], keys: string[]) => list.filter((key) => !keys.includes(key));

function handleChange(kind: PracticeKind, id: string, change: 'saved' | 'deleted') {
  if (!userId) return;
  const key = [itemKey({ kind, id })];
  updateState(userId, (s) =>
    change === 'saved'
      ? { ...s, dirty: add(s.dirty, key), deleted: without(s.deleted, key) }
      : { ...s, dirty: without(s.dirty, key), deleted: add(s.deleted, key) }
  );
  setStatus('saving');
  clearTimeout(timer);
  timer = setTimeout(() => void pushChanges(), PUSH_DELAY_MS);
}

/** Send waiting changes. Changes stay in the waiting lists until the account has them. */
export function pushChanges(): Promise<void> {
  clearTimeout(timer);
  pushing = pushing.then(pushOnce, pushOnce);
  return pushing;
}

async function pushOnce() {
  const user = userId;
  if (!user) return;
  const { dirty, deleted } = readState(user);
  if (dirty.length === 0 && deleted.length === 0) {
    setStatus('saved');
    return;
  }
  // Taken out before sending, so that a change made meanwhile is noticed and sent again.
  updateState(user, (s) => ({
    ...s,
    dirty: without(s.dirty, dirty),
    deleted: without(s.deleted, deleted),
  }));

  try {
    const table = () => createClient().from(TABLE);
    const items = listPracticeItems().filter((item) => dirty.includes(itemKey(item)));
    if (items.length > 0) {
      const updated_at = new Date().toISOString();
      const { error } = await table().upsert(
        items.map((item) => ({ user_id: user, ...item, updated_at })),
        { onConflict: 'user_id,kind,id' }
      );
      if (error) throw error;
    }
    for (const kind of new Set(deleted.map((key) => key.split(':')[0]))) {
      const ids = deleted
        .filter((key) => key.startsWith(`${kind}:`))
        .map((key) => key.slice(kind.length + 1));
      const { error } = await table().delete().eq('user_id', user).eq('kind', kind).in('id', ids);
      if (error) throw error;
    }
    updateState(user, (s) => ({ ...s, known: without(add(s.known, dirty), deleted) }));
    if (userId === user) {
      const left = readState(user);
      setStatus(left.dirty.length + left.deleted.length > 0 ? 'saving' : 'saved');
    }
  } catch (err) {
    updateState(user, (s) => ({
      ...s,
      dirty: add(s.dirty, without(dirty, s.deleted)),
      deleted: add(s.deleted, without(deleted, s.dirty)),
    }));
    if (userId === user) setStatus('failed');
    console.error('Could not save practice history to the account', err);
  }
}

/** Load the account's history into this browser, then keep the two in step. */
export async function startAccountSync(user: string): Promise<void> {
  userId = user;
  setChangeListener(handleChange);
  setStatus('saving');
  try {
    const { data, error } = await createClient()
      .from(TABLE)
      .select('kind, id, data')
      .eq('user_id', user)
      .abortSignal(AbortSignal.timeout(LOAD_TIMEOUT_MS));
    if (error) throw error;
    if (userId !== user) return;

    const remote = data as PracticeItem[];
    const state = readState(user);
    const { items, dirty } = mergeItems(listPracticeItems(), remote, state);
    const dropped = replacePracticeItems(items).map(itemKey);
    updateState(user, (s) => ({
      known: remote.map(itemKey),
      dirty: without(dirty, dropped),
      deleted: add(s.deleted, dropped),
    }));
    void pushChanges();
  } catch (err) {
    // The browser copy still works. The next page load tries again.
    if (userId === user) setStatus('failed');
    console.error('Could not load practice history from the account', err);
  }
}

/** Load and send again after a failure. */
export async function retryAccountSync(): Promise<void> {
  if (userId) await startAccountSync(userId);
}

export function stopAccountSync() {
  clearTimeout(timer);
  userId = null;
  setChangeListener(null);
  setStatus('browser-only');
}

/** Delete all practice data, in the account first so that a failure deletes nothing. */
export async function deleteAllPracticeData(): Promise<void> {
  const user = userId;
  if (user) {
    clearTimeout(timer);
    await pushing.catch(() => undefined);
    const { error } = await createClient().from(TABLE).delete().eq('user_id', user);
    if (error)
      throw new Error('Could not delete your data. Nothing was deleted. Please try again.');
    localStorage.removeItem(stateKey(user));
  }
  clearAllUserData();
  if (user) setStatus('saved');
}

/** Delete the signed-in account with everything in it, then this browser's copy. */
export async function deleteAccount(): Promise<void> {
  const user = userId;
  if (!user) throw new Error('Sign in to delete your account.');
  clearTimeout(timer);
  await pushing.catch(() => undefined);
  const client = createClient();
  const { error } = await client.rpc('delete_my_account');
  if (error) throw new Error('Could not delete your account. Please try again.');
  clearAllUserData();
  localStorage.removeItem(stateKey(user));
  stopAccountSync();
  await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
}
