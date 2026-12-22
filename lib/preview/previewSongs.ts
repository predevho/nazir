import { NUMBER_SONGS, type NumberSong } from '@/content/numbers';
import { REVIEW_SONGS, hasReviewFolder } from './reviewClips';

/**
 * 개발 서버에서만 곡에 소리를 끼운다. 곡 데이터(content/numbers.ts)의 clipUrl 은 비워 둔다.
 * 검수 클립 폴더가 있으면 받은 클립을, 없으면 합성 소리를 쓴다.
 * 5·6번은 어느 쪽이든 비워 둔다. 소리를 끼우면 공연 초대 카드 대신 플레이어가 나온다.
 */
export async function previewSongs(): Promise<{ songs: NumberSong[]; review: boolean }> {
  const review = await hasReviewFolder();
  const clipped = new Set<string>(REVIEW_SONGS.map((n) => `number-${n}`));
  const songs = NUMBER_SONGS.map((s) => ({
    ...s,
    clipUrl: clipped.has(s.id) ? `/preview/numbers/audio/${s.id}` : null,
  }));
  return { songs, review };
}
