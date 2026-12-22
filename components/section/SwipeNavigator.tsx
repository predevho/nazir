'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { readSwipe, type Neighbors } from '@/lib/sectionNav';
import { SwipeHint } from './SwipeHint';

/**
 * 손가락으로 좌우로 밀어 이전·다음 세부 페이지로 넘긴다
 * (요구사항 명세서 8행 "좌우 슬라이드 방식으로 이동").
 *
 * 미는 동안 본문이 손가락을 따라오고, 놓으면 마저 밀려 나가거나 제자리로 돌아온다.
 * 새 페이지는 반대쪽에서 밀려 들어온다 — 넘긴 방향은 모듈 변수로 다음 화면에 전한다.
 * 클라이언트 이동이라 모듈이 살아 있어서 넘어간다.
 *
 * 도트와 화살표가 있는 상태에서 얹는 보조 수단이다. 스와이프만으로 접근해야 하는
 * 기능은 없으므로 마우스·키보드 사용자에게 잃는 것이 없다.
 *
 * 세로 스크롤을 가로채지 않으려고, 첫 몇 px 으로 가로·세로 중 어느 쪽 제스처인지
 * 먼저 정하고 가로일 때만 따라간다. 확대한 편지처럼 손가락으로 훑어보는 영역은
 * `data-swipe-ignore` 로 빠진다.
 */

/** 방금 넘긴 방향. 다음 화면이 어느 쪽에서 들어와야 하는지 알려준다. */
let cameFrom: 'prev' | 'next' | null = null;

/**
 * 안내를 이미 보여준 묶음(`/about`, `/join`, `/people`). 묶음에 들어올 때마다 한 번 띄우고,
 * 그 안에서 장을 넘기는 동안에는 되풀이하지 않는다. 묶음을 벗어나면 비운다.
 */
let guided: string | null = null;

const HINT_MS = 6000;
const DRAG_START_PX = 8;
const ENTER_MS = 260;
const SETTLE_MS = 200;
const LEAVE_MAX_MS = 4000;
const EASE = 'cubic-bezier(.22,.61,.36,1)';

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function SwipeNavigator({
  neighbors,
  children,
}: {
  neighbors: Neighbors;
  children: React.ReactNode;
}) {
  const router = useRouter();
  // 함께하는 사람들은 주소의 ?tab= 만 바뀌어 pathname 으로는 장이 바뀐 것을 알 수 없다.
  const place = `${neighbors.prev?.href}|${neighbors.next?.href}`;
  const box = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const axis = useRef<'undecided' | 'x' | 'y'>('undecided');
  /** 확대한 편지처럼 훑어보는 영역에서 시작한 손짓. 페이지는 두고 안내만 치운다. */
  const inner = useRef(false);
  /** 밀려 나간 본문. 새 장이 늦게 와도 옛 장이 되돌아와 보이지 않게 붙들어 둔다. */
  const leaving = useRef<Animation | undefined>(undefined);
  const [hint, setHint] = useState(false);

  /** 들어올 때 반대쪽에서 밀려 들어온다. */
  useEffect(() => {
    leaving.current?.cancel();
    leaving.current = undefined;
    const node = box.current;
    const from = cameFrom;
    cameFrom = null;
    if (!node || !from || prefersReducedMotion()) return;
    node.animate?.(
      [
        { transform: `translateX(${from === 'next' ? 100 : -100}%)`, opacity: 0.5 },
        { transform: 'translateX(0)', opacity: 1 },
      ],
      { duration: ENTER_MS, easing: EASE },
    );
  }, [place]);

  // `/about/work` → `/about`, `/people?tab=배우` → `/people`
  const section = (neighbors.next ?? neighbors.prev)?.href.replace(/(\?.*|\/[^/?]+)$/, '');

  /** 손가락 기기에서 묶음에 들어올 때마다 안내를 띄운다. */
  useEffect(() => {
    if (!section) return;
    if (typeof matchMedia !== 'function' || !matchMedia('(pointer: coarse)').matches) return;
    if (guided !== section) {
      guided = section;
      setHint(true);
    }
    return () => {
      // 정리되는 시점의 주소는 이미 옮겨 간 곳이다.
      if (!`${window.location.pathname}/`.startsWith(`${section}/`)) guided = null;
    };
  }, [section]);

  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(false), HINT_MS);
    return () => clearTimeout(timer);
  }, [hint]);

  function shift(px: number) {
    if (box.current) box.current.style.transform = px ? `translateX(${px}px)` : '';
  }

  function onTouchStart(e: React.TouchEvent) {
    inner.current = Boolean((e.target as HTMLElement).closest?.('[data-swipe-ignore]'));
    const t = e.touches[0];
    start.current = { x: t.clientX, y: t.clientY };
    axis.current = 'undecided';
  }

  function onTouchMove(e: React.TouchEvent) {
    const from = start.current;
    if (!from) return;
    const t = e.touches[0];
    const dx = t.clientX - from.x;
    const dy = t.clientY - from.y;

    if (axis.current === 'undecided') {
      if (Math.abs(dx) < DRAG_START_PX && Math.abs(dy) < DRAG_START_PX) return;
      // 세로가 조금이라도 우세하면 스크롤에 양보한다. 한번 정하면 이 제스처 동안 바뀌지 않는다.
      axis.current = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (axis.current === 'x') setHint(false);
    }
    if (axis.current !== 'x' || inner.current) return;

    // 넘어갈 곳이 없는 쪽으로 밀면 저항을 준다 — 끝이라는 것이 손끝으로 전해진다.
    const hasTarget = dx < 0 ? neighbors.next : neighbors.prev;
    shift(hasTarget ? dx : dx * 0.25);
  }

  function onTouchEnd(e: React.TouchEvent) {
    const from = start.current;
    start.current = null;
    const wasHorizontal = axis.current === 'x';
    axis.current = 'undecided';
    if (!from || !wasHorizontal || inner.current) return;

    const t = e.changedTouches[0];
    const dx = t.clientX - from.x;
    const dir = readSwipe(dx, t.clientY - from.y);
    const target = dir === 'next' ? neighbors.next : dir === 'prev' ? neighbors.prev : undefined;
    const node = box.current;

    if (!target || !dir) {
      // 제자리로 되돌린다.
      shift(0);
      node?.animate?.([{ transform: `translateX(${dx}px)` }, { transform: 'translateX(0)' }], {
        duration: SETTLE_MS,
        easing: EASE,
      });
      return;
    }

    cameFrom = dir;
    shift(0);
    if (node && !prefersReducedMotion()) {
      const out = dir === 'next' ? -node.offsetWidth : node.offsetWidth;
      const leave = node.animate?.(
        [
          { transform: `translateX(${dx}px)`, opacity: 1 },
          { transform: `translateX(${out}px)`, opacity: 0.5 },
        ],
        { duration: SETTLE_MS, easing: 'ease-out', fill: 'forwards' },
      );
      leaving.current = leave;
      // 이동이 실패해도 빈 화면으로 남지 않는다.
      setTimeout(() => leave?.cancel(), LEAVE_MAX_MS);
    }
    router.push(target.href);
  }

  return (
    // 가로로 미는 손짓은 브라우저에 넘기지 않는다. 넘기면 오른쪽으로 밀 때 브라우저의 뒤로 가기가 먼저 걸린다.
    <div
      className="touch-pan-y touch-pinch-zoom"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <div ref={box}>{children}</div>
      {/* 밀리는 본문 밖에 둔다. 안에 두면 본문이 움직일 때 화면 고정이 풀려 함께 밀린다. */}
      <SwipeHint visible={hint} back={!neighbors.next} onDismiss={() => setHint(false)} />
    </div>
  );
}
