/**
 * `후원과 기도` 4개 서브페이지. 시안의 `후원과 기도` 2개 사이에 `제작 과정` 2개를 옮겨 넣었다
 * (12/22 확정). 제목 아래 도트 4개로 서로 이동한다.
 */
export type JoinSlug = 'support' | 'schedule' | 'budget' | 'prayer';

export interface JoinSection {
  slug: JoinSlug;
  /** 좌측 상단의 `01` ~ `04` */
  no: string;
  title: string;
}

export const JOIN_SECTIONS: JoinSection[] = [
  { slug: 'support', no: '01', title: '후원과 함께하기' },
  { slug: 'schedule', no: '02', title: '제작 과정' },
  { slug: 'budget', no: '03', title: '제작 예산' },
  { slug: 'prayer', no: '04', title: '기도로 함께하기' },
];

export function findJoinSection(slug: string): JoinSection | undefined {
  return JOIN_SECTIONS.find((s) => s.slug === slug);
}
