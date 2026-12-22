'use server';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import type { ModerateState } from '@/app/admin/guestbook/actions';
import { checkReply } from '@/lib/guestbook';
import { isLocalTest } from '@/lib/preview/localMode';
import { changeLocal, removeEntry, type LocalData } from '@/lib/preview/localStore';

/**
 * 테스트 관리자의 서버 액션. 로컬 파일만 고치고 Supabase 는 부르지 않는다.
 * 서버 액션은 화면을 거치지 않고도 부를 수 있어, 화면과 별개로 여기서도 모드를 확인한다.
 */
const BLOCKED: ModerateState = { ok: false, message: '로컬 테스트에서만 쓸 수 있습니다.' };

async function apply(change: (data: LocalData) => ModerateState): Promise<ModerateState> {
  try {
    const result = await changeLocal(change);
    revalidatePath('/guestbook');
    revalidatePath('/preview/admin');
    return result;
  } catch (e) {
    return { ok: false, message: `처리 실패: ${(e as Error).message}` };
  }
}

export async function moderateLocalEntry(_prev: ModerateState, formData: FormData): Promise<ModerateState> {
  if (!isLocalTest()) return BLOCKED;
  const id = String(formData.get('id') ?? '');
  const op = String(formData.get('op') ?? '');
  return apply((data) => {
    const entry = data.entries.find((e) => e.id === id);
    if (!entry) return { ok: false, message: '대상을 찾지 못했습니다.' };
    switch (op) {
      case 'hold':
      case 'release':
        entry.isHeld = op === 'hold';
        return { ok: true, message: op === 'hold' ? '숨김 처리했습니다. 공개 목록에서 사라집니다.' : '공개했습니다. 게시판에 바로 보입니다.' };
      case 'heart':
      case 'unheart':
        entry.isHearted = op === 'heart';
        return { ok: true, message: op === 'heart' ? '하트를 보냈습니다. 쪽지에 제작팀 하트가 붙습니다.' : '하트를 거뒀습니다.' };
      case 'delete':
        removeEntry(data, id);
        return { ok: true, message: '삭제했습니다.' };
      default:
        return { ok: false, message: '알 수 없는 동작입니다.' };
    }
  });
}

export async function saveLocalReply(_prev: ModerateState, formData: FormData): Promise<ModerateState> {
  if (!isLocalTest()) return BLOCKED;
  const replyId = String(formData.get('replyId') ?? '');
  const entryId = String(formData.get('entryId') ?? '');

  if (formData.get('op') === 'delete') {
    return apply((data) => {
      const rest = data.replies.filter((r) => r.id !== replyId);
      if (rest.length === data.replies.length) return { ok: false, message: '지울 답글을 찾지 못했습니다.' };
      data.replies = rest;
      return { ok: true, message: '답글을 지웠습니다.' };
    });
  }

  const checked = checkReply(formData.get('message'));
  if (!checked.ok) {
    return { ok: false, message: checked.reason === 'empty' ? '답글 내용을 적어 주세요.' : '답글이 너무 깁니다.' };
  }
  return apply((data) => {
    if (replyId) {
      const reply = data.replies.find((r) => r.id === replyId);
      if (!reply) return { ok: false, message: '고칠 답글을 찾지 못했습니다.' };
      reply.message = checked.message;
      return { ok: true, message: '답글을 고쳤습니다.' };
    }
    if (!data.entries.some((e) => e.id === entryId)) return { ok: false, message: '대상을 찾지 못했습니다.' };
    data.replies.push({ id: randomUUID(), entryId, message: checked.message, createdAt: new Date().toISOString() });
    return { ok: true, message: '답글을 남겼습니다. 게시판에 바로 보입니다.' };
  });
}
