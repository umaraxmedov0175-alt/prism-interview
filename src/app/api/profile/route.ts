import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const ProfileSchema = z.object({
  targetRole: z.string().trim().min(1).max(200),
  level: z.enum(['intern','junior','mid','senior','staff_lead','manager','executive']),
  companies: z.array(z.string().trim().min(1).max(200)).max(30),
  interviewDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

export async function POST(request: Request) {
  const parsed = ProfileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({error:'Invalid profile settings.'},{status:400});
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json({error:'Supabase is not configured.'},{status:503});
  }
  const supabase = await createClient();
  const {data:{user},error:authError} = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({error:'Sign in to save your profile.'},{status:401});
  const {targetRole,level,companies,interviewDate} = parsed.data;
  const {error} = await supabase.from('profiles').upsert({user_id:user.id,target_role:targetRole,level,target_companies:companies,interview_date:interviewDate,onboarding_done:true},{onConflict:'user_id'});
  if (error) return NextResponse.json({error:'Could not save your profile. Please try again.'},{status:503});
  return NextResponse.json({ok:true});
}
