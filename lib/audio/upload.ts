import { createClient } from '@/lib/supabase/client';

const BUCKET = 'numbers';

/** 가장 긴 클립이 35초다. 누구나 받을 수 있는 주소라 원곡 전체가 올라가는 실수를 여기서 막는다. */
export const MAX_CLIP_SECONDS = 60;
export const MAX_CLIP_BYTES = 5 * 1024 * 1024;

/** 문제가 있으면 안내 문구, 없으면 null. */
export function checkClip(file: { type: string; size: number }, seconds: number): string | null {
  if (file.type !== 'audio/mpeg') return 'MP3 파일만 올릴 수 있습니다.';
  if (file.size > MAX_CLIP_BYTES) return `파일이 너무 큽니다. ${MAX_CLIP_BYTES / 1024 / 1024}MB 이하로 줄여서 올려주세요.`;
  if (!Number.isFinite(seconds) || seconds <= 0) return '음원을 읽지 못했습니다. 다른 파일로 시도해 주세요.';
  if (seconds > MAX_CLIP_SECONDS) {
    return `${Math.round(seconds)}초짜리 음원입니다. 원곡 전체가 공개되지 않도록 ${MAX_CLIP_SECONDS}초 이하로 잘라서 올려주세요.`;
  }
  return null;
}

/** 브라우저가 읽은 길이(초). 못 읽으면 NaN. */
function clipSeconds(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const done = (seconds: number) => {
      URL.revokeObjectURL(url);
      resolve(seconds);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => done(audio.duration);
    audio.onerror = () => done(NaN);
    audio.src = url;
  });
}

/** 클립을 올리고 버킷 안의 파일 이름을 돌려준다. 뒤의 ?v= 는 바꾼 음원이 바로 들리게 한다. */
export async function uploadClip(id: string, file: File): Promise<string> {
  const problem = checkClip(file, file.type === 'audio/mpeg' ? await clipSeconds(file) : 0);
  if (problem) throw new Error(problem);
  const path = `${id}.mp3`;
  const { error } = await createClient()
    .storage.from(BUCKET)
    .upload(path, file, { upsert: true, contentType: 'audio/mpeg' });
  if (error) throw new Error(`업로드 실패: ${error.message}`);
  return `${path}?v=${Date.now()}`;
}

export async function removeClip(id: string): Promise<void> {
  const { error } = await createClient().storage.from(BUCKET).remove([`${id}.mp3`]);
  if (error) throw new Error(`삭제 실패: ${error.message}`);
}
