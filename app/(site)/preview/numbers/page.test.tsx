import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NUMBER_SONGS } from '@/content/numbers';
import NumbersPreviewPage, { generateMetadata } from './page';
import { GET } from './audio/[id]/route';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));
afterEach(() => vi.unstubAllEnvs());

const get = (id: string, range?: string) =>
  GET(new Request('http://localhost/x', { headers: range ? { range } : {} }), { params: Promise.resolve({ id }) });

describe('넘버 미리보기', () => {
  it('개발 서버에서는 12곡과 실제 음원이 아니라는 안내를 보여준다', () => {
    vi.stubEnv('NODE_ENV', 'development');
    const { container } = render(<NumbersPreviewPage />);
    expect(screen.getByRole('note')).toHaveTextContent('실제 넘버 음원이 아니라');
    // 안내 줄 높이를 플레이어에 알려야 데스크톱에서 한 화면에 들어온다
    expect(container.firstElementChild).toHaveClass('[--number-extra:32px]');
    expect(screen.getByRole('list', { name: '넘버 목록' }).children).toHaveLength(12);
    expect(container.querySelector('audio')).toHaveAttribute('src', '/preview/numbers/audio/number-1');
    expect(generateMetadata().robots).toEqual({ index: false, follow: false });
    // 실제 곡 데이터에는 테스트 소리가 섞이지 않는다
    expect(NUMBER_SONGS.every((s) => s.clipUrl === null)).toBe(true);
  });

  it('배포 환경에서는 화면과 소리 모두 404 다', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => NumbersPreviewPage()).toThrow('NEXT_NOT_FOUND');
    expect(generateMetadata()).toEqual({});
    expect((await get('number-1')).status).toBe(404);
  });

  it('소리는 구간 요청에 답해 탐색할 수 있다', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const full = await get('number-1');
    expect(full.status).toBe(200);
    const size = Number(full.headers.get('content-length'));
    const part = await get('number-1', 'bytes=100-199');
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe(`bytes 100-199/${size}`);
    expect((await part.arrayBuffer()).byteLength).toBe(100);
    expect((await get('number-1', 'bytes=-50')).headers.get('content-range')).toBe(`bytes ${size - 50}-${size - 1}/${size}`);
    expect((await get('number-1', `bytes=${size}-`)).status).toBe(416);
    expect((await get('없는곡')).status).toBe(404);
  });
});
