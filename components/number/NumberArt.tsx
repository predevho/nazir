import type { NumberSong } from '@/content/numbers';
import { InviteArt } from './InviteArt';

/** 이미지도 소리도 없는 곡은 초대 카드로 보인다. 자료가 하나라도 생기면 플레이어로 돌아간다. */
export const inviteOf = (song: NumberSong) => (!song.imageUrl && !song.clipUrl ? song.invite : undefined);

/**
 * 플레이어 위의 그림 자리. 관리자 미리보기도 이것을 그대로 쓴다.
 *
 * 받은 이미지(3:4)는 아래 30%에 제목·시간·하트·다운로드까지 플레이어 그림이 그려져 있다.
 * 그대로 두면 눌리지 않는 가짜 버튼이 진짜 버튼 위에 하나 더 보이므로, 악보 종이가
 * 끝나는 69.6% 지점까지만 보여준다. 파일은 자르지 않았다.
 */
export function NumberArt({ song, className = '' }: { song: NumberSong; className?: string }) {
  const invite = inviteOf(song);
  if (invite) {
    return (
      <div className={`relative aspect-[1268/1177] w-full bg-gradient-to-b from-[#101215] to-[#242A2A] [container-type:inline-size] ${className}`}>
        <InviteArt motif={invite} />
        {/* 글자 크기는 카드 폭을 따른다. 그림의 음표·안개 아래, 장식 별 위의 빈자리다. */}
        <p className="absolute inset-x-0 top-[61%] break-keep text-center font-heir text-[7.4cqw] leading-[1.45] tracking-[-0.02em] text-ds-text">
          이 곡은 <br />
          <span className="text-ds-key2">공연장</span>에서 만나요!
        </p>
      </div>
    );
  }
  if (song.imageUrl) {
    return (
      <img
        src={song.imageUrl}
        alt={`${song.titleKo} 이미지`}
        className={`block aspect-[1268/1177] w-full object-cover object-top ${className}`}
      />
    );
  }
  return (
    <div className={`flex aspect-[1268/1177] w-full items-center justify-center bg-ds-panel px-6 text-center font-heir text-[15px] leading-[2] text-ds-text/50 ${className}`}>
      이미지가 아직 등록되지 않았습니다.
    </div>
  );
}
