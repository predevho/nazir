/**
 * 넘버 소개의 곡 목록. 제목은 시안 `넘버 소개`에서 그대로 옮겼다.
 *
 * 5·6번 이미지와 클립 전부는 아직 받지 못해 비워 두었다. 받으면 경로만 채우면 된다.
 * 클립에는 원곡 전체가 아니라 전달받은 짧은 음원만 넣는다.
 */
/** 초대 그림의 종류. light 는 빛과 음표, moon 은 초승달과 별. */
export type InviteMotif = 'light' | 'moon';

export interface NumberSong {
  id: string;
  titleKo: string;
  titleEn: string;
  /**
   * 3:4 디자인 카드. 아래 30%에 그려진 플레이어 그림은 화면에서 잘라 낸다
   * — components/number/NumberIntro.tsx. 없으면 그 자리에 안내 문구가 나온다.
   */
  imageUrl: string | null;
  /** 없으면 재생과 탐색이 비활성화된다. */
  clipUrl: string | null;
  /**
   * 이미지도 클립도 없는 동안 플레이어 대신 보여줄 공연 초대 카드.
   * 둘 중 하나라도 채우면 저절로 일반 플레이어로 돌아간다. 이 값은 지우지 않아도 된다.
   */
  invite?: InviteMotif;
}

const TITLES: [ko: string, en: string][] = [
  ['나지르 선서', 'The Nazir Pledge'],
  ['찬란하게 빛날거야', 'Shining Tomorrow'],
  ['꿈쟁이', 'Dreamer'],
  ['한 번뿐인 인생', 'Live It Up'],
  ['주님 말씀하시면', 'If the Lord tells me so'],
  ['어두운 밤', 'A Night Without You'],
  ['그를 위한 기도', 'Lord, Be with Him'],
  ['똑같은 하루', 'Just Another Day'],
  ['검은 목소리', 'The Dark Whispers'],
  ['내 삶에 찾아온 노래', 'More Than a Song'],
  ['기회가 있다면', 'Is It Too Late?'],
  ['한 걸음 한 걸음', 'Walk with You'],
];

/** 이미지를 받지 못한 곡 번호와 그 자리에 둘 초대 그림. */
const INVITES: Record<number, InviteMotif> = { 5: 'light', 6: 'moon' };

export const NUMBER_SONGS: NumberSong[] = TITLES.map(([titleKo, titleEn], i) => ({
  id: `number-${i + 1}`,
  titleKo,
  titleEn,
  imageUrl: INVITES[i + 1] ? null : `/images/number-${i + 1}.webp`,
  clipUrl: null,
  ...(INVITES[i + 1] && { invite: INVITES[i + 1] }),
}));
