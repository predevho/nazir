'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PASSWORD_MAX } from '@/lib/guestbook';

const MESSAGES: Record<string, string> = {
  wrong: '비밀번호가 맞지 않습니다.',
  locked: '여러 번 틀려 잠시 지울 수 없습니다. 나중에 다시 시도해 주세요.',
  missing: '이미 지워졌거나 지울 수 없는 글입니다.',
};
const FAILED = '지금은 지울 수 없습니다. 잠시 후 다시 시도해 주세요.';

/** 쪽지 안에서 펼쳐지는 본인 삭제 칸. 등록할 때 정한 비밀번호를 서버가 확인한다. */
export function DeleteNoteForm({ entryId, onClose }: { entryId: string; onClose: () => void }) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/guestbook', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: entryId, password }),
      });
      const data = (await res.json()) as { ok?: boolean; reason?: string };
      if (data.ok) {
        // 목록을 다시 받으면 이 쪽지와 함께 칸도 사라진다. 그때까지 버튼은 잠가 둔다.
        router.refresh();
        return;
      }
      setError(MESSAGES[data.reason ?? ''] ?? FAILED);
      setPassword('');
    } catch {
      setError(FAILED);
    }
    setSending(false);
  }

  return (
    <form onSubmit={submit} className="mt-4 border-t border-dashed border-ds-key1/30 pt-4 font-heir text-[14px]">
      <label className="block">
        <span className="block break-keep leading-[1.5]">등록할 때 정한 비밀번호</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          maxLength={PASSWORD_MAX}
          required
          autoFocus
          autoComplete="off"
          className="mt-2 h-10 w-full border border-ds-key1/40 bg-white/40 px-3 font-mask text-[16px] text-ds-key1 outline-none focus:border-ds-key1"
        />
      </label>
      {error && (
        <p role="alert" className="mt-2 break-keep leading-[1.5]">
          {error}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <button
          type="submit"
          disabled={sending}
          className="h-10 flex-1 cursor-pointer bg-ds-key1 text-ds-text transition-opacity hover:opacity-85 disabled:opacity-50"
        >
          {sending ? '지우는 중…' : '글 지우기'}
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={sending}
          className="h-10 cursor-pointer border border-ds-key1/40 px-4 transition-opacity hover:opacity-70 disabled:opacity-50"
        >
          취소
        </button>
      </div>
    </form>
  );
}
