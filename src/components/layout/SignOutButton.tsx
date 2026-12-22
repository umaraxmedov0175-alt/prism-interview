'use client';

import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { pushChanges } from '@/lib/storage/account-sync';
import { createClient } from '@/lib/supabase/client';
import { supabaseConfigured } from '@/lib/supabase/config';

export function SignOutButton() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!supabaseConfigured) return null;

  async function handleSignOut() {
    setBusy(true);
    setFailed(false);
    await pushChanges();
    const { error } = await createClient().auth.signOut({ scope: 'local' });
    if (error) {
      setBusy(false);
      setFailed(true);
      return;
    }
    // Full page load, so no signed-in data stays in memory.
    window.location.href = '/';
  }

  return (
    <Button type="button" size="sm" variant="outline" onClick={handleSignOut} disabled={busy}>
      <LogOut className="h-4 w-4" aria-hidden="true" />
      {failed ? 'Try again' : 'Sign out'}
    </Button>
  );
}
