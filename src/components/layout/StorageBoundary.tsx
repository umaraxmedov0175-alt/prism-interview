 'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { setStorageScope } from '@/lib/storage/local-sessions';

export function StorageBoundary({ scope, children }: {scope: string | null; children: React.ReactNode}) {
  const [allowed, setAllowed] = useState(true);
  const router = useRouter();
  setStorageScope(allowed ? scope : null);
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const client = createClient();
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      if ((session?.user.id ?? null) !== scope) {
        setStorageScope(null);
        setAllowed(false);
        router.refresh();
      }
    });
    return () => subscription.unsubscribe();
  }, [scope, router]);
  return allowed && scope ? children : null;
}
