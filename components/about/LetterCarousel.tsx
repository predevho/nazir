'use client';
import { useRef, useState } from 'react';
import Image from 'next/image';
import type { AboutLetter } from '@/content/types';
import { Chevron } from '@/components/ui/Chevron';

/**
 * 시안 `Frame 35`: 편지 이미지 634×846, 아래에 `‹ 1 / N ›` 페이저와 원본 확대 버튼.
 * 대표의 인사말·Praysound 소개는 텍스트가 아니라 이미지로 넘겨 보는 구조다
 * (요구사항 명세서 14~16행 "이미지 형태로 표시", 18~19행 "좌우 슬라이드").
 *
 * 장수는 고정이 아니라 등록된 이미지 개수다. 시안의 `1 / 5`는 디자이너가
 * "몇 장이 될지 미지수라 일단 적어둔" 값이고, 운영진이 관리자 페이지에서
 * 넣고 빼는 만큼 페이저가 따라간다.
 *
 * 그림을 옆으로 밀면 다른 곳과 똑같이 페이지가 넘어간다. 그림 장은 아래 버튼으로만 넘긴다.
 * 예전에는 그림 위에서 밀면 그림만 넘어가, 화면을 거의 채우는 모바일에서 페이지를 넘길 수 없었다.
 *
 * ⚠️ 이미지가 본문을 대신하므로 검색·복사·스크린리더가 닿지 않는다.
 * 좌측 컬럼의 본문 텍스트가 그 대체 수단이고, 각 이미지에는 caption을 alt로 넣는다
 * — docs/figma-spec-review.md 6-2.
 */
export function LetterCarousel({
  letters,
  label,
  aspect = '634/846',
  fitViewport = false,
}: {
  letters: AboutLetter[];
  label: string;
  /** 화면마다 그림의 성격이 달라 틀도 다르다 — content/about.ts 의 letterAspect. */
  aspect?: string;
  /** xl 이상에서 이미지가 첫 화면 안에 전부 들어오도록 줄이고 오른쪽 위에 붙인다. */
  fitViewport?: boolean;
}) {
  const [index, setIndex] = useState(0);
  /** 다 받은 그림. 지금 장이 끝난 뒤에 다음 장을 미리 받는 데 쓴다. */
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set());
  const dialog = useRef<HTMLDialogElement>(null);
  const zoomArea = useRef<HTMLDivElement>(null);
  const slides = letters.filter((l) => l.imageUrl);

  /*
    높이가 아니라 폭을 제한해야 비율이 유지된다. 화면 높이에서 빼는 값(--fit-off)은
    이미지 시작 위치 + 아래 조작 줄 40 + 숨 쉴 자리 12 이고, 시작 위치를 아는 페이지가 정한다.
    아주 낮은 창에서 글자를 못 읽을 만큼 작아지지 않도록 폭 280px 은 지킨다.
  */
  const [w, h] = aspect.split('/').map(Number);
  const fitClass = fitViewport ? 'xl:ml-auto xl:w-[var(--fit-w)]' : '';
  const fitStyle = fitViewport
    ? ({ '--fit-w': `min(100%, 634px, max(280px, calc((100dvh - var(--fit-off, 172px)) * ${w / h})))` } as React.CSSProperties)
    : undefined;

  if (slides.length === 0) {
    return (
      <div
        className={`flex w-full items-center justify-center border border-ds-key2/25 bg-ds-panel px-6 text-center ${fitClass}`}
        style={{ ...fitStyle, aspectRatio: aspect.replace('/', ' / ') }}
      >
        <p className="font-heir text-[15px] leading-[2] text-ds-text/50">
          {label} 이미지가 아직 등록되지 않았습니다.
          <br />
          관리자 페이지에서 추가할 수 있습니다.
        </p>
      </div>
    );
  }

  const total = slides.length;
  const at = Math.min(index, total - 1);
  const current = slides[at];
  // 한 번 받은 장은 그대로 두어 되돌아갈 때 다시 받지 않는다.
  const mounted = slides.filter(
    (s, i) => i === at || loaded.has(s.id) || (loaded.has(current.id) && i === (at + 1) % total),
  );
  const go = (delta: number) => setIndex((i) => (i + delta + total) % total);

  const alt = current.caption || `${label} ${index + 1}번째 장`;
  function zoom() {
    dialog.current?.showModal();
    // 초점이 고정된 닫기 버튼에 있으면 방향키로 그림을 움직일 수 없다.
    const area = zoomArea.current;
    if (!area) return;
    area.focus();
    area.scrollTop = 0;
    area.scrollLeft = 0;
  }

  /** 좌우 버튼은 이미지 위가 아니라 아래 줄에 둔다. 위에 겹치면 손글씨를 가린다. */
  const arrow =
    'tap-target flex h-8 w-8 items-center justify-center rounded-full border border-ds-key2/50 text-[16px] leading-none text-ds-key2 transition-colors hover:bg-ds-key2 hover:text-ds-key1';

  return (
    <>
      <figure
        className={`m-0 ${fitClass}`}
        style={fitStyle}
      >
        {/*
          object-contain 이다. cover 로 두면 틀과 비율이 다른 그림이 잘린다 —
          운영진이 관리자 페이지에서 아무 그림이나 올릴 수 있으므로, 잘라내는 대신
          남는 자리를 패널색으로 두는 편이 안전하다. 비율이 맞으면 여백은 생기지 않는다.

          이미지를 눌러도 확대되지만 마우스·터치용 지름길이다. 키보드와 스크린리더는
          아래 줄의 `크게 보기` 버튼을 쓴다.
        */}
        {/*
          화면 폭에 맞춰 줄인 그림을 받는다. 손글씨를 읽을 원본은 `크게 보기`에서만 받는다.
          지금 장을 다 받으면 다음 장을 숨긴 채 미리 받아, 넘겼을 때 기다리지 않게 한다.
          사이트 밖 주소는 최적화 허용 목록이 필요하므로 원본 그대로 쓴다.
        */}
        {mounted.map((s) => {
          const shown = s.id === current.id;
          return (
            <Image
              key={s.id}
              src={s.imageUrl ?? ''}
              alt={shown ? alt : ''}
              hidden={!shown}
              width={w}
              height={h}
              sizes="(min-width: 682px) 634px, calc(100vw - 48px)"
              unoptimized={!s.imageUrl?.startsWith('/')}
              loading="eager"
              fetchPriority={shown ? 'high' : 'low'}
              onLoad={() => setLoaded((prev) => (prev.has(s.id) ? prev : new Set(prev).add(s.id)))}
              onClick={zoom}
              className={`w-full cursor-zoom-in rounded-lg bg-ds-panel object-contain ${fitViewport ? 'xl:object-right-top' : ''}`}
              style={{ aspectRatio: aspect.replace('/', ' / ') }}
            />
          );
        })}

        <figcaption className="mt-2 flex h-8 items-center justify-between font-heir text-[15px] leading-none text-ds-text">
          {total > 1 ? (
            <span className="flex items-center gap-4">
              <button type="button" onClick={() => go(-1)} aria-label="이전 장" className={arrow}>
                <Chevron dir="left" />
              </button>
              <span aria-live="polite">
                {index + 1} / {total}
              </span>
              <button type="button" onClick={() => go(1)} aria-label="다음 장" className={arrow}>
                <Chevron dir="right" />
              </button>
            </span>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={zoom}
            aria-haspopup="dialog"
            className="tap-target h-8 rounded-full border border-ds-key2/50 px-3 text-[13px] leading-none text-ds-key2 transition-colors hover:bg-ds-key2 hover:text-ds-key1"
          >
            크게 보기
          </button>
        </figcaption>
      </figure>

      {/*
        원본 확대. 화면에 맞춰 줄이지 않고 원본 픽셀 크기로 띄워 스크롤해서 읽는다.
        휴대폰에서는 화면 폭의 2.2배까지만 키운다 — 그 이상은 한 줄을 읽는 데 너무 많이 밀어야 한다.
        native dialog 라 Esc 닫기, 초점 가두기, 닫은 뒤 초점 복귀를 브라우저가 맡는다.
        figure 밖에 두어야 확대한 그림을 미는 손짓이 장 넘김으로 이어지지 않는다.
      */}
      <dialog
        ref={dialog}
        aria-label={`${label} 원본 이미지`}
        data-swipe-ignore
        // 그림이 아닌 바깥을 누르면 닫는다.
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest('img')) dialog.current?.close();
        }}
        className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 bg-black/90 p-0"
      >
        <button
          type="button"
          className="fixed right-4 top-4 z-10 h-11 rounded-full border border-ds-key2 bg-ds-bg px-5 font-heir text-[15px] leading-none text-ds-key2"
        >
          닫기
        </button>
        <div
          ref={zoomArea}
          tabIndex={0}
          role="group"
          aria-label="확대한 이미지, 방향키로 이동"
          className="h-full w-full overflow-auto overscroll-contain focus-visible:-outline-offset-2"
        >
          <div className="flex min-h-full w-fit min-w-full p-4 pt-20">
            <img
              src={current.imageUrl ?? ''}
              alt={alt}
              loading="lazy"
              className="m-auto block h-auto w-auto max-w-[220vw] shrink-0 md:max-w-[calc(100vw-2rem)]"
            />
          </div>
        </div>
      </dialog>
    </>
  );
}
