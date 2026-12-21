import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import JoinSectionPage from './page';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  // 스와이프 네비게이터가 쓴다. 이 테스트에서는 실제 이동을 검증하지 않는다.
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/',
}));

const show = async (slug: string) =>
  render(await JoinSectionPage({ params: Promise.resolve({ slug }) }));

describe('JoinSectionPage', () => {
  it('renders 01 후원으로 함께하기 with the form link and account number', async () => {
    await show('support');
    expect(screen.getByRole('heading', { level: 1, name: '후원으로 함께하기' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '후원 신청서 작성하기' })).toHaveAttribute(
      'href',
      'https://forms.gle/dtEFEf2E1ArqGEwH6',
    );
    expect(screen.getByText('3333-23-3584437')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '계좌번호 복사' })).toBeInTheDocument();
  });

  it('renders 02 기도로 동참하기 with the six prayers numbered', async () => {
    await show('prayer');
    expect(screen.getByRole('heading', { level: 1, name: '기도로 동참하기' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '기도 제목' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(6 + 2); // 기도 6 + 도트 2
    expect(screen.getByText('01')).toBeInTheDocument();
    expect(screen.getByText('06')).toBeInTheDocument();
  });

  it('cites 전도서 4:12, not the 4:22 typo in the design', async () => {
    await show('support');
    expect(screen.getByText('전도서 4:12')).toBeInTheDocument();
  });

  it('marks the current dot on each sub page', async () => {
    await show('prayer');
    expect(screen.getByRole('link', { name: '02 기도로 동참하기' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('이동 버튼은 두 장 모두 제목 바로 다음에 있다 — 본문 길이에 밀리지 않는다', async () => {
    for (const slug of ['support', 'prayer']) {
      const { unmount } = await show(slug);
      const nav = screen.getByRole('navigation', { name: '후원과 기도 세부 페이지' });
      expect(screen.getByRole('heading', { level: 1 }).nextElementSibling).toContainElement(nav);
      unmount();
    }
  });

  it('소개·성구·안내는 단어 중간에서 끊지 않고, 계좌번호는 한 줄을 지킨다', async () => {
    const { container } = await show('support');
    expect(container.querySelector('header .font-desc')).toHaveClass('break-keep');
    expect(container.querySelector('blockquote p')).toHaveClass('break-keep');
    expect(screen.getByText('3333-23-3584437')).toHaveClass('whitespace-nowrap');
  });

  it('404s on an unknown slug', async () => {
    await expect(show('nope')).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('제목 아래 소개 문단만 고딕(font-desc)이고 성구 인용은 빛의계승자다', async () => {
    const { container } = await show('support');
    expect(container.querySelector('header .font-desc')).toHaveClass('font-extralight');
    expect(container.querySelector('blockquote p')).toHaveClass('font-heir');
    expect(container.querySelector('blockquote .font-desc')).toBeNull();
  });
});
