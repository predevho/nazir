import Link from 'next/link';
import type { PeopleGroup } from '@/content/types';
import { peopleTabHref } from '@/lib/people';

/**
 * 시안 탭 바: 925×45, 균등 분할. 활성은 노랑 + 밑줄, 비활성은 회색.
 * 시안이 프레임 3개로 나뉘어 있어 상태가 아니라 URL(`?tab=`)로 다룬다.
 * 링크라서 공유·뒤로가기·SEO가 그대로 동작한다.
 *
 * 탭은 관리자가 등록한 그룹 수만큼 한 줄에 선다(헤더진·팀장진·스탭진·배우 등).
 * 좁은 화면에서 다 못 들어가면 줄을 바꾸지 않고 탭 줄만 옆으로 민다.
 * 그래서 이 줄 위에서 미는 것은 탭 이동(SwipeNavigator)으로 보지 않는다.
 */
export function PeopleTabs({ groups, activeLabel }: { groups: PeopleGroup[]; activeLabel: string }) {
  return (
    <nav aria-label="구성원 분류" data-swipe-ignore className="mx-auto w-full max-w-[925px] overflow-x-auto">
      <ul
        className="grid"
        style={{ gridTemplateColumns: `repeat(${groups.length}, minmax(max-content, 1fr))` }}
      >
        {groups.map((g) => {
          const active = g.label === activeLabel;
          return (
            <li key={g.id} className="contents">
              <Link
                href={peopleTabHref(g.label)}
                // 검색 조건이 있는 주소는 기본으로는 미리 받지 않는다. 옆으로 밀 때 빈 화면을 기다리게 된다.
                prefetch
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap border-b px-2 py-3 text-center font-heir text-[18px] leading-none transition-colors focus-visible:-outline-offset-2 sm:text-[20px] ${
                  active
                    ? 'border-ds-key2 text-ds-key2'
                    : 'border-[#545454] text-[#8B8B8B] hover:text-ds-text'
                }`}
              >
                {g.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
