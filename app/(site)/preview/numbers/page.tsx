import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { NumberIntro } from '@/components/number/NumberIntro';
import { NUMBER_SONGS } from '@/content/numbers';

export function generateMetadata(): Metadata {
  if (process.env.NODE_ENV !== 'development') return {};
  return { title: '넘버 소개 미리보기 (로컬 전용)', robots: { index: false, follow: false } };
}

/**
 * 넘버 플레이어를 실제로 눌러 보는 화면. 개발 서버에서만 열리고 배포된 사이트에서는 404 다.
 * 곡 데이터(content/numbers.ts)의 clipUrl 은 그대로 비워 두고, 여기서만 테스트 소리를 끼운다.
 */
export default function NumbersPreviewPage() {
  if (process.env.NODE_ENV !== 'development') notFound();

  return (
    // --number-extra: 안내 줄 높이 32px. 플레이어가 그만큼 줄어 한 화면에 들어온다.
    <div className="[--number-extra:32px]">
      <p
        role="note"
        className="break-keep bg-ds-key2/10 px-6 py-1.5 text-center font-heir text-[14px] leading-[20px] text-ds-key2"
      >
        로컬 미리보기 · 실제 넘버 음원이 아니라 합성한 테스트 소리입니다.
      </p>
      <NumberIntro songs={NUMBER_SONGS.map((s) => ({ ...s, clipUrl: `/preview/numbers/audio/${s.id}` }))} />
    </div>
  );
}
