import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import AboutSectionPage from './page';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  // 스와이프 네비게이터가 쓴다. 이 테스트에서는 실제 이동을 검증하지 않는다.
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/',
}));

const show = async (slug: string) =>
  render(await AboutSectionPage({ params: Promise.resolve({ slug }) }));

describe('AboutSectionPage', () => {
  it('renders 01 대표의 인사말 with the greeting copy', async () => {
    await show('greeting');
    expect(screen.getByRole('heading', { level: 1, name: '대표의 인사말' })).toBeInTheDocument();
    expect(screen.getByText('01')).toBeInTheDocument();
  });

  it('renders 03 작품 소개 with 개요 · 로그라인 · 시놉시스 in the design order', async () => {
    await show('work');
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['작품 개요', '로그라인', '시놉시스']);
    // 왼쪽은 제목·이동 버튼·소개만 두고, 카드는 모두 오른쪽 칸에 있다
    expect(screen.getByRole('heading', { level: 1 }).closest('header')).not.toContainElement(
      screen.getByRole('heading', { level: 2, name: '작품 개요' }),
    );
    expect(screen.getByText(/평생의 목표였던 오디션에서 탈락/)).toBeInTheDocument();
  });

  it('does not repeat the logline in both columns on 03', async () => {
    await show('work');
    expect(screen.getAllByText(/버린 노래를 통해 하나님의 뜻과/)).toHaveLength(1);
  });

  it('renders all six characters on 04 작품 속 인물', async () => {
    await show('characters');
    expect(screen.getByRole('heading', { level: 1, name: '작품 속 인물' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '아론' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '라이' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(6);
  });

  it('shows a character photo only once one has been uploaded', async () => {
    await show('characters');
    // 시드는 전원 photoUrl null 이라 지금은 사진 없이 시안과 같은 모습이어야 한다
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('marks the current dot on each sub page', async () => {
    await show('praysound');
    expect(screen.getByRole('link', { name: '02 Praysound에 대하여' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('이동 버튼은 모든 장에서 제목 바로 다음에 있다', async () => {
    for (const slug of ['greeting', 'praysound', 'work', 'characters']) {
      const { unmount } = await show(slug);
      const nav = screen.getByRole('navigation', { name: '〈나지르〉에 대하여 세부 페이지' });
      expect(screen.getByRole('heading', { level: 1 }).nextElementSibling).toContainElement(nav);
      unmount();
    }
  });

  it('404s on an unknown slug', async () => {
    await expect(show('nope')).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('제목 아래 소개 문단만 고딕(font-desc)이고 제목은 빛의계승자다 — 클라이언트 확정', async () => {
    const { container } = await show('greeting');
    const intro = container.querySelector('header .font-desc');
    expect(intro).not.toBeNull();
    expect(intro).toHaveClass('font-extralight');
    expect(screen.getByRole('heading', { level: 1 })).toHaveClass('font-heir');
  });
});
