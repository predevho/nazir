'use client';
import { useRef, useState, type ReactNode } from 'react';

type Props = {
  value: string;
  onChange: (value: string) => void;
  accept: string;
  /** 파일을 검사해 올리고 저장할 값을 돌려준다. 던진 오류의 문구가 화면에 나온다. */
  upload: (file: File) => Promise<string>;
  /** 저장소의 파일을 지운다. */
  remove: () => Promise<void>;
  /** 예: `사진` → `사진 제거` */
  noun: string;
  hint: string;
  /** 지금 값의 미리보기. */
  children: ReactNode;
};

/** 파일 하나를 올리고 바꾸고 지우는 칸. 사진(PhotoField)과 음원(ClipField)이 함께 쓴다. */
export function FileField({ value, onChange, accept, upload, remove, noun, hint, children }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleFile(file: File) {
    setError('');
    setBusy(true);
    try {
      onChange(await upload(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : '업로드 중 오류가 발생했습니다.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function handleRemove() {
    setError('');
    setBusy(true);
    try {
      await remove();
    } catch {
      setError(`Storage 파일 삭제에 실패했지만 ${noun} 연결은 해제했습니다.`);
    } finally {
      onChange('');
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-start gap-3">
      {children}
      <div className="flex min-w-0 flex-col gap-1.5">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
          className="max-w-full text-[12px] text-ds-text/70 file:mr-2 file:min-h-[32px] file:px-3 file:border file:border-ds-key2/30 file:bg-transparent file:text-ds-key2 file:rounded-sm file:text-[12px] file:cursor-pointer"
        />
        <div className="flex items-center gap-2">
          {busy && <span className="text-[11px] text-ds-text/50">처리 중…</span>}
          {value && !busy && (
            <button type="button" onClick={handleRemove} className="text-[12px] text-red-400/80 hover:text-red-400">
              {noun} 제거
            </button>
          )}
        </div>
        <span className="text-[11px] text-ds-text/40">{hint}</span>
        {error && <span role="alert" className="text-[11px] text-red-400">{error}</span>}
      </div>
    </div>
  );
}
