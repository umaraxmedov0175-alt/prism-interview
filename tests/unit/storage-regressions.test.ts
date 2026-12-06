import { afterEach, describe, expect, it, vi } from 'vitest';
import { listSessions, saveSession, setStorageScope, type StoredSession } from '@/lib/storage/local-sessions';

afterEach(() => { vi.unstubAllGlobals(); setStorageScope('demo'); });
describe('account storage regressions', () => {
  function setup() {
    const values = new Map<string,string>();
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', {getItem:(key:string)=>values.get(key) ?? null,setItem:(key:string,value:string)=>values.set(key,value)});
    return values;
  }
  const session = {id:'private',role:'Engineer',trackSlug:'behavioral',questionPlan:[],turns:[]} as unknown as StoredSession;
  it('isolates accounts and refuses writes while signed out', () => {
    setup(); setStorageScope('A'); saveSession(session);
    setStorageScope('B'); expect(listSessions()).toEqual([]);
    setStorageScope('A'); expect(listSessions()[0].id).toBe('private');
    setStorageScope(null); expect(() => saveSession(session)).toThrow();
  });
  it('recovers from invalid storage shape', () => {
    const values=setup(); setStorageScope('demo'); values.set('prism_sessions_v1:demo','{}');
    expect(() => saveSession(session)).not.toThrow();
    expect(listSessions()).toHaveLength(1);
  });
});
