import { beforeEach, describe, it, expect } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LetterCarousel } from './LetterCarousel';
import type { AboutLetter } from '@/content/types';

const letter = (n: number, over: Partial<AboutLetter> = {}): AboutLetter => ({
  id: `l${n}`,
  section: 'greeting',
  imageUrl: `/images/letter-${n}.webp`,
  caption: `편지 ${n}장`,
  sortOrder: n,
  ...over,
});

describe('LetterCarousel', () => {
  it('explains the gap instead of rendering a broken frame when nothing is registered', () => {
    render(<LetterCarousel letters={[]} label="대표의 인사말" />);
    expect(screen.getByText(/이미지가 아직 등록되지 않았습니다/)).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('skips rows whose image was never uploaded', () => {
    render(<LetterCarousel letters={[letter(1, { imageUrl: null })]} label="대표의 인사말" />);
    expect(screen.getByText(/이미지가 아직 등록되지 않았습니다/)).toBeInTheDocument();
  });

  it('takes the page count from the number of registered images, not a fixed 5', () => {
    render(<LetterCarousel letters={[letter(1), letter(2)]} label="대표의 인사말" />);
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
  });

  it('hides the pager for a single image', () => {
    render(<LetterCarousel letters={[letter(1)]} label="대표의 인사말" />);
    expect(screen.getByRole('img')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '다음 장' })).not.toBeInTheDocument();
  });

  it('uses the caption as alt text since the image replaces body copy', () => {
    render(<LetterCarousel letters={[letter(1), letter(2)]} label="대표의 인사말" />);
    expect(screen.getByRole('img', { name: '편지 1장' })).toBeInTheDocument();
  });

  it('falls back to a positional alt when the caption is blank', () => {
    render(
      <LetterCarousel letters={[letter(1, { caption: '' }), letter(2)]} label="대표의 인사말" />,
    );
    expect(screen.getByRole('img', { name: '대표의 인사말 1번째 장' })).toBeInTheDocument();
  });

  it('moves forward and wraps around at the end', async () => {
    const user = userEvent.setup();
    render(<LetterCarousel letters={[letter(1), letter(2), letter(3)]} label="대표의 인사말" />);
    await user.click(screen.getByRole('button', { name: '다음 장' }));
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '다음 장' }));
    await user.click(screen.getByRole('button', { name: '다음 장' }));
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
  });

  it('줄인 그림을 받고, 지금 장을 다 받은 뒤에 다음 한 장만 미리 받는다', async () => {
    const user = userEvent.setup();
    const { container } = render(<LetterCarousel letters={[letter(1), letter(2), letter(3)]} label="편지" />);
    const imgs = () => [...container.querySelectorAll('figure img')] as HTMLImageElement[];
    expect(imgs()).toHaveLength(1);
    expect(imgs()[0].srcset).toContain('/_next/image?url=%2Fimages%2Fletter-1.webp');
    fireEvent.load(imgs()[0]);
    await waitFor(() => expect(imgs().map((i) => i.hidden)).toEqual([false, true]));
    expect(imgs()[1].srcset).toContain('letter-2.webp');
    // 미리 받은 요소를 그대로 보여준다. 새로 만들면 다시 기다린다.
    const next = imgs()[1];
    await user.click(screen.getByRole('button', { name: '다음 장' }));
    expect(imgs()[1]).toBe(next);
    expect(imgs().map((i) => i.hidden)).toEqual([true, false]);
    expect(screen.getByRole('img', { name: '편지 2장' })).toBe(next);
  });

  it('그림 위에서 밀어도 장은 그대로고, 페이지 넘김을 막지 않는다', () => {
    const { container } = render(<LetterCarousel letters={[letter(1), letter(2)]} label="편지" />);
    const img = screen.getByRole('img');
    fireEvent.touchStart(img, { touches: [{ clientX: 300, clientY: 400 }] });
    fireEvent.touchEnd(img, { changedTouches: [{ clientX: 100, clientY: 400 }] });
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(container.querySelector('figure')!.closest('[data-swipe-ignore]')).toBeNull();
  });

  it('사이트 밖 그림은 원본 주소 그대로 쓴다', () => {
    render(<LetterCarousel letters={[letter(1, { imageUrl: 'https://example.com/a.webp' })]} label="편지" />);
    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://example.com/a.webp');
  });

  it('좌우 버튼은 이미지 위가 아니라 아래 장수 줄에 있다', () => {
    // 이미지 위에 겹치면 손글씨를 가린다(12/21 실화면 QA).
    const { container } = render(<LetterCarousel letters={[letter(1), letter(2)]} label="편지" />);
    const row = container.querySelector('figcaption')!;
    for (const name of ['이전 장', '다음 장', '크게 보기']) {
      const b = screen.getByRole('button', { name });
      expect(row).toContainElement(b);
      expect(b).toHaveClass('tap-target');
      expect(b).not.toHaveClass('absolute');
    }
  });

  describe('원본 확대', () => {
    // jsdom 에는 showModal·close 가 없어 open 속성만 바꾸는 최소 구현을 얹는다.
    beforeEach(() => {
      HTMLDialogElement.prototype.showModal = function () { this.open = true; };
      HTMLDialogElement.prototype.close = function () { this.open = false; };
    });

    it('버튼으로 지금 보고 있는 장을 열고 닫는다', async () => {
      const user = userEvent.setup();
      render(<LetterCarousel letters={[letter(1), letter(2)]} label="편지" />);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: '다음 장' }));
      screen.getByRole('button', { name: '크게 보기' }).focus();
      await user.keyboard('{Enter}');
      const dialog = screen.getByRole('dialog', { name: '편지 원본 이미지' });
      expect(within(dialog).getByRole('img')).toHaveAttribute('src', '/images/letter-2.webp');
      // 열자마자 방향키로 스크롤할 수 있어야 한다
      expect(within(dialog).getByRole('group')).toHaveFocus();
      await user.click(within(dialog).getByRole('button', { name: '닫기' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('이미지를 눌러도 열리고, 확대한 그림 바깥을 누르면 닫힌다', async () => {
      const user = userEvent.setup();
      render(<LetterCarousel letters={[letter(1)]} label="편지" />);
      await user.click(screen.getByRole('img'));
      const dialog = screen.getByRole('dialog');
      await user.click(within(dialog).getByRole('img'));
      expect(dialog).toHaveAttribute('open');
      await user.click(dialog);
      expect(dialog).not.toHaveAttribute('open');
    });

    it('확대한 그림을 미는 손짓은 장을 넘기지 않는다', () => {
      const { container } = render(<LetterCarousel letters={[letter(1), letter(2)]} label="편지" />);
      const dialog = container.querySelector('dialog')!;
      expect(container.querySelector('figure')).not.toContainElement(dialog);
      expect(dialog).toHaveAttribute('data-swipe-ignore');
    });
  });

  it('fitViewport 면 폭을 화면 높이에 맞춰 줄이고 오른쪽 위에 붙인다', () => {
    const { container, rerender } = render(<LetterCarousel letters={[letter(1)]} label="편지" fitViewport />);
    const figure = container.querySelector('figure')!;
    expect(figure).toHaveClass('xl:ml-auto', 'xl:w-[var(--fit-w)]');
    expect(figure.style.getPropertyValue('--fit-w')).toContain('100dvh');
    // 자르지 않는다. 비율이 다른 그림이 올라와도 전체가 보여야 한다
    expect(screen.getByRole('img')).toHaveClass('object-contain', 'xl:object-right-top');
    rerender(<LetterCarousel letters={[letter(1)]} label="편지" />);
    expect(figure.style.getPropertyValue('--fit-w')).toBe('');
  });

  it('이미지가 없다가 생기거나 전부 사라져도 깨지지 않는다', () => {
    // 관리자 미리보기에서 첫 장을 올리거나 마지막 장을 지울 때 실제로 일어나는 전환이다.
    // 훅이 빈 상태의 조기 반환보다 아래에 있으면 여기서 렌더 오류가 난다.
    const { rerender } = render(<LetterCarousel letters={[]} label="편지" />);
    rerender(<LetterCarousel letters={[letter(1), letter(2)]} label="편지" />);
    expect(screen.getByRole('img', { name: '편지 1장' })).toBeInTheDocument();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    rerender(<LetterCarousel letters={[]} label="편지" />);
    expect(screen.getByText(/이미지가 아직 등록되지 않았습니다/)).toBeInTheDocument();
  });

  it('wraps around backwards from the first page', async () => {
    const user = userEvent.setup();
    render(<LetterCarousel letters={[letter(1), letter(2), letter(3)]} label="대표의 인사말" />);
    await user.click(screen.getByRole('button', { name: '이전 장' }));
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
  });
});
