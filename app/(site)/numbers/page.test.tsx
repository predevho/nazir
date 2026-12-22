import { afterEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import NumbersPage from './page';

const { previewSongs } = vi.hoisted(() => ({ previewSongs: vi.fn() }));
vi.mock('@/lib/preview/previewSongs', () => ({ previewSongs }));
vi.mock('next/server', () => ({ connection: async () => {} }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('배포본의 넘버 소개는 로컬 음원을 찾지도 내보내지도 않는다', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubGlobal('fetch', async () => Response.json({ hearted: [] }));
  const { container } = render(await NumbersPage());
  expect(previewSongs).not.toHaveBeenCalled();
  expect(container.querySelector('audio')).toBeNull();
  expect(container.innerHTML).not.toContain('/preview/');
  expect(screen.getByRole('list', { name: '넘버 목록' }).children).toHaveLength(12);
  expect(await screen.findByRole('button', { name: '나지르 선서 하트' })).toBeInTheDocument();
});
