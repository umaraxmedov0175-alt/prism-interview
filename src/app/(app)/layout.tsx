import { AppShell } from '@/components/layout/AppShell';
import { StorageBoundary } from '@/components/layout/StorageBoundary';
import { createClient } from '@/lib/supabase/server';

export default async function AppGroupLayout({ children }: { children: React.ReactNode }) {
  const configured = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const scope = configured ? (await (await createClient()).auth.getUser()).data.user?.id ?? null : 'demo';
  return <StorageBoundary key={scope ?? 'signed-out'} scope={scope}><AppShell>{children}</AppShell></StorageBoundary>;
}
