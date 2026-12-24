import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { NUMBER_SONGS } from '@/content/numbers';

const { order } = vi.hoisted(() => ({ order: vi.fn() }));
vi.mock('./supabase/read', () => ({ createReadClient: () => ({ from: () => ({ select: () => ({ order }) }) }) }));
import { getNumberSongs } from './numbers';

beforeEach(() => vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://db.test'));
afterEach(() => vi.unstubAllEnvs());

const row = { id: 'number-5', title_ko: '주님 말씀하시면', title_en: 'If', image_url: null, clip_path: null };

it('관리자가 저장한 값을 쓰고, 자료가 없는 곡은 초대 그림을 유지한다', async () => {
  order.mockResolvedValue({ data: [row, { ...row, id: 'number-1', image_url: '/a.webp', clip_path: 'number-1.mp3?v=2' }], error: null });
  const [five, one] = await getNumberSongs();
  expect(five).toMatchObject({ id: 'number-5', imageUrl: null, clipUrl: null, invite: 'light' });
  expect(one).toMatchObject({ imageUrl: '/a.webp', clipUrl: 'https://db.test/storage/v1/object/public/numbers/number-1.mp3?v=2' });
});

it('0018 적용 전이거나 조회가 실패하면 기본 목록을 쓴다', async () => {
  order.mockResolvedValue({ data: null, error: { message: 'no table' } });
  expect(await getNumberSongs()).toBe(NUMBER_SONGS);
  order.mockRejectedValue(new Error('network'));
  expect(await getNumberSongs()).toBe(NUMBER_SONGS);
});

it('0018 의 처음 값은 기본 목록과 같다', () => {
  const sql = readFileSync('supabase/migrations/0018_number_songs.sql', 'utf8');
  const rows = [...sql.matchAll(/\('(number-\d+)',\s+'(.+?)',\s+'(.+?)',\s+(?:'(.+?)'|null),\s+(?:'(.+?)'|null),\s+(\d+)\)/g)];
  expect(rows.map((m) => [m[1], m[2], m[3], m[4] ?? null, m[5] ?? null, Number(m[6])])).toEqual(
    NUMBER_SONGS.map((s, i) => [
      s.id, s.titleKo, s.titleEn, s.imageUrl, s.invite ? null : `${String(i + 1).padStart(2, '0')}.mp3`, i,
    ]),
  );
});
