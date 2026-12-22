// Supabase 가 연결됐을 때 공개 API 가 DB 함수를 제대로 부르고 결과를 옮기는지 본다.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/lib/supabase/read', () => ({ createReadClient: () => ({ rpc }) }));

import { DELETE, POST } from './guestbook/route';
import { GET, PUT } from './numbers/hearts/route';

const id = '00000000-0000-4000-8000-000000000001';
const UA = { 'user-agent': 'Mozilla/5.0', 'x-real-ip': '1.2.3.4' };
const book = (method: string, body: object) =>
  new Request('http://localhost/api/guestbook', { method, headers: UA, body: JSON.stringify(body) });
const heart = (body?: object, cookie = 'nz_vid=browser-a') =>
  new NextRequest('http://localhost/api/numbers/hearts', {
    headers: { ...UA, cookie },
    ...(body ? { method: 'PUT', body: JSON.stringify(body) } : {}),
  });
const reply = (data: unknown, error: unknown = null) => rpc.mockResolvedValueOnce({ data, error });

beforeEach(() => rpc.mockReset());

describe('응원글', () => {
  const valid = { name: '가은', message: '응원합니다', password: 'abcd', website: '', elapsedMs: 5000 };

  it('비밀번호를 함께 넘긴다. 비워도 등록되고, 너무 짧으면 DB 까지 가지 않는다', async () => {
    reply({ ok: true, held: false });
    expect((await POST(book('POST', valid))).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('submit_guestbook_entry', expect.objectContaining({ p_password: 'abcd' }));
    for (const password of ['', undefined]) {
      reply({ ok: true, held: false });
      expect((await POST(book('POST', { ...valid, password }))).status).toBe(200);
      expect(rpc).toHaveBeenLastCalledWith('submit_guestbook_entry', expect.objectContaining({ p_password: '' }));
    }
    const res = await POST(book('POST', { ...valid, password: '123' }));
    expect([res.status, await res.json()]).toEqual([400, { ok: false, reason: 'password' }]);
    expect(rpc).toHaveBeenCalledTimes(3);
  });

  it.each([
    [{ ok: true }, 200],
    [{ ok: false, reason: 'wrong' }, 403],
    [{ ok: false, reason: 'locked' }, 429],
    [{ ok: false, reason: 'missing' }, 404],
  ])('본인 삭제 결과 %o → %i', async (data, status) => {
    reply(data);
    expect((await DELETE(book('DELETE', { id, password: 'abcd' }))).status).toBe(status);
    expect(rpc.mock.calls[0][1]).toMatchObject({ p_id: id, p_password: 'abcd', p_ip_hash: expect.stringMatching(/^[0-9a-f]{64}$/) });
  });

  it('DB 오류는 503 이다', async () => {
    reply(null, { message: 'x' });
    expect((await DELETE(book('DELETE', { id, password: 'abcd' }))).status).toBe(503);
  });
});

describe('넘버 하트', () => {
  it('쿠키 원문 대신 해시를 넘기고 켠 곡만 돌려준다', async () => {
    reply(['number-2']);
    expect(await (await GET(heart())).json()).toEqual({ hearted: ['number-2'] });
    expect(JSON.stringify(rpc.mock.calls)).not.toContain('browser-a');
    expect(rpc.mock.calls[0][1].p_browser_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('켜고 끄고, 제한에 걸리면 429, 없는 곡이나 쿠키가 없으면 400 이다', async () => {
    reply({ ok: true });
    expect((await PUT(heart({ songId: 'number-1', on: false }))).status).toBe(200);
    expect(rpc).toHaveBeenLastCalledWith('set_number_heart', expect.objectContaining({ p_song_id: 'number-1', p_on: false }));
    reply({ ok: false, reason: 'rate' });
    expect((await PUT(heart({ songId: 'number-1', on: true }))).status).toBe(429);
    expect((await PUT(heart({ songId: 'number-13', on: true }))).status).toBe(400);
    expect((await PUT(heart({ songId: 'number-1', on: true }, ''))).status).toBe(400);
  });
});
