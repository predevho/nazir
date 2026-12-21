/**
 * 시놉시스를 문단으로 나눈다. 글자는 한 자도 바꾸지 않는다.
 *
 * - 관리자가 줄을 나눠 적었으면 그대로 따른다(빈 줄은 문단, 줄바꿈 하나는 줄바꿈).
 * - 줄바꿈이 없고 딱 세 문장이면 문장마다 한 문단이다. 지금 원문이 무너짐 → 알게 됨 →
 *   깨달음 세 문장이라 의미 단위와 맞는다.
 * - 그 밖의 글은 나눌 자리를 짐작하지 않고 한 문단으로 둔다.
 */
export function synopsisParagraphs(text: string): string[] {
  const source = text.replace(/\r\n?/g, '\n').trim();
  if (!source) return [];
  if (source.includes('\n')) return source.split(/\n[^\S\n]*\n\s*/);
  const sentences = source.split(/(?<=[.!?][”’"')]*)\s+/);
  return sentences.length === 3 ? sentences : [source];
}

/** 소개 03의 시놉시스 본문. 긴 글이라 이 자리만 명조 대신 Pretendard Regular 로 읽힌다. */
export function Synopsis({ text }: { text: string }) {
  return (
    <div className="mt-2 grid gap-[var(--work-para,12px)] text-left font-read text-[16px] font-normal leading-[var(--work-read,1.8)] tracking-[-0.02em] text-ds-text">
      {synopsisParagraphs(text).map((p, i) => (
        <p key={i} className="m-0 whitespace-pre-line break-keep">
          {p}
        </p>
      ))}
    </div>
  );
}
