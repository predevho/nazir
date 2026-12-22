import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { NumberIntro } from '@/components/number/NumberIntro';

export function generateMetadata(): Metadata {
  if (process.env.NODE_ENV !== 'development') return {};
  return { title: '넘버 소개 미리보기 (로컬 전용)', robots: { index: false, follow: false } };
}

/**
 * `/numbers` 와 같은 플레이어에 지금 어떤 소리를 쓰는지 알리는 줄을 붙인 화면. 개발 서버에서만 열리고 배포된 사이트에서는 404 다.
 * 곡 데이터(content/numbers.ts)의 clipUrl 은 그대로 비워 두고, 여기서만 소리를 끼운다.
 *
 * 검수 클립 폴더(lib/preview/reviewClips.ts)가 있으면 받은 클립을, 없으면 합성 테스트 소리를 쓴다.
 * 폴더는 요청마다 확인한다. 파일을 넣거나 빼면 새로고침만 하면 된다.
 */
export default async function NumbersPreviewPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  await connection();

  const { previewSongs } = await import('@/lib/preview/previewSongs');
  const { songs, review } = await previewSongs();

  return (
    // --number-extra: 안내 줄 높이 32px. 플레이어가 그만큼 줄어 한 화면에 들어온다.
    <div className="[--number-extra:32px]">
      <p
        role="note"
        className="break-keep bg-ds-key2/10 px-6 py-1.5 text-center font-heir text-[14px] leading-[20px] text-ds-key2"
      >
        {review
          ? '로컬 검수용 · 지정 구간 클립입니다. 5·6번은 음원이 아직 없습니다. 외부 공유 금지.'
          : '로컬 미리보기 · 실제 넘버 음원이 아니라 합성한 테스트 소리입니다.'}
      </p>
      <NumberIntro songs={songs} heartsUrl="/api/numbers/hearts" />
    </div>
  );
}
