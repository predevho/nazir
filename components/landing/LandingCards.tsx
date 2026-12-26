import Link from 'next/link';
import type { LandingCard } from '@/content/landing';

/**
 * 데스크톱 시안: 행 1398×350, gap 12px → 카드 5개 각 270×350.
 * 카드 배경 #CBA610, 테두리 0.5px #DAC32D, 반경 8px,
 * 그림자 X10 Y10 흐림30 #000000 6%. 글자는 전부 가운데 정렬, 색 #2C0F09.
 *
 * 모바일 시안(390): 세로 카드 5열 → **가로형 1열** 342×148로 바꾼다.
 * 아이콘 88×88, 텍스트 폭 210, 여전히 가운데 정렬 — docs/mobile-ui.md.
 * 근거는 코멘트 #30 "휴대폰으로 확인했을 때 너무 길지 않도록".
 *
 * 아이콘 원본은 181×160 ~ 139×122로 크기가 제각각이라(Figma 코멘트 #3 미해결)
 * 고정 박스 + contain으로 흡수한다. 제목이 바로 옆에 있어 아이콘은 장식으로 둔다.
 */
export function LandingCards({ cards }: { cards: LandingCard[] }) {
  return (
    <ul className="mx-auto grid max-w-[640px] grid-cols-1 gap-3 xl:max-w-none xl:grid-cols-5">
      {cards.map((c) => (
        <li key={c.to}>
          <Link
            href={c.to}
            className="flex h-full items-center gap-4 rounded-lg border-[0.5px] border-ds-key2 bg-ds-key2-fill px-4 py-6 xl:px-1 min-[1366px]:px-2 text-ds-key1 shadow-[10px_10px_30px_rgba(0,0,0,0.06)] transition-opacity hover:opacity-90 xl:aspect-[27/35] xl:flex-col xl:justify-center xl:gap-2 xl:py-0"
          >
            <span
              aria-hidden
              className="h-[64px] w-[64px] min-[375px]:h-[88px] min-[375px]:w-[88px] shrink-0 bg-contain bg-center bg-no-repeat xl:h-[100px] xl:w-full"
              style={{ backgroundImage: `url(${c.icon})` }}
            />
            <span className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center xl:flex-none xl:gap-2">
              <span className="break-keep font-heir text-[20px] leading-tight xl:text-[25px]">{c.title}</span>
              {/*
                부제는 어절 단위로만 끊고 두 줄이 되면 길이를 고르게 나눈다.
                가운뎃점은 앞말에 붙여 줄 첫머리에 오지 않게 한다. 카드가 가장 좁은
                1280~1365 에서는 0.5px 줄여 가장 긴 부제도 한 줄에 넣는다.
              */}
              <span className="text-balance break-keep font-heir text-[13px] leading-snug xl:text-[12.5px] min-[1366px]:text-[13px]">{c.subtitle.replaceAll(' ·', '\u00a0·')}</span>
              {/*
                시안은 10px / 불투명도 0.5 였지만 대비가 낮아 흐릿하게 보였다. 12px / 0.85 로 올려
                제목 25 > 부제 13 > 설명 12 의 위계를 지킨다. 굵기는 이 설명만 700이다.
                흐림은 opacity 가 아니라 글자색 알파로 준다.
              */}
              <span className="whitespace-pre-line break-keep font-heir text-[12px] font-bold leading-[1.6] text-ds-key1/85">
                {c.description}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
