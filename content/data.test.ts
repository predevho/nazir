import { describe, it, expect } from 'vitest';
import { content } from './data';

describe('content data', () => {
  it('has 6 characters', () => { expect(content.characters).toHaveLength(6); });
  it('has 20 timeline events', () => { expect(content.timeline).toHaveLength(20); });
  it('has 8 budget items', () => { expect(content.budget).toHaveLength(8); });
  it('has 6 prayers', () => { expect(content.prayers).toHaveLength(6); });
  it('팀장 5명은 팀장진에 있고, 옮겨도 개인 페이지 id 는 그대로다', () => {
    const [headers, leads] = content.people;
    expect(headers.members.map((m) => [m.id, m.role])).toEqual([
      ['g0m0', '연출'],
      ['g0m1', '조연출'],
      ['g0m5', '무대감독'],
    ]);
    expect(leads.members.map((m) => [m.id, m.role, m.name])).toEqual([
      ['g0m2', '디자인팀장', '정은민'],
      ['g0m3', '미디어팀장', '김수연'],
      ['g0m4', '홍보팀장', '홍빛'],
      ['g0m6', '안무팀장', '이하늘'],
      ['g0m7', '의소품팀장', '김가은'],
    ]);
  });
  it('스탭진·배우의 id 는 그룹이 늘어도 밀리지 않는다', () => {
    const [, , staff, cast] = content.people;
    expect(staff.members[0]).toMatchObject({ id: 'g1m0', name: '김은성', team: '기획팀', role: '' });
    expect(cast.members[0]).toMatchObject({ id: 'g2m0', name: '정주은' });
    const ids = content.people.flatMap((g) => g.members.map((m) => m.id));
    expect(new Set(ids).size).toBe(43);
  });
  it('has 4 people groups with individuals', () => {
    expect(content.people.map((g) => g.label)).toEqual(['헤더진', '팀장진', '스탭진', '배우']);
    const total = content.people.reduce((n, g) => n + g.members.length, 0);
    expect(total).toBe(43);
    expect(content.people[0].members[0]).toMatchObject({ role: '연출', name: '정은수' });
  });
  it('has the kakaobank account number', () => { expect(content.site.accountNumber).toBe('3333-23-3584437'); });
  it('keeps timeline items ordered by sortOrder', () => {
    const orders = content.timeline.map((t) => t.sortOrder);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
  });
});
