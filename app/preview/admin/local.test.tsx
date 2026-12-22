// 로컬 테스트 모드 전체: 쪽지 등록 → 게시판 → 테스트 관리자, 넘버 하트 집계, 그리고 운영 차단.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NextRequest } from 'next/server';

const { updateSession, createClient } = vi.hoisted(() => ({ updateSession: vi.fn(), createClient: vi.fn() }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  redirect: vi.fn(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/server', async (orig) => ({ ...(await orig<object>()), connection: async () => {} }));
vi.mock('@/lib/supabase/middleware', () => ({ updateSession }));
vi.mock('@/lib/supabase/server', () => ({ createClient }));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ rpc: async () => ({ data: null, error: { message: '연결 실패' } }) }),
}));
vi.mock('@/lib/content', () => ({ getContent: async () => ({ site: { guestbookIntro: '' } }) }));

import { proxy } from '@/proxy';
import { DELETE, POST } from '@/app/api/guestbook/route';
import GuestbookPage from '@/app/(site)/guestbook/page';
import { GET, PUT } from '@/app/api/numbers/hearts/route';
import { readLocal } from '@/lib/preview/localStore';
import { moderateLocalEntry, saveLocalReply } from './actions';
import LocalAdminPage, { generateMetadata } from './page';

let dir = '';
const dataFile = () => join(dir, '.nazir-test.local', 'data.json');
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'nazir-local-'));
  vi.spyOn(process, 'cwd').mockReturnValue(dir);
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', '');
  updateSession.mockReset();
  createClient.mockReset().mockRejectedValue(new Error('설정 없음'));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const post = async (name: string, message: string, password = '비번1234') =>
  (
    await POST(
      new Request('http://localhost/api/guestbook', {
        method: 'POST',
        headers: { 'user-agent': 'Mozilla/5.0' },
        body: JSON.stringify({ name, message, password, website: '', elapsedMs: 5000 }),
      }),
    )
  ).json();
const remove = async (id: string, password: string) => {
  const res = await DELETE(
    new Request('http://localhost/api/guestbook', {
      method: 'DELETE',
      headers: { 'user-agent': 'Mozilla/5.0' },
      body: JSON.stringify({ id, password }),
    }),
  );
  return [res.status, ((await res.json()) as { reason?: string }).reason ?? 'ok'];
};
const board = async () => {
  cleanup();
  render(await GuestbookPage({ searchParams: Promise.resolve({}) }));
};
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const none = { ok: false, message: '' };
const moderate = (id: string, op: string) => moderateLocalEntry(none, form({ id, op }));
const heartReq = (browser: string, body?: unknown) =>
  new NextRequest('http://localhost/api/numbers/hearts', {
    headers: { cookie: `nz_vid=${browser}`, 'user-agent': 'Mozilla/5.0' },
    ...(body ? { method: 'PUT', body: JSON.stringify(body) } : {}),
  });

describe('로컬 테스트 모드', () => {
  it('/admin 은 테스트 관리자로 보내고 Supabase 를 부르지 않는다', async () => {
    const res = await proxy(new NextRequest('http://127.0.0.1:3000/admin/guestbook?x=1'));
    expect(new URL(res.headers.get('location')!).pathname).toBe('/preview/admin');
    expect(updateSession).not.toHaveBeenCalled();
  });

  it('쪽지를 남기면 게시판에 보이고, 규칙에 걸린 글은 관리자에게만 보인다', async () => {
    expect(await post('가은', '응원합니다')).toEqual({ ok: true, held: false });
    expect(await post('광고', 'https://example.com 오세요')).toEqual({ ok: true, held: true });
    await board();
    expect(screen.getByText('응원합니다')).toBeInTheDocument();
    expect(screen.queryByText(/example/)).toBeNull();

    cleanup();
    render(await LocalAdminPage());
    expect(screen.getByRole('note')).toHaveTextContent('실제 사이트와 연결되어 있지 않습니다');
    expect(screen.getByText(/example/)).toBeInTheDocument();
    expect(screen.getByText('응원 쪽지 2건')).toBeInTheDocument();
  });

  it('동시에 남긴 글도 하나도 잃지 않는다', async () => {
    await Promise.all(Array.from({ length: 12 }, (_, i) => post('이름', `응원 ${i}`)));
    expect((await readLocal()).entries).toHaveLength(12);
  });

  it('제작팀 하트·답글·숨김·삭제가 게시판에 반영된다', async () => {
    await post('가은', '응원합니다');
    const [{ id }] = (await readLocal()).entries;
    expect((await moderate(id, 'heart')).ok).toBe(true);
    expect((await saveLocalReply(none, form({ op: 'save', entryId: id, message: '고맙습니다' }))).ok).toBe(true);
    await board();
    expect(screen.getByRole('img', { name: '제작팀의 하트' })).toBeInTheDocument();
    expect(screen.getByText('고맙습니다')).toBeInTheDocument();

    await moderate(id, 'hold');
    await board();
    expect(screen.queryByText('응원합니다')).toBeNull();
    await moderate(id, 'release');
    expect((await moderate(id, '이상한값')).ok).toBe(false);
    expect((await moderate(id, 'delete')).ok).toBe(true);
    expect(await readLocal()).toMatchObject({ entries: [], replies: [] });
    expect((await moderate(id, 'delete')).ok).toBe(false);
  });

  it('본인은 비밀번호로 지운다. 틀리면 남고 답글까지 함께 지워진다', async () => {
    await post('가은', '지울 글', 'my-pass');
    const [entry] = (await readLocal()).entries;
    await saveLocalReply(none, form({ op: 'save', entryId: entry.id, message: '답글' }));
    expect(entry).toMatchObject({ canSelfDelete: true });
    // 원문은 파일 어디에도 없고, 글 자체에는 해시도 붙지 않는다
    expect(readFileSync(dataFile(), 'utf8')).not.toContain('my-pass');
    expect(JSON.stringify(entry)).not.toMatch(/hash|salt/);
    expect(await remove(entry.id, 'wrong')).toEqual([403, 'wrong']);
    expect(await remove(entry.id, 'x')).toEqual([403, 'wrong']);
    expect(await remove('이상한 id', 'my-pass')).toEqual([404, 'missing']);
    expect((await readLocal()).entries).toHaveLength(1);
    expect(await remove(entry.id, 'my-pass')).toEqual([200, 'ok']);
    expect(await readLocal()).toMatchObject({ entries: [], replies: [], deleteKeys: {} });
  });

  it('5번 틀리면 맞는 비밀번호도 잠시 막는다. 동시에 보내도 하나씩 센다', async () => {
    await post('가은', '글', 'my-pass');
    const [{ id }] = (await readLocal()).entries;
    const tries = await Promise.all(Array.from({ length: 5 }, () => remove(id, 'wrong')));
    expect(tries.map(([, r]) => r)).toEqual(['wrong', 'wrong', 'wrong', 'wrong', 'locked']);
    expect(await remove(id, 'my-pass')).toEqual([429, 'locked']);
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 16 * 60_000);
    expect(await remove(id, 'my-pass')).toEqual([200, 'ok']);
  });

  it('비밀번호 없이 남긴 글은 본인 삭제가 없고 관리자만 지운다', async () => {
    expect(await post('가은', '무암호 글', '')).toEqual({ ok: true, held: false });
    expect(await post('가은', '짧은 암호', '123')).toEqual({ ok: false, reason: 'password' });
    const data = await readLocal();
    expect(data).toMatchObject({ entries: [{ message: '무암호 글', canSelfDelete: false }], deleteKeys: {} });
    await board();
    expect(screen.queryByRole('button', { name: /글 삭제/ })).toBeNull();
    const { id } = data.entries[0];
    expect(await remove(id, '1234')).toEqual([404, 'missing']);
    expect((await moderate(id, 'delete')).ok).toBe(true);
  });

  it('비밀번호가 없던 때의 파일도 읽고, 그 글은 관리자만 지운다', async () => {
    const id = '00000000-0000-4000-8000-000000000001';
    mkdirSync(join(dir, '.nazir-test.local'));
    writeFileSync(
      dataFile(),
      JSON.stringify({
        entries: [{ id, name: '옛글', message: '예전 응원', isHeld: false, isHearted: false, holdReasons: [], createdAt: '2026-12-22T00:00:00Z' }],
        replies: [],
        numberHearts: {},
      }),
    );
    await board();
    expect(screen.getByText('예전 응원')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /글 삭제/ })).toBeNull();
    expect(await remove(id, '1234')).toEqual([404, 'missing']);
    expect((await moderate(id, 'delete')).ok).toBe(true);
  });

  it('넘버 하트는 브라우저마다 한 번만 세고 개수는 관리자에게만 보인다', async () => {
    const on = { songId: 'number-1', on: true };
    await PUT(heartReq('browser-a', on));
    await PUT(heartReq('browser-a', on));
    await PUT(heartReq('browser-b', on));
    expect(await (await GET(heartReq('browser-a'))).json()).toEqual({ hearted: ['number-1'] });
    expect(await (await GET(heartReq('browser-c'))).json()).toEqual({ hearted: [] });
    expect((await PUT(heartReq('browser-a', { songId: 'number-99', on: true }))).status).toBe(400);
    expect((await PUT(heartReq('short', on))).status).toBe(400);

    const row = async () => {
      cleanup();
      render(await LocalAdminPage());
      return within(screen.getByRole('list', { name: '넘버 하트' })).getAllByRole('listitem')[0];
    };
    expect(await row()).toHaveTextContent('1. 나지르 선서♥ 2');
    await PUT(heartReq('browser-b', { songId: 'number-1', on: false }));
    expect(await row()).toHaveTextContent('♥ 1');
  });

  it('저장 파일이 깨져 있으면 덮어쓰지 않고 실패로 알린다', async () => {
    mkdirSync(join(dir, '.nazir-test.local'));
    writeFileSync(dataFile(), '{깨짐');
    expect(await post('가은', '응원합니다')).toEqual({ ok: false, reason: 'unavailable' });
    expect(readFileSync(dataFile(), 'utf8')).toBe('{깨짐');
  });
});

describe.each([
  ['배포 환경', { NODE_ENV: 'production' }],
  ['Supabase 가 연결된 개발 서버', { NEXT_PUBLIC_SUPABASE_URL: 'https://x.test', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'k' }],
])('%s 에서는 테스트 모드가 꺼진다', (_name, env) => {
  it('화면·API·서버 액션이 막히고 기존 인증을 쓰며 파일을 만들지 않는다', async () => {
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    await proxy(new NextRequest('http://localhost/admin'));
    expect(updateSession).toHaveBeenCalledOnce();
    await expect(LocalAdminPage()).rejects.toThrow('NEXT_NOT_FOUND');
    expect(generateMetadata()).toEqual({});
    const on = { songId: 'number-1', on: true };
    // 설정이 없거나 DB 에 닿지 못하면 503. 로컬 파일로 새지 않는다.
    expect((await GET(heartReq('browser-a'))).status).toBe(503);
    expect((await PUT(heartReq('browser-a', on))).status).toBe(503);
    expect((await moderate('x', 'delete')).message).toContain('로컬 테스트에서만');
    expect((await saveLocalReply(none, form({ op: 'delete', replyId: 'x' }))).message).toContain('로컬 테스트에서만');
    await expect(readLocal()).rejects.toThrow();
    expect(existsSync(dataFile())).toBe(false);
  });
});

it('배포 환경에 Supabase 설정이 없으면 쪽지 등록은 전처럼 503 이다', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  expect(await post('가은', '응원합니다')).toEqual({ ok: false, reason: 'unavailable' });
  expect(existsSync(dataFile())).toBe(false);
});
