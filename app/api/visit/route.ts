import { NextResponse } from 'next/server';
import { createReadClient } from '@/lib/supabase/read';
import { hashIp } from '@/lib/requestHash';
import { isBotUserAgent } from '@/lib/visitorGuard';

export async function POST(req: Request) {
  try {
    if (isBotUserAgent(req.headers.get('user-agent') ?? '')) {
      return new NextResponse(null, { status: 204 });
    }
    const { visitorId } = await req.json();
    if (typeof visitorId === 'string' && visitorId.length >= 8 && visitorId.length <= 64) {
      const supabase = createReadClient();
      if (supabase) {
        await supabase.rpc('record_visit', { p_visitor_id: visitorId, p_ip_hash: hashIp(req) });
      }
    }
  } catch {
    // 집계 실패는 무시(사용자 경험 우선)
  }
  return new NextResponse(null, { status: 204 });
}
