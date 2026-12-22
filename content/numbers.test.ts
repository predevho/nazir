import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const load = async (url: string) => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', url);
  vi.resetModules();
  return (await import('./numbers')).NUMBER_SONGS;
};

it('클립을 받은 10곡만 공개 버킷의 두 자리 번호 파일로 이어진다', async () => {
  const songs = await load('https://example.supabase.co');
  const names = songs.map((s) => s.clipUrl?.replace('https://example.supabase.co/storage/v1/object/public/numbers/', '') ?? null);
  expect(names).toEqual([
    '01.mp3', '02.mp3', '03.mp3', '04.mp3', null, null,
    '07.mp3', '08.mp3', '09.mp3', '10.mp3', '11.mp3', '12.mp3',
  ]);
});

it('Supabase 설정이 없으면 클립 주소를 만들지 않는다', async () => {
  const songs = await load('');
  expect(songs.every((s) => s.clipUrl === null)).toBe(true);
});
