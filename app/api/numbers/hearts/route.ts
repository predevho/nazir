import type { NextRequest } from 'next/server';
import { NUMBER_SONGS } from '@/content/numbers';
import { isLocalTest } from '@/lib/preview/localMode';
import { hashBrowser, hashIp } from '@/lib/requestHash';
import { createReadClient } from '@/lib/supabase/read';
import { isBotUserAgent } from '@/lib/visitorGuard';

const json = (body: object, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const unavailable = () => json({ ok: false, reason: 'unavailable' }, 503);

/**
 * 넘버 하트. 브라우저마다 곡당 하나씩 켜고 끈다.
 * 이 브라우저가 켠 곡만 알려준다. 몇 명이 눌렀는지는 관리자 화면에서만 보인다.
 */
export async function GET(request: NextRequest) {
  const browser = hashBrowser(request.cookies.get('nz_vid')?.value);
  if (!browser) return json({ hearted: [] });

  const supabase = createReadClient();
  if (supabase) {
    const { data, error } = await supabase.rpc('get_my_number_hearts', { p_browser_hash: browser });
    return error ? unavailable() : json({ hearted: data ?? [] });
  }
  if (!isLocalTest()) return unavailable();
  try {
    const { readLocal } = await import('@/lib/preview/localStore');
    const { numberHearts } = await readLocal();
    return json({ hearted: NUMBER_SONGS.map((s) => s.id).filter((id) => numberHearts[id]?.includes(browser)) });
  } catch {
    return unavailable();
  }
}

export async function PUT(request: NextRequest) {
  if (isBotUserAgent(request.headers.get('user-agent') ?? '')) return json({ ok: false, reason: 'bot' }, 400);
  const browser = hashBrowser(request.cookies.get('nz_vid')?.value);
  const body = (await request.json().catch(() => null)) as { songId?: unknown; on?: unknown } | null;
  const song = NUMBER_SONGS.find((s) => s.id === body?.songId);
  if (!browser || !song || typeof body?.on !== 'boolean') return json({ ok: false, reason: 'input' }, 400);

  const supabase = createReadClient();
  if (supabase) {
    const { data, error } = await supabase.rpc('set_number_heart', {
      p_song_id: song.id,
      p_browser_hash: browser,
      p_on: body.on,
      p_ip_hash: hashIp(request),
    });
    if (error) return unavailable();
    const result = (data ?? {}) as { ok?: boolean; reason?: string };
    return result.ok ? json({ ok: true }) : json({ ok: false, reason: result.reason }, result.reason === 'rate' ? 429 : 400);
  }
  if (!isLocalTest()) return unavailable();
  try {
    const { setNumberHeart } = await import('@/lib/preview/localStore');
    await setNumberHeart(song.id, browser, body.on);
    return json({ ok: true });
  } catch {
    return unavailable();
  }
}
