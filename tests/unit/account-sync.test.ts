import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Row = { user_id: string; kind: string; id: string; data: unknown };
const account = vi.hoisted(() => ({ rows: [] as Row[], failing: false }));

// A small stand-in for the practice_items table.
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: () => {
      const reply = (data: unknown) =>
        account.failing ? { data: null, error: { message: 'offline' } } : { data, error: null };
      const matching = (tests: Array<(r: Row) => boolean>) =>
        account.rows.filter((r) => tests.every((t) => t(r)));
      const query = (finish: (tests: Array<(r: Row) => boolean>) => unknown) => {
        const tests: Array<(r: Row) => boolean> = [];
        const builder = {
          eq(column: keyof Row, value: unknown) {
            tests.push((r) => r[column] === value);
            return builder;
          },
          in(column: keyof Row, values: unknown[]) {
            tests.push((r) => values.includes(r[column]));
            return builder;
          },
          abortSignal: () => builder,
          then: (resolve: (v: unknown) => void) => resolve(finish(tests)),
        };
        return builder;
      };
      return {
        select: () => query((tests) => reply(structuredClone(matching(tests)))),
        delete: () =>
          query((tests) => {
            if (!account.failing) {
              const gone = matching(tests);
              account.rows = account.rows.filter((r) => !gone.includes(r));
            }
            return reply(null);
          }),
        upsert: async (rows: Row[]) => {
          if (!account.failing) {
            for (const row of structuredClone(rows)) {
              account.rows = account.rows.filter((r) => r.kind !== row.kind || r.id !== row.id);
              account.rows.push(row);
            }
          }
          return reply(null);
        },
      };
    },
  }),
}));

import {
  deleteAllPracticeData,
  getSyncStatus,
  pushChanges,
  startAccountSync,
  stopAccountSync,
} from '@/lib/storage/account-sync';
import {
  deleteStory,
  listSessions,
  listStories,
  saveSession,
  saveStory,
  setStorageScope,
  type StoredSession,
  type StoredStory,
} from '@/lib/storage/local-sessions';

const story = (id: string, title = id) =>
  ({ id, title, competencies: [], createdAt: '2026-01-01' }) as unknown as StoredStory;

function newBrowser() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

async function open(browser: ReturnType<typeof newBrowser>) {
  stopAccountSync();
  vi.stubGlobal('localStorage', browser);
  setStorageScope('user-1');
  await startAccountSync('user-1');
  await pushChanges();
}

beforeEach(() => {
  account.rows = [];
  account.failing = false;
  vi.stubGlobal('window', {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  stopAccountSync();
  setStorageScope('demo');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('account sync', () => {
  it('shows work from one browser in another', async () => {
    await open(newBrowser());
    saveStory(story('a'));
    await pushChanges();
    expect(getSyncStatus()).toBe('saved');

    await open(newBrowser());
    expect(listStories().map((s) => s.id)).toEqual(['a']);
  });

  it('uploads history that was made before there was a table', async () => {
    const browser = newBrowser();
    vi.stubGlobal('localStorage', browser);
    setStorageScope('user-1');
    saveStory(story('old'));
    await open(browser);
    expect(account.rows.map((r) => r.id)).toEqual(['old']);
  });

  it('does not bring back what was deleted in another browser', async () => {
    const [first, second] = [newBrowser(), newBrowser()];
    await open(first);
    saveStory(story('a'));
    await pushChanges();
    await open(second);
    deleteStory('a');
    await pushChanges();
    await open(first);
    expect(listStories()).toEqual([]);
    expect(account.rows).toEqual([]);
  });

  it('keeps offline changes and sends them later', async () => {
    const browser = newBrowser();
    await open(browser);
    saveStory(story('a', 'old title'));
    saveStory(story('b'));
    await pushChanges();
    account.failing = true;
    saveStory(story('a', 'new title'));
    deleteStory('b');
    await pushChanges();
    expect(getSyncStatus()).toBe('failed');

    account.failing = false;
    await open(browser);
    expect(listStories().map((s) => s.title)).toEqual(['new title']);
    expect(account.rows.map((r) => (r.data as StoredStory).title)).toEqual(['new title']);
  });

  it('keeps only the newest 50 interviews in both places', async () => {
    const session = (n: number) =>
      ({
        id: `s${n}`,
        role: 'Engineer',
        trackSlug: 'behavioral',
        questionPlan: [],
        turns: [],
        createdAt: `2026-01-01T00:00:${String(n).padStart(2, '0')}`,
      }) as unknown as StoredSession;
    await open(newBrowser());
    for (let n = 0; n < 52; n++) saveSession(session(n));
    await pushChanges();
    expect(listSessions()).toHaveLength(50);
    expect(account.rows).toHaveLength(50);
    expect(account.rows.some((r) => r.id === 's0')).toBe(false);
  });

  it('deletes nothing locally when the account cannot be reached', async () => {
    await open(newBrowser());
    saveStory(story('a'));
    await pushChanges();
    account.failing = true;
    await expect(deleteAllPracticeData()).rejects.toThrow('Nothing was deleted');
    expect(listStories()).toHaveLength(1);
    account.failing = false;
    await deleteAllPracticeData();
    expect(listStories()).toEqual([]);
    expect(account.rows).toEqual([]);
  });
});
