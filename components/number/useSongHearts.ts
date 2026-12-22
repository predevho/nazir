'use client';
import { useEffect, useRef, useState } from 'react';
import { getOrCreateVisitorId } from '@/lib/visits';

/**
 * 이 브라우저가 하트를 켠 곡. 켜고 끄는 결과만 알고, 전체 개수는 서버가 알려주지 않는다.
 * url 이 없으면 아무것도 부르지 않는다. 그때 플레이어는 하트를 그리지 않는다.
 */
export function useSongHearts(url: string | undefined) {
  // null 은 아직 모름. 모르는 채로 누르면 이미 켠 하트를 다시 켜게 되므로 버튼을 잠근다.
  const [hearted, setHearted] = useState<ReadonlySet<string> | null>(null);
  const [failed, setFailed] = useState(false);
  const busy = useRef(new Set<string>());

  useEffect(() => {
    if (!url) return;
    let alive = true;
    const { setCookie } = getOrCreateVisitorId(document.cookie, () => crypto.randomUUID());
    if (setCookie) document.cookie = setCookie;
    fetch(url)
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { hearted: string[] };
        if (alive) setHearted(new Set(data.hearted));
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [url]);

  const mark = (songId: string, on: boolean) =>
    setHearted((prev) => {
      const next = new Set(prev);
      if (on) next.add(songId);
      else next.delete(songId);
      return next;
    });

  async function toggle(songId: string) {
    // 앞선 요청이 끝나기 전의 연타는 무시한다. 순서가 뒤집히면 화면과 저장이 어긋난다.
    if (!url || !hearted || busy.current.has(songId)) return;
    const on = !hearted.has(songId);
    busy.current.add(songId);
    setFailed(false);
    mark(songId, on);
    try {
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ songId, on }),
      });
      if (!res.ok) throw new Error(String(res.status));
    } catch {
      mark(songId, !on);
      setFailed(true);
    } finally {
      busy.current.delete(songId);
    }
  }

  return { hearted, failed, toggle };
}
