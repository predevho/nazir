'use client';
import { compressToWebp } from '@/lib/image/resize';
import { checkImageFile, MAX_INPUT_BYTES } from '@/lib/image/validate';
import { uploadEntityPhoto, removeEntityPhoto, type PhotoKind } from '@/lib/image/upload';
import { FileField } from './FileField';

type Props = {
  kind: PhotoKind;
  id: string;
  value: string;
  onChange: (url: string) => void;
  /** 저장할 때 긴 변의 최대 길이(px). */
  maxPx?: number;
};

export function PhotoField({ kind, id, value, onChange, maxPx = 1200 }: Props) {
  async function upload(file: File) {
    const check = checkImageFile(file);
    if (!check.ok) throw new Error(check.message);
    return uploadEntityPhoto(kind, id, await compressToWebp(file, maxPx));
  }

  return (
    <FileField
      value={value}
      onChange={onChange}
      accept="image/jpeg,image/png,image/webp,image/gif"
      upload={upload}
      remove={() => removeEntityPhoto(kind, id)}
      noun="사진"
      hint={`JPG · PNG · WebP · GIF, ${Math.round(MAX_INPUT_BYTES / 1024 / 1024)}MB 이하. 올리면 긴 변을 ${maxPx}px 이하 WebP로 줄여 저장합니다.`}
    >
      <div className="w-20 h-20 shrink-0 rounded-sm overflow-hidden bg-[repeating-linear-gradient(135deg,#0B0A0E,#0B0A0E_8px,#141019_8px,#141019_16px)] flex items-center justify-center">
        {value ? (
          <img src={value} alt="미리보기" className="w-full h-full object-cover" />
        ) : (
          <span className="text-[11px] text-ds-text/40">사진 없음</span>
        )}
      </div>
    </FileField>
  );
}
