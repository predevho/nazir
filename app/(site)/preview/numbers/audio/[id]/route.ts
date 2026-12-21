import { NUMBER_SONGS } from '@/content/numbers';

const cache = new Map<number, Uint8Array<ArrayBuffer>>();

/** 넘버 미리보기의 테스트 소리. 개발 서버에서만 나가고 배포된 사이트에서는 404 다. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (process.env.NODE_ENV !== 'development') return new Response(null, { status: 404 });

  const { id } = await params;
  const index = NUMBER_SONGS.findIndex((s) => s.id === id);
  if (index < 0) return new Response(null, { status: 404 });

  let wav = cache.get(index);
  if (!wav) {
    const { renderPiece, toWav } = await import('@/lib/preview/testPiano');
    wav = toWav(renderPiece(index));
    cache.set(index, wav);
  }

  const headers: Record<string, string> = {
    'Content-Type': 'audio/wav',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
  };
  // 구간 요청에 답해야 브라우저가 재생 위치를 옮길 수 있다.
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (!range || (!range[1] && !range[2])) {
    return new Response(wav, { headers: { ...headers, 'Content-Length': String(wav.length) } });
  }
  const start = range[1] ? Number(range[1]) : Math.max(0, wav.length - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), wav.length - 1) : wav.length - 1;
  if (start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${wav.length}` } });
  }
  return new Response(wav.subarray(start, end + 1), {
    status: 206,
    headers: {
      ...headers,
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${wav.length}`,
    },
  });
}
