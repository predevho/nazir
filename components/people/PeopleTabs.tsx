import Link from 'next/link';
import type { PeopleGroup } from '@/content/types';

/**
 * 시안 탭 바: 925×45, 균등 분할. 활성은 노랑 + 밑줄, 비활성은 회색.
 * 시안이 프레임 3개로 나뉘어 있어 상태가 아니라 URL(`?tab=`)로 다룬다.
 * 링크라서 공유·뒤로가기·SEO가 그대로 동작한다.
 *
 * 탭은 관리자가 등록한 그룹 수만큼 한 줄에 선다(헤더진·팀장진·스탭진·배우 등).
 * 좁은 화면에서 다 못 들어가면 줄을 바꾸지 않고 탭 줄만 옆으로 민다.
 */
export function PeopleTabs({ groups, activeLabel }: { groups: PeopleGroup[]; activeLabel: string }) {
  return (
    <nav aria-label="구성원 분류" className="mx-auto w-full max-w-[925px] overflow-x-auto">
      <ul
        className="grid"
        style={{ gridTemplateColumns: `repeat(${groups.length}, minmax(max-content, 1fr))` }}
      >
        {groups.map((g) => {
          const active = g.label === activeLabel;
          return (
            <li key={g.id} className="contents">
              <Link
                href={`/people?tab=${encodeURIComponent(g.label)}`}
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
