import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import PeoplePage, { metadata } from './page';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const render_ = async (tab?: string) =>
  render(await PeoplePage({ searchParams: Promise.resolve(tab ? { tab } : {}) }));

describe('PeoplePage', () => {
  it('카드만 밀리고 제목, 소개, 분류 탭은 제자리에 남는다', async () => {
    const { container } = await render_();
    const swipe = screen.getByRole('link', { name: /정은수/ }).closest('.touch-pan-y');
    expect(swipe).toBeInTheDocument();
    expect(swipe).not.toContainElement(screen.getByRole('heading'));
    expect(swipe).not.toContainElement(container.querySelector('.font-desc'));
    expect(swipe).not.toContainElement(screen.getByRole('navigation'));
  });

  it('renders the title and the four tabs in order', async () => {
    await render_();
    expect(screen.getByRole('heading', { name: '함께하는 사람들' })).toBeInTheDocument();
    const tabs = within(screen.getByRole('navigation', { name: '구성원 분류' })).getAllByRole('link');
    expect(tabs.map((a) => a.textContent)).toEqual(['헤더진', '팀장진', '스탭진', '배우']);
    expect(metadata.description).toContain('헤더진 · 팀장진 · 스탭진 · 배우');
  });

  it('팀장진 탭은 팀장 다섯 명을 기존 개인 페이지로 잇는다', async () => {
    await render_('팀장진');
    expect(screen.getByRole('link', { name: '팀장진' })).toHaveAttribute('aria-current', 'page');
    expect(within(screen.getAllByRole('list').at(-1)!).getAllByRole('link')).toHaveLength(5);
    expect(screen.getByRole('link', { name: /정은민/ })).toHaveAttribute('href', '/people/g0m2');
    expect(screen.queryByRole('link', { name: /이하은/ })).not.toBeInTheDocument();
  });

  it('defaults to 헤더진 and shows its members', async () => {
    await render_();
    expect(screen.getByRole('link', { name: '헤더진' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /정은수/ })).toHaveAttribute('href', '/people/g0m0');
  });

  it('switches the grid with the tab query', async () => {
    await render_('배우');
    expect(screen.getByRole('link', { name: '배우' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /정주은/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /권도원/ })).not.toBeInTheDocument();
  });

  it('falls back to the first tab for an unknown query', async () => {
    await render_('없는탭');
    expect(screen.getByRole('link', { name: '헤더진' })).toHaveAttribute('aria-current', 'page');
  });

  it('제목 아래 소개 문단은 고딕(font-desc)이다', async () => {
    const { container } = await render_();
    expect(container.querySelector('.font-desc')).toHaveClass('font-extralight');
  });
});
