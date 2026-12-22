import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';

const SkipSchema = z.object({ skip: z.literal(true) }).strict();
const ProfileSchema = z.object({
  targetRole: z.string().trim().min(1).max(200),
  level: z.enum(['intern', 'junior', 'mid', 'senior', 'staff_lead', 'manager', 'executive']),
  companies: z.array(z.string().trim().min(1).max(200)).max(30),
  interviewDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
});

export async function GET() {
  if (!supabaseConfigured) return NextResponse.json({ target: null });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in to see your profile.' }, { status: 401 });
  const { data, error } = await supabase
    .from('profiles')
    .select('target_role, level, target_companies, interview_date')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'Could not load your profile.' }, { status: 503 });
  return NextResponse.json({
    target: data?.target_role
      ? {
          targetRole: data.target_role,
          level: data.level ?? 'mid',
          companies: data.target_companies ?? [],
          interviewDate: data.interview_date,
        }
      : null,
  });
}

export async function POST(request: Request) {
  const parsed = z
    .union([SkipSchema, ProfileSchema])
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: 'Invalid profile settings.' }, { status: 400 });
  if (!supabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user)
    return NextResponse.json({ error: 'Sign in to save your profile.' }, { status: 401 });
  const values =
    'skip' in parsed.data
      ? {}
      : {
          target_role: parsed.data.targetRole,
          level: parsed.data.level,
          target_companies: parsed.data.companies,
          interview_date: parsed.data.interviewDate,
        };
  const { error } = await supabase
    .from('profiles')
    .upsert({ user_id: user.id, ...values, onboarding_done: true }, { onConflict: 'user_id' });
  if (error)
    return NextResponse.json(
      { error: 'Could not save your profile. Please try again.' },
      { status: 503 }
    );
  return NextResponse.json({ ok: true });
}
