import type { AllContent, PeopleGroup, PeopleMember } from '../content/types';
import type { Neighbors } from './sectionNav';

export type TeamBucket = { team: string; members: PeopleMember[] };

/** 멤버를 team 값으로 묶되 첫 등장 순서를 유지한다. team ''는 하나의 빈 버킷으로. */
export function groupMembersByTeam(members: PeopleMember[]): TeamBucket[] {
  const buckets: TeamBucket[] = [];
  const index = new Map<string, TeamBucket>();
  for (const member of members) {
    let bucket = index.get(member.team);
    if (!bucket) {
      bucket = { team: member.team, members: [] };
      index.set(member.team, bucket);
      buckets.push(bucket);
    }
    bucket.members.push(member);
  }
  return buckets;
}

/**
 * `함께하는 사람들` 탭 해석. 탭은 헤더진·팀장진·스탭진·배우 네 개이고,
 * 코드에서는 `?tab=<label>` 하나로 다룬다. 없는 label이면 첫 그룹으로 떨어뜨린다.
 */
export function resolvePeopleTab(groups: PeopleGroup[], requested?: string): PeopleGroup | null {
  if (groups.length === 0) return null;
  return groups.find((g) => g.label === requested) ?? groups[0];
}

/** 탭 주소. 탭 줄과 옆으로 밀기가 같은 주소를 써야 미리 받아 둔 화면이 바로 뜬다. */
export function peopleTabHref(label: string): string {
  return `/people?tab=${encodeURIComponent(label)}`;
}

/** 옆으로 밀었을 때 갈 앞뒤 탭. 순서는 탭 줄과 같고, 양 끝은 비어 있다. */
export function getPeopleNeighbors(groups: PeopleGroup[], activeLabel: string): Neighbors {
  const i = groups.findIndex((g) => g.label === activeLabel);
  if (i < 0) return {};
  const at = (g?: PeopleGroup) => g && { href: peopleTabHref(g.label), label: g.label };
  return { prev: at(groups[i - 1]), next: at(groups[i + 1]) };
}

/** 카드에 쓸 한 줄 라벨. 헤더진·팀장진은 직책(role), 스탭진은 팀(team), 배우는 빈 문자열. */
export function memberRoleLabel(member: PeopleMember): string {
  return member.role || member.team;
}

/** 모든 그룹을 훑어 id 일치 멤버와 소속 그룹 label을 반환. 없으면 null. */
export function findPersonById(
  content: AllContent,
  id: string
): { member: PeopleMember; groupLabel: string } | null {
  for (const group of content.people) {
    const member = group.members.find((mm) => mm.id === id);
    if (member) return { member, groupLabel: group.label };
  }
  return null;
}
