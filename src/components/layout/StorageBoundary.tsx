'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageSkeleton } from '@/components/states/PageSkeleton';
import { startAccountSync, stopAccountSync } from '@/lib/storage/account-sync';
import { setStorageScope } from '@/lib/storage/local-sessions';
import { createClient } from '@/lib/supabase/client';
import { supabaseConfigured } from '@/lib/supabase/config';

export function StorageBoundary({
  scope,
  children,
}: {
  scope: string | null;
  children: React.ReactNode;
}) {
  const [allowed, setAllowed] = useState(true);
  // Pages read the browser copy once, so they wait until the account's history is in it.
  const [ready, setReady] = useState(!supabaseConfigured);
  const router = useRouter();
  setStorageScope(allowed ? scope : null);

  useEffect(() => {
    if (!supabaseConfigured || !scope) return;
    let active = true;
    void startAccountSync(scope).then(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
      stopAccountSync();
    };
  }, [scope]);

  useEffect(() => {
    if (!supabaseConfigured) return;
    const client = createClient();
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if ((session?.user.id ?? null) !== scope) {
        stopAccountSync();
        setStorageScope(null);
        setAllowed(false);
        router.refresh();
      }
    });
    return () => subscription.unsubscribe();
  }, [scope, router]);

  if (!allowed || !scope) return null;
  return ready ? children : <PageSkeleton />;
}
