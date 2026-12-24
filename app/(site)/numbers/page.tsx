import type { Metadata } from 'next';
import { connection } from 'next/server';
import { NumberIntro } from '@/components/number/NumberIntro';
import { getNumberSongs } from '@/lib/numbers';
import { pageMeta } from '@/lib/pageMeta';

export const revalidate = 60;

export const metadata: Metadata = {
  title: '넘버 소개',
  description: '창작뮤지컬 <나지르>의 넘버를 소개합니다.',
  ...pageMeta('/numbers'),
};

/**
 * 상단 메뉴의 `넘버 소개`. 배포본은 관리자에서 고친 곡 목록을 쓴다.
 * 개발 서버에서만 이 컴퓨터의 검수 클립을 끼운다. 클립을 내주는 주소는 배포본에서 404 다.
 */
export default async function NumbersPage() {
  let songs = await getNumberSongs();
  if (process.env.NODE_ENV === 'development') {
    await connection();
    const { previewSongs } = await import('@/lib/preview/previewSongs');
    ({ songs } = await previewSongs());
  }
  return <NumberIntro songs={songs} heartsUrl="/api/numbers/hearts" />;
}
