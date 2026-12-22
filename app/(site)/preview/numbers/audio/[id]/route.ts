import { NUMBER_SONGS } from '@/content/numbers';

const cache = new Map<number, Uint8Array<ArrayBuffer>>();

/**
 * 넘버 미리보기의 소리. 개발 서버에서만 나가고 배포된 사이트에서는 404 다.
 * 검수 클립 폴더가 있으면 그 곡의 클립을, 없으면 합성 테스트 소리를 보낸다.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (process.env.NODE_ENV !== 'development') return new Response(null, { status: 404 });

  const { id } = await params;
  const index = NUMBER_SONGS.findIndex((s) => s.id === id);
  if (index < 0) return new Response(null, { status: 404 });

  const { hasReviewFolder, readReviewClip } = await import('@/lib/preview/reviewClips');
  if (await hasReviewFolder()) {
    const clip = await readReviewClip(id);
    // 폴더가 있는데 클립이 없는 곡(5·6번)은 합성 소리로 메우지 않는다.
    return clip ? send(request, clip, 'audio/mpeg') : new Response(null, { status: 404 });
  }

  let wav = cache.get(index);
  if (!wav) {
    const { renderPiece, toWav } = await import('@/lib/preview/testPiano');
    wav = toWav(renderPiece(index));
    cache.set(index, wav);
  }
  return send(request, wav, 'audio/wav');
}

/** 구간 요청에 답해야 브라우저가 재생 위치를 옮길 수 있다. */
function send(request: Request, body: Uint8Array<ArrayBuffer>, type: string): Response {
  const headers: Record<string, string> = {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (!range || (!range[1] && !range[2])) {
    return new Response(body, { headers: { ...headers, 'Content-Length': String(body.length) } });
  }
  const start = range[1] ? Number(range[1]) : Math.max(0, body.length - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), body.length - 1) : body.length - 1;
  if (start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${body.length}` } });
  }
  return new Response(body.subarray(start, end + 1), {
    status: 206,
    headers: {
      ...headers,
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${body.length}`,
    },
  });
}
