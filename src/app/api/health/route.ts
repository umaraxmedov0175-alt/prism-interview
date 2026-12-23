import { NextResponse } from 'next/server';
import { getAiStatus } from '@/lib/ai/status';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: 'prism-interview',
    ai: await getAiStatus(),
    timestamp: new Date().toISOString(),
  });
}
