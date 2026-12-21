import Link from 'next/link';
import { getNeighbors, type SectionItem } from '@/lib/sectionNav';
import { Chevron } from '@/components/ui/Chevron';

/**
 * 시안 하단 페이지네이션 도트. `Frame 36` 기준으로 지름 18px, gap 60px 이었으나
 * 12/10 확정으로 지름 10px, gap 24px, 화살표 28px 로 줄였다.
 * 〈나지르〉에 대하여(4개)·제작 과정(2개)·후원과 기도(2개)가 같은 규격을 쓴다.
 *
 * 도트 좌우의 화살표는 요구사항 명세서 9행("좌우 버튼 또는 슬라이드 동작을 통해
 * 이전·다음 세부 페이지로 이동")에 해당한다. 시안에는 없지만 도트만으로는
 * 다음 장이 어느 쪽인지 알기 어렵다.
 *
 * 시안에서는 어느 페이지를 보든 1번 도트가 활성으로 그려져 있으나 명백한 실수라
 * 코드에서는 현재 페이지를 활성으로 표시한다.
 */
export function SectionDots({
  items,
  activeSlug,
  basePath,
  label,
}: {
  items: SectionItem[];
  activeSlug: string;
  basePath: string;
  label: string;
}) {
  const { prev, next } = getNeighbors(items, activeSlug, basePath);

  /**
   * 화살표는 시안에 없다. 명세 9행 때문에 더한 것이라 도트의 조형(원형)을 따르되,
   * 키컬러 노랑으로 칠해 회색 도트와 확실히 구분한다.
   *
   * 모든 폭에서 도트와 한 줄에 둔다. 예전에는 1536 이상에서 화면 좌우 끝으로 옮겼는데,
   * 본문 카드에 닿고 푸터 근처에서 사라져 이동 버튼의 자리를 믿을 수 없었다.
   *
   * 끝 페이지에서도 비활성 상태를 지운 자리에 남겨 둔다. 사라지면 도트 줄이 옆으로
   * 밀려 어느 쪽으로 가는 중인지 알기 어려워진다.
   */
  const arrow =
    'tap-target flex h-7 w-7 items-center justify-center rounded-full border font-heir text-[14px] leading-none transition-colors';
  const arrowOn = `${arrow} border-ds-key2/50 text-ds-key2 hover:border-ds-key2 hover:bg-ds-key2 hover:text-ds-key1`;
  const arrowOff = `${arrow} border-ds-text/25 text-ds-text/35`;

  return (
    // 어느 화면에서나 제목 바로 아래, 제목과 같은 왼쪽 선에서 시작한다.
    <nav
      aria-label={`${label} 세부 페이지`}
      className="flex w-fit items-center gap-7 md:gap-6"
    >
      {prev ? (
        <Link href={prev.href} aria-label={`이전: ${prev.label}`} className={arrowOn}>
          <Chevron dir="left" />
        </Link>
      ) : (
        <span aria-hidden className={arrowOff}>
          <Chevron dir="left" />
        </span>
      )}

      {/*
        손가락으로 누르는 모바일은 간격 36px 이라 중심 간 46px 로 터치 범위 44px 끼리
        겹치지 않는다. 마우스를 쓰는 md 이상은 24px 로 좁히고, 눌리는 범위도 도트
        간격에 맞춰 34px 로 줄인다 — 44px 그대로면 옆 도트의 자리를 덮는다.
      */}
      <ul className="flex items-center gap-9 md:gap-6">
        {items.map((item) => {
          const active = item.slug === activeSlug;
          return (
            <li key={item.slug}>
              <Link
                href={`${basePath}/${item.slug}`}
                aria-current={active ? 'page' : undefined}
                aria-label={`${item.no} ${item.title}`}
                className={`tap-target block h-2.5 w-2.5 md:before:!h-[34px] md:before:!w-[34px] rounded-full transition-colors ${
                  active ? 'bg-ds-key2' : 'bg-ds-text/25 hover:bg-ds-text/50'
                }`}
              />
            </li>
          );
        })}
      </ul>

      {next ? (
        <Link href={next.href} aria-label={`다음: ${next.label}`} className={arrowOn}>
          <Chevron dir="right" />
        </Link>
      ) : (
        <span aria-hidden className={arrowOff}>
          <Chevron dir="right" />
        </span>
      )}
    </nav>
  );
}
