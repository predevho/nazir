import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { SwipeNavigator } from './SwipeNavigator';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

const neighbors = {
  prev: { href: '/about/greeting', label: '01 대표의 인사말' },
  next: { href: '/about/work', label: '03 작품 소개' },
};

/** matchMedia 를 손가락 기기 / 마우스 기기로 바꿔 끼운다. */
function setDevice({ coarse, reduced = false }: { coarse: boolean; reduced?: boolean }) {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('pointer: coarse') ? coarse : q.includes('reduce') ? reduced : false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  }));
}

const touch = (x: number, y: number) => ({ touches: [{ clientX: x, clientY: y }] });
const endTouch = (x: number, y: number) => ({ changedTouches: [{ clientX: x, clientY: y }] });

function drag(el: HTMLElement, from: [number, number], to: [number, number]) {
  fireEvent.touchStart(el, touch(...from));
  fireEvent.touchMove(el, touch(...to));
  fireEvent.touchEnd(el, endTouch(...to));
}

beforeEach(() => {
  push.mockClear();
  history.replaceState(null, '', '/');
  setDevice({ coarse: true });
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const view = (n = neighbors) =>
  render(
    <SwipeNavigator neighbors={n}>
      <p>본문</p>
      <div data-swipe-ignore>
        <span>편지</span>
      </div>
    </SwipeNavigator>,
  ).container.firstElementChild!.firstElementChild as HTMLElement;

describe('SwipeNavigator — 손가락을 따라가는 이동', () => {
  it('미는 동안 본문이 손가락만큼 따라온다', () => {
    const box = view();
    fireEvent.touchStart(box, touch(300, 400));
    fireEvent.touchMove(box, touch(220, 404));
    expect(box.style.transform).toBe('translateX(-80px)');
  });

  it('넘어갈 곳이 없는 쪽으로는 저항을 주어 조금만 밀린다', () => {
    // 첫 장에서 오른쪽(이전)으로 미는 상황
    const box = view({ next: neighbors.next });
    fireEvent.touchStart(box, touch(100, 400));
    fireEvent.touchMove(box, touch(180, 402));
    expect(box.style.transform).toBe('translateX(20px)'); // 80 * 0.25
  });

  it('세로가 우세하면 아예 따라오지 않는다 — 스크롤을 빼앗지 않는다', () => {
    const box = view();
    fireEvent.touchStart(box, touch(300, 400));
    fireEvent.touchMove(box, touch(280, 500));
    expect(box.style.transform).toBe('');
    fireEvent.touchEnd(box, endTouch(280, 500));
    expect(push).not.toHaveBeenCalled();
  });

  it('충분히 밀면 다음 장으로 넘어가고 인라인 위치는 지워진다', () => {
    const box = view();
    drag(box, [300, 400], [150, 405]);
    expect(push).toHaveBeenCalledWith('/about/work');
    expect(box.style.transform).toBe('');
  });

  it('덜 밀면 제자리로 돌아오고 이동하지 않는다', () => {
    const box = view();
    drag(box, [300, 400], [270, 402]);
    expect(push).not.toHaveBeenCalled();
    expect(box.style.transform).toBe('');
  });

  it('확대한 편지처럼 훑어보는 영역에서 시작한 제스처는 무시한다', () => {
    const box = view();
    const letter = screen.getByText('편지');
    fireEvent.touchStart(letter, touch(300, 400));
    fireEvent.touchMove(letter, touch(150, 405));
    fireEvent.touchEnd(letter, endTouch(150, 405));
    expect(push).not.toHaveBeenCalled();
    expect(box.style.transform).toBe('');
  });
});

describe('SwipeNavigator — 옆으로 밀기 안내', () => {
  const hint = () => screen.getByText('옆으로 밀어서 넘겨 보세요').closest('div');
  const shown = () => hint()?.getAttribute('aria-hidden') === 'false';
  const at = (path: string) => history.replaceState(null, '', path);

  it('손가락 기기에서 들어오면 뜨고, 마우스 기기에는 뜨지 않는다', () => {
    view();
    expect(shown()).toBe(true);
    cleanup();
    setDevice({ coarse: false });
    view();
    expect(shown()).toBe(false);
  });

  it('묶음 안에서 장을 넘기는 동안은 다시 띄우지 않고, 나갔다 들어오면 다시 띄운다', () => {
    at('/about/praysound');
    view();
    expect(shown()).toBe(true);
    at('/about/work');
    cleanup();
    view();
    expect(shown()).toBe(false);
    at('/people');
    cleanup();
    at('/about/work');
    view();
    expect(shown()).toBe(true);
  });

  it('다른 묶음으로 바로 옮겨도 띄운다', () => {
    at('/about/praysound');
    view();
    at('/join/schedule');
    cleanup();
    view({ prev: { href: '/join/support', label: '01' }, next: { href: '/join/budget', label: '03' } });
    expect(shown()).toBe(true);
  });

  it('주소의 tab 으로 나뉜 화면도 한 묶음이다. 개인 페이지에 다녀와도 되풀이하지 않는다', () => {
    const tabs = { prev: { href: '/people?tab=a', label: 'a' }, next: { href: '/people?tab=c', label: 'c' } };
    at('/people?tab=b');
    view(tabs);
    expect(shown()).toBe(true);
    at('/people/g0m0');
    cleanup();
    view(tabs);
    expect(shown()).toBe(false);
    at('/numbers');
    cleanup();
    view(tabs);
    expect(shown()).toBe(true);
  });

  it('방향에 맞게 안내한다. 마지막 장에서는 이전 장을 알려준다', () => {
    view();
    expect(screen.getByText('왼쪽으로 밀면 다음 화면')).toBeInTheDocument();
    cleanup();
    view({ prev: neighbors.prev } as typeof neighbors);
    expect(shown()).toBe(true);
    expect(screen.getByText('오른쪽으로 밀면 이전 화면')).toBeInTheDocument();
  });

  it('옆으로 밀면 사라진다. 확대한 편지를 훑어도 같고, 위아래로 훑을 때는 남는다', () => {
    const box = view();
    drag(box, [300, 400], [295, 200]);
    expect(shown()).toBe(true);
    drag(screen.getByText('편지'), [300, 400], [150, 405]);
    expect(shown()).toBe(false);
    expect(push).not.toHaveBeenCalled();
  });

  it('안내 위에서 밀어도 다음 장으로 넘어간다', () => {
    view();
    drag(screen.getByText('옆으로 밀어서 넘겨 보세요'), [300, 700], [150, 705]);
    expect(push).toHaveBeenCalledWith('/about/work');
  });

  it('눌러서 치울 수 있고, 가만히 두면 6초 뒤 사라진다', () => {
    view();
    fireEvent.click(screen.getByText('옆으로 밀어서 넘겨 보세요'));
    expect(shown()).toBe(false);
    cleanup();
    view();
    act(() => {
      vi.advanceTimersByTime(5900);
    });
    expect(shown()).toBe(true);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(shown()).toBe(false);
  });
});
