import { NUMBER_SONGS, type NumberSong } from '@/content/numbers';

/** 넘버 하트의 곡별 집계. 운영 관리자와 로컬 테스트 관리자가 함께 쓴다. 공개 화면에는 두지 않는다. */
export function NumberHearts({
  counts,
  songs = NUMBER_SONGS,
}: {
  counts: Record<string, number>;
  songs?: NumberSong[];
}) {
  const total = songs.reduce((sum, s) => sum + (counts[s.id] ?? 0), 0);
  return (
    <>
      <p className="mb-4 text-sm text-ds-text/60">
        합계 {total.toLocaleString()}개 · 브라우저마다 곡당 하나씩 셉니다. 최신 숫자는 새로고침하면 보입니다.
      </p>
      <ol aria-label="넘버 하트" className="m-0 grid list-none gap-x-8 p-0 sm:grid-cols-2">
        {songs.map((s, i) => (
          <li key={s.id} className="flex items-baseline justify-between gap-4 border-b border-ds-key2/15 py-2 text-sm text-ds-text">
            <span>{i + 1}. {s.titleKo}</span>
            <span className="shrink-0 text-ds-key2">
              <span aria-hidden>♥</span> {(counts[s.id] ?? 0).toLocaleString()}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}
