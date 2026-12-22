import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NUMBER_SONGS } from '@/content/numbers';
import NumbersPreviewPage, { generateMetadata } from './page';
import { GET } from './audio/[id]/route';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));
vi.mock('next/server', () => ({ connection: async () => {} }));

// 실제 홈 폴더 대신 임시 폴더를 홈으로 쓴다. 클립 폴더가 있을 때와 없을 때를 둘 다 만든다.
const home = vi.hoisted(() => ({ dir: '' }));
vi.mock('node:os', async (orig) => {
  const os = await orig<typeof import('node:os')>();
  const mocked = { ...os, homedir: () => home.dir };
  return { ...mocked, default: mocked };
});

let withClips = '';
let empty = '';
beforeAll(() => {
  withClips = mkdtempSync(join(tmpdir(), 'nazir-home-'));
  empty = mkdtempSync(join(tmpdir(), 'nazir-home-'));
  const folder = join(withClips, 'Music', 'NAZIR-Review-1222');
  mkdirSync(folder, { recursive: true });
  for (const n of [1, 2, 3, 4, 7, 8, 9, 10, 11, 12]) {
    writeFileSync(join(folder, `${String(n).padStart(2, '0')}.mp3`), Buffer.alloc(1000, n));
  }
  // 허용 목록 밖의 파일은 있어도 나가지 않아야 한다
  writeFileSync(join(folder, '05.mp3'), Buffer.alloc(10, 5));
});
afterAll(() => {
  rmSync(withClips, { recursive: true, force: true });
  rmSync(empty, { recursive: true, force: true });
});
afterEach(() => vi.unstubAllEnvs());

const get = (id: string, range?: string) =>
  GET(new Request('http://localhost/x', { headers: range ? { range } : {} }), { params: Promise.resolve({ id }) });
const show = async () => render(await NumbersPreviewPage());
const pick = async (n: number) =>
  within(screen.getByRole('list', { name: '넘버 목록' })).getAllByRole('button')[n - 1].click();

// 소리를 실제로 합성하는 테스트는 CPU 를 많이 쓴다. 전체 테스트와 함께 돌면 기본 5초를 넘길 수 있다.
const SYNTH = { timeout: 30_000 };

describe('넘버 미리보기', () => {
  it('클립 폴더가 없으면 합성 소리를 쓰고 그렇다고 알린다', SYNTH, async () => {
    vi.stubEnv('NODE_ENV', 'development');
    home.dir = empty;
    const { container } = await show();
    expect(screen.getByRole('note')).toHaveTextContent('합성한 테스트 소리');
    expect(screen.getByRole('list', { name: '넘버 목록' }).children).toHaveLength(12);
    expect(container.querySelector('audio')).toHaveAttribute('src', '/preview/numbers/audio/number-1');
    expect(container.firstElementChild).toHaveClass('[--number-extra:32px]');
    expect(generateMetadata().robots).toEqual({ index: false, follow: false });
    expect((await get('number-5')).headers.get('content-type')).toBe('audio/wav');
    // 실제 곡 데이터에는 소리가 섞이지 않는다
    expect(NUMBER_SONGS.every((s) => s.clipUrl === null)).toBe(true);
  });

  it('클립 폴더가 있으면 받은 10곡만 재생하고 5·6번은 순번만 남긴다', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    home.dir = withClips;
    const { container } = await show();
    expect(screen.getByRole('note')).toHaveTextContent('지정 구간 클립');
    const items = within(screen.getByRole('list', { name: '넘버 목록' })).getAllByRole('button');
    expect(items).toHaveLength(12);
    expect(items[4]).toHaveTextContent('5. 주님 말씀하시면');
    await pick(5);
    expect(await screen.findByText(/만나요!/)).toHaveTextContent('이 곡은 공연장에서 만나요!');
    expect(container.querySelector('audio')).toBeNull();
    await pick(7);
    expect(container.querySelector('audio')).toHaveAttribute('src', '/preview/numbers/audio/number-7');

    const clip = await get('number-7');
    expect(clip.headers.get('content-type')).toBe('audio/mpeg');
    expect(new Uint8Array(await clip.arrayBuffer())[0]).toBe(7);
    expect((await get('number-5')).status).toBe(404);
    expect((await get('number-6')).status).toBe(404);
    expect((await get('../../etc')).status).toBe(404);
  });

  it('클립도 구간 요청에 답해 탐색할 수 있다', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    home.dir = withClips;
    const part = await get('number-12', 'bytes=100-199');
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe('bytes 100-199/1000');
    expect((await part.arrayBuffer()).byteLength).toBe(100);
    expect((await get('number-12', 'bytes=-50')).headers.get('content-range')).toBe('bytes 950-999/1000');
    expect((await get('number-12', 'bytes=1000-')).status).toBe(416);
  });

  it('합성 소리도 구간 요청에 답한다', SYNTH, async () => {
    vi.stubEnv('NODE_ENV', 'development');
    home.dir = empty;
    const size = Number((await get('number-1')).headers.get('content-length'));
    const part = await get('number-1', 'bytes=100-199');
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe(`bytes 100-199/${size}`);
    expect((await get('없는곡')).status).toBe(404);
  });

  it('배포 환경에서는 화면과 소리 모두 404 다', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    home.dir = withClips;
    await expect(NumbersPreviewPage()).rejects.toThrow('NEXT_NOT_FOUND');
    expect(generateMetadata()).toEqual({});
    expect((await get('number-1')).status).toBe(404);
  });
});
