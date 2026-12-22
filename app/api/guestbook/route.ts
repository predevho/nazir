import { NextResponse } from 'next/server';
import { createReadClient } from '@/lib/supabase/read';
import { hashIp } from '@/lib/requestHash';
import { isBotUserAgent } from '@/lib/visitorGuard';
import { PASSWORD_MAX, PASSWORD_MIN, checkSubmission } from '@/lib/guestbook';
import { screenMessage } from '@/lib/moderation';
import { isLocalTest } from '@/lib/preview/localMode';

export async function POST(req: Request) {
  if (isBotUserAgent(req.headers.get('user-agent') ?? '')) {
    return NextResponse.json({ ok: false, reason: 'bot' }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, reason: 'body' }, { status: 400 });
  }

  const check = checkSubmission({
    name: body.name,
    message: body.message,
    password: body.password,
    honeypot: body.website,
    elapsedMs: body.elapsedMs,
  });
  if (!check.ok) {
    // 허니팟·너무 빠른 제출은 봇이다. 무엇에 걸렸는지 알려주면 우회를 도와주는 셈이라
    // 사용자에게는 일반 오류로만 응답한다.
    const quiet = check.reason === 'honeypot' || check.reason === 'tooFast';
    return NextResponse.json(
      { ok: false, reason: quiet ? 'rejected' : check.reason },
      { status: 400 },
    );
  }

  const supabase = createReadClient();
  if (!supabase && !isLocalTest()) {
    return NextResponse.json({ ok: false, reason: 'unavailable' }, { status: 503 });
  }

  const message = String(body.message).trim();
  // 비밀번호는 선택이다. 비어 있으면 본인 삭제가 없는 글이 된다.
  const password = typeof body.password === 'string' ? body.password : '';

  /*
    욕설·광고·도배 1차 선별. 거절이 아니라 **보류 사유**만 만든다 — 걸린 글도
    사라지지 않고 운영진 검토 큐로 간다(docs/decisions.md C-4).
    나중에 AI 판정을 얹을 자리도 여기다: hold 가 false 인 글만 모델에 넘기고,
    호출이 실패하면 그때도 보류로 보낸다.
  */
  const verdict = screenMessage(message);

  if (!supabase) {
    // 로컬 테스트 모드. 운영 DB 대신 이 컴퓨터의 파일에 저장한다.
    try {
      const { addLocalEntry } = await import('@/lib/preview/localStore');
      const { held } = await addLocalEntry(
        String(body.name).trim(),
        message,
        password,
        verdict.reasons,
      );
      return NextResponse.json({ ok: true, held });
    } catch {
      return NextResponse.json({ ok: false, reason: 'unavailable' }, { status: 503 });
    }
  }

  const { data, error } = await supabase.rpc('submit_guestbook_entry', {
    p_name: String(body.name).trim(),
    p_message: message,
    p_ip_hash: hashIp(req),
    p_reasons: verdict.reasons,
    // DB 가 bcrypt 로 해시해 저장한다. 원문은 어디에도 남기지 않는다.
    p_password: password,
  });
  if (error) {
    return NextResponse.json({ ok: false, reason: 'unavailable' }, { status: 503 });
  }

  const result = (data ?? {}) as { ok?: boolean; held?: boolean; reason?: string };
  if (!result.ok) {
    return NextResponse.json({ ok: false, reason: result.reason ?? 'rejected' }, { status: 400 });
  }
  return NextResponse.json({ ok: true, held: result.held === true });
}

const DELETE_STATUS: Record<string, number> = { wrong: 403, locked: 429, missing: 404 };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** 작성자 본인 삭제. 비밀번호 비교와 시도 제한은 DB 함수가 맡는다 — 0015_guestbook_delete_password.sql. */
export async function DELETE(req: Request) {
  if (isBotUserAgent(req.headers.get('user-agent') ?? '')) {
    return NextResponse.json({ ok: false, reason: 'bot' }, { status: 400 });
  }
  const body = (await req.json().catch(() => null)) as { id?: unknown; password?: unknown } | null;
  const { id, password } = body ?? {};
  if (typeof id !== 'string' || !UUID.test(id)) {
    return NextResponse.json({ ok: false, reason: 'missing' }, { status: 404 });
  }
  // 정할 수 없는 길이는 맞을 수도 없다. 해시까지 가지 않고 돌려보낸다.
  if (typeof password !== 'string' || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return NextResponse.json({ ok: false, reason: 'wrong' }, { status: 403 });
  }

  let result: { ok?: boolean; reason?: string } | null = null;
  const supabase = createReadClient();
  if (supabase) {
    const { data, error } = await supabase.rpc('delete_guestbook_entry', {
      p_id: id,
      p_password: password,
      p_ip_hash: hashIp(req),
    });
    if (!error) result = data;
  } else if (isLocalTest()) {
    const { deleteLocalEntry } = await import('@/lib/preview/localStore');
    result = await deleteLocalEntry(id, password).catch(() => null);
  }
  if (result?.ok) return NextResponse.json({ ok: true });
  const reason = result?.reason ?? 'unavailable';
  return NextResponse.json({ ok: false, reason }, { status: DELETE_STATUS[reason] ?? 503 });
}
