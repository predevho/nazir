/**
 * 상단 메뉴 5개. 라벨은 Figma `개발자용 페이지`를 따른다(꺾쇠 없음).
 * 두 번째 자리는 시안의 `제작 과정` 대신 `넘버 소개`다. 제작 과정은 후원과 기도 아래로 옮겼다(12/22 확정).
 *
 * 헤더와 404 화면이 같은 목록을 쓴다. 각자 들고 있으면 메뉴가 하나 늘거나 이름이 바뀔 때
 * 한쪽만 고쳐진다.
 */
export type NavItem = { to: string; label: string };

export const NAV_ITEMS: NavItem[] = [
  { to: '/about', label: '나지르에 대하여' },
  { to: '/numbers', label: '넘버 소개' },
  { to: '/people', label: '함께하는 사람들' },
  { to: '/join', label: '후원과 기도' },
  { to: '/guestbook', label: '응원 게시판' },
];

/**
 * 공연 예매처. 헤더의 `예매 바로가기`(PC·모바일)가 연다 — 12/26 QA.
 * 관리자에서 고치는 값이 아니라 고정 주소라 여기 둔다.
 */
export const TICKET_URL = 'https://nazirticket.com/';
