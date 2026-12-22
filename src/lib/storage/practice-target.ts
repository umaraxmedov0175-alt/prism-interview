import {
  getLocalPracticeTarget,
  saveLocalPracticeTarget,
  type PracticeTarget,
} from '@/lib/storage/local-sessions';
import { supabaseConfigured } from '@/lib/supabase/config';

/** What the person told us during setup. Null when they skipped it or it cannot be read. */
export async function loadPracticeTarget(): Promise<PracticeTarget | null> {
  if (!supabaseConfigured) return getLocalPracticeTarget();
  const res = await fetch('/api/profile').catch(() => null);
  if (!res?.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.target ?? null;
}

export async function savePracticeTarget(target: PracticeTarget): Promise<void> {
  if (!supabaseConfigured) {
    saveLocalPracticeTarget(target);
    return;
  }
  const res = await fetch('/api/profile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(target),
  });
  if (!res.ok) throw new Error('Could not save your settings. Please try again.');
}
