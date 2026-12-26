import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // 시안 토큰 — docs/design-tokens.md 참고. 옛 팔레트(gold/paper/velvet/ink/stage)는
        // 전 화면 전환이 끝나 제거했다.
        'ds-bg': '#0B0A0E',        // 전체 배경
        'ds-panel': '#181A1B',     // 배경색 (카드·푸터 패널)
        'ds-key1': '#2C0F09',      // 키컬러 1 (노란 면 위 텍스트)
        'ds-key2': '#DAC32D',      // 키컬러 2 (골드 강조·CTA)
        'ds-key2-fill': '#CBA610', // 카드·버튼 채우기 노랑
        'ds-text': '#D9D9D9',      // 흰글자색 (본문)
      },
      maxWidth: {
        content: '1398px', // 시안 콘텐츠 폭 (1920 - 좌우 261)
      },
      fontFamily: {
        // 시안 폰트. 파일은 public/fonts/ (README.md 참고), 없으면 아래 대체 폰트로 렌더링된다.
        heir: ["'Heir of Light'", 'serif'],
        note: ["'UhBee KeongKeong'", "'Griun Gossi'", 'serif'],
        // 페이지 제목 아래 소개 문단 전용 고딕. 'Nazir Sans' 는 globals.css 의 @font-face
        // (애플은 내장 Apple SD Gothic Neo, 그 외는 Pretendard). 나머지 본문은 font-heir.
        desc: ["'Nazir Sans'", "'Apple SD Gothic Neo'", 'Pretendard', "'Noto Sans KR'", 'sans-serif'],
        // 작품 소개의 로그라인·시놉시스 본문용. Pretendard Regular(400).
        read: ["'Nazir Read'", 'Pretendard', "'Apple SD Gothic Neo'", "'Noto Sans KR'", 'sans-serif'],
        // 비밀번호 칸 전용. 가림 문자만 * 로 그리고 안내 글자(placeholder)는 빛의계승자로 나온다.
        mask: ["'Password Mask'", "'Heir of Light'", 'serif'],
        // 관리자 화면의 수치·레이블용. 시안에는 없는 영역이라 시스템 폰트로 충분하다.
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      keyframes: {
        curtainL: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-101%)' } },
        curtainR: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(101%)' } },
        curtainSway: {
          '0%,100%': { backgroundPositionX: '0px', transform: 'skewX(0deg) scaleX(1)' },
          '50%': { backgroundPositionX: '15px', transform: 'skewX(-1.1deg) scaleX(1.02)' },
        },
        riseIn: { from: { opacity: '0', transform: 'translateY(14px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        glow: { '0%,100%': { opacity: '.55' }, '50%': { opacity: '.9' } },
        // 스와이프 안내의 손 모양. 미는 방향을 손짓처럼 되풀이해 보여준다.
        swipeNudge: {
          '0%,100%': { transform: 'translateX(0)', opacity: '.55' },
          '50%': { transform: 'translateX(-10px)', opacity: '1' },
        },
      },
      animation: {
        curtainL: 'curtainL 1.3s cubic-bezier(.7,0,.2,1) .95s forwards',
        curtainR: 'curtainR 1.3s cubic-bezier(.7,0,.2,1) .95s forwards',
        curtainSway: 'curtainSway 2.4s ease-in-out infinite',
        glow: 'glow 6s ease-in-out infinite',
        'swipe-nudge': 'swipeNudge 1.4s ease-in-out infinite',
      },
    },
  },
  plugins: [
    // 노트북의 낮은 화면. 세부 페이지의 위 여백을 줄여 카드 끝까지 첫 화면에 담는 데 쓴다.
    // screens 에 raw 로 넣으면 `min-[1366px]:` 같은 임의 폭 변형을 못 쓰게 되어 변형으로 추가한다.
    plugin(({ addVariant }) => addVariant('short', '@media (min-width: 1280px) and (max-height: 800px)')),
    // 두 단 화면이면서 아주 낮은 창. 넘버 소개가 조작부를 이미지 옆으로 옮길 때 쓴다.
    plugin(({ addVariant }) => addVariant('low', '@media (min-width: 1024px) and (max-height: 680px)')),
  ],
} satisfies Config;
