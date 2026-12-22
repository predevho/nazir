import { NextResponse, type NextRequest } from 'next/server';
import { isLocalTest } from '@/lib/preview/localMode';
import { updateSession } from '@/lib/supabase/middleware';

export async function proxy(request: NextRequest) {
  // Supabase 설정이 없는 개발 서버에는 로그인할 곳이 없다. 테스트 관리자로 보낸다.
  if (isLocalTest()) return NextResponse.redirect(new URL('/preview/admin', request.url));
  return await updateSession(request);
}

export const config = {
  matcher: ['/admin', '/admin/:path*'],
};
