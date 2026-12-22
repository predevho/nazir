import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import JoinSectionPage from './page';
import { content } from '@/content/data';
import { JOIN_SECTIONS } from '@/content/join';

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
  it('renders 01 후원과 함께하기 with the form link and account number', async () => {
    await show('support');
    expect(screen.getByRole('heading', { level: 1, name: '후원과 함께하기' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '후원 신청서 작성하기' })).toHaveAttribute(
      'href',
      'https://forms.gle/dtEFEf2E1ArqGEwH6',
    );
    expect(screen.getByText('3333-23-3584437')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '계좌번호 복사' })).toBeInTheDocument();
  });

  it('renders 04 기도로 함께하기 with the six prayers numbered', async () => {
    await show('prayer');
    expect(screen.getByRole('heading', { level: 1, name: '기도로 함께하기' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '기도 제목' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(6 + 4); // 기도 6 + 도트 4
    expect(screen.getByText('01')).toBeInTheDocument();
    expect(screen.getByText('06')).toBeInTheDocument();
  });

  it('cites 전도서 4:12, not the 4:22 typo in the design', async () => {
    await show('support');
    expect(screen.getByText('전도서 4:12')).toBeInTheDocument();
  });

  it('marks the current dot on each sub page', async () => {
    await show('prayer');
    expect(screen.getByRole('link', { name: '04 기도로 함께하기' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('이동 버튼은 네 장 모두 제목 바로 다음에 있다 — 본문 길이에 밀리지 않는다', async () => {
    for (const slug of JOIN_SECTIONS.map((s) => s.slug)) {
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

  it('splits the timeline into 완료 and 진행 중·예정 cards', async () => {
    await show('schedule');
    expect(screen.getByRole('heading', { name: /지나온 이야기/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /앞으로 걸어갈 이야기/ })).toBeInTheDocument();
  });

  it('previews five per card and offers the rest behind 더보기', async () => {
    await show('schedule');
    const done = content.timeline.filter((t) => t.status === '완료').length;
    const rest = content.timeline.length - done;
    expect(screen.getByRole('button', { name: `⌄ 외 ${done - 5}개의 기록 더보기` })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `⌄ 외 ${rest - 5}개의 기록 더보기` })).toBeInTheDocument();
  });

  it('shows the budget total and item names without amounts', async () => {
    await show('budget');
    expect(
      screen.getByRole('heading', { level: 2, name: `총 제작 예산 : ${content.site.budgetTotal}` }),
    ).toBeInTheDocument();
    // 통화 기호와 숫자가 한 덩어리여야 줄이 바뀔 때 갈라지지 않는다
    expect(screen.getByText(content.site.budgetTotal)).toBeInTheDocument();
    expect(screen.getByText('기획 및 홍보')).toBeInTheDocument();
    expect(screen.getByText('예비비')).toBeInTheDocument();
    expect(screen.queryByText('미공개')).not.toBeInTheDocument();
  });

  it('keeps the budget list at two columns and gives every row but the first a divider', async () => {
    // 예전에는 sm 미만에서 1열로 떨어뜨리면서도 구분선은 2열 기준(i >= 2)으로 그렸다.
    // 그 결과 모바일에서는 3번째 항목 앞에만 선이 생겼다.
    const { container } = await show('budget');
    const list = [...container.querySelectorAll('ul')].find((u) => u.children.length === 8)!;
    expect(list.className).toContain('grid-cols-2');
    expect(list.className).not.toContain('sm:grid-cols');

    const cells = [...list.children];
    // 첫 줄(0·1)만 윗선이 없고 나머지는 모두 있다
    expect(cells.filter((c) => c.className.includes('border-t-')).length).toBe(cells.length - 2);
    expect(cells[0].className).not.toContain('border-t-');
    expect(cells[1].className).not.toContain('border-t-');
    // 왼쪽 칸에만 세로선. 마지막 칸이 왼쪽에 홀로 남으면 갈 곳 없는 선이라 빼야 한다
    expect(cells[0].className).toContain('border-r-');
    expect(cells[1].className).not.toContain('border-r-');
    expect(cells[cells.length - 1].className).not.toContain('border-r-');
  });

  it('후원 → 제작 과정 → 제작 예산 → 기도 순서로 넘어간다', async () => {
    expect(JOIN_SECTIONS.map((s) => `${s.no} ${s.title}`)).toEqual([
      '01 후원과 함께하기',
      '02 제작 과정',
      '03 제작 예산',
      '04 기도로 함께하기',
    ]);
    await show('schedule');
    expect(screen.getByRole('link', { name: '이전: 01 후원과 함께하기' })).toHaveAttribute('href', '/join/support');
    expect(screen.getByRole('link', { name: '다음: 03 제작 예산' })).toHaveAttribute('href', '/join/budget');
  });

  it('제작 과정·예산은 옮기기 전의 소개 문구를 쓰고 성구는 넣지 않는다', async () => {
    const { container, unmount } = await show('schedule');
    expect(container.querySelector('header .font-desc')!.textContent).toContain(content.site.processIntro.slice(0, 12));
    expect(container.querySelector('blockquote')).toBeNull();
    unmount();
    await show('budget');
    expect(document.querySelector('blockquote')).toBeNull();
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
