'use client';
import { clipSrc } from '@/content/numbers';
import { MAX_CLIP_BYTES, MAX_CLIP_SECONDS, removeClip, uploadClip } from '@/lib/audio/upload';
import { FileField } from './FileField';

/** 넘버 하이라이트 음원 칸. 값은 `numbers` 버킷 안의 파일 이름이다. */
export function ClipField({ id, value, onChange }: { id: string; value: string; onChange: (path: string) => void }) {
  const src = clipSrc(value);
  return (
    <FileField
      value={value}
      onChange={onChange}
      accept="audio/mpeg"
      upload={(file) => uploadClip(id, file)}
      remove={() => removeClip(id)}
      noun="음원"
      hint={`MP3, ${MAX_CLIP_SECONDS}초 · ${MAX_CLIP_BYTES / 1024 / 1024}MB 이하. 누구나 받을 수 있는 주소에 올라가므로 짧게 자른 음원만 올려주세요.`}
    >
      {src ? (
        <audio key={src} controls preload="none" src={src} className="h-10 w-[260px] max-w-full" />
      ) : (
        <span className="text-[11px] leading-[40px] text-ds-text/40">음원 없음</span>
      )}
    </FileField>
  );
}
