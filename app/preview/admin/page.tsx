import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { NumberHearts } from '@/app/admin/NumberHearts';
import { GuestbookAdmin } from '@/app/admin/guestbook/GuestbookAdmin';
import { groupRepliesByEntry } from '@/lib/guestbook';
import { isLocalTest } from '@/lib/preview/localMode';
import { moderateLocalEntry, saveLocalReply } from './actions';

export function generateMetadata(): Metadata {
  if (!isLocalTest()) return {};
  return { title: '테스트 관리자 (로컬 전용)', robots: { index: false, follow: false } };
}

/**
 * 로그인 없이 여는 테스트 관리자. 로컬 테스트 모드에서만 열리고 그 밖에는 404 다.
 * 이 모드에서는 proxy.ts 가 `/admin` 을 여기로 보낸다. 응원 쪽지 목록은 운영 관리자와 같은
 * 컴포넌트를 쓰고, 누르면 실행되는 동작만 로컬 파일용으로 바꿔 끼운다.
 */
export default async function LocalAdminPage() {
  if (!isLocalTest()) notFound();
  await connection();

  const { readLocal } = await import('@/lib/preview/localStore');
  const data = await readLocal();
  const replies = groupRepliesByEntry(data.replies);
  const entries = data.entries
    .map((e) => ({ ...e, replies: replies.get(e.id) ?? [] }))
    .sort((a, b) => Number(b.isHeld) - Number(a.isHeld));
  const counts = Object.fromEntries(Object.entries(data.numberHearts).map(([id, on]) => [id, on.length]));

  return (
    <section className="mx-auto max-w-[820px] px-5 py-[clamp(32px,6vw,56px)]">
      <p role="note" className="mb-6 break-keep border border-ds-key2/40 bg-ds-key2/[0.08] px-4 py-3 text-sm leading-[1.8] text-ds-text">
        로컬 테스트용 관리자입니다. 여기 보이는 쪽지와 하트는 이 컴퓨터에만 저장되며 실제 사이트와
        연결되어 있지 않습니다.
      </p>
      <h1 className="mb-2 font-heir text-[clamp(24px,5vw,32px)] font-bold text-ds-text">테스트 관리자</h1>
      <p className="mb-10 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ds-key2">
        <Link href="/guestbook" className="hover:underline">응원 게시판 열기</Link>
        <Link href="/numbers" className="hover:underline">넘버 소개 열기</Link>
      </p>

      <h2 className="mb-1 font-heir text-[20px] text-ds-text">넘버 하트</h2>
      <div className="mb-12">
        <NumberHearts counts={counts} />
      </div>

      <h2 className="mb-4 font-heir text-[20px] text-ds-text">응원 쪽지 {entries.length}건</h2>
      <GuestbookAdmin entries={entries} moderateAction={moderateLocalEntry} replyAction={saveLocalReply} />
    </section>
  );
}
