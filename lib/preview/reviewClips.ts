import { readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

/**
 * 넘버 미리보기의 검수용 클립. 지정 구간만 잘라 둔 파일을 이 컴퓨터의 음악 폴더에서 읽는다.
 *
 * 파일은 저장소에 넣지 않는다. 폴더가 없는 컴퓨터에서는 합성 테스트 소리로 돌아간다.
 * 읽는 파일은 아래 표의 곡 번호로만 정해진다. 요청 주소의 글자로 경로를 만들지 않는다.
 */
const FOLDER = ['Music', 'NAZIR-Review-1222'];

/** 클립을 받은 곡. 5·6번은 아직 없어 재생하지 않는다. */
export const REVIEW_SONGS = [1, 2, 3, 4, 7, 8, 9, 10, 11, 12] as const;

export function reviewFolder(): string {
  return join(homedir(), ...FOLDER);
}

/** `number-7` → `07.mp3` 의 전체 경로. 클립이 없는 곡이면 null. */
export function reviewClipPath(songId: string): string | null {
  const n = REVIEW_SONGS.find((k) => `number-${k}` === songId);
  return n === undefined ? null : join(reviewFolder(), `${String(n).padStart(2, '0')}.mp3`);
}

/** 검수 폴더가 있으면 true. 이때 미리보기는 합성 소리 대신 클립을 쓴다. */
export async function hasReviewFolder(): Promise<boolean> {
  try {
    return (await stat(reviewFolder())).isDirectory();
  } catch {
    return false;
  }
}

/** 곡의 클립 파일. 없거나 읽지 못하면 null. */
export async function readReviewClip(songId: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const path = reviewClipPath(songId);
  if (!path) return null;
  try {
    const data = await readFile(path);
    return new Uint8Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
  } catch {
    return null;
  }
}
