import type { Fact } from '@/content/types';
import { CARD_BOX, CARD_TITLE } from '@/components/ui/card';

/** 시안 `〈나지르〉에 대하여` 03의 작품 개요 표. 항목명과 내용이 두 칸으로 나란히 선다. */
/* 간격은 작품 소개 화면이 낮은 창에서 --work-* 로 줄인다. 값이 없으면 기본 간격이다. */
export function FactsCard({ facts }: { facts: Fact[] }) {
  return (
    <div className={`${CARD_BOX} !py-[var(--work-pad,20px)] border-ds-key2/40`}>
      <h2 className={`${CARD_TITLE} text-ds-key2`}>작품 개요</h2>
      <hr className="mt-[var(--work-rule,10px)] border-0 border-t border-ds-key2/25" />
      <dl className="m-0 mt-[var(--work-rule,12px)] grid gap-[var(--work-row,4px)]">
        {facts.map((f) => (
          <div key={f.key} className="flex items-baseline gap-4">
            <dt className="w-[92px] flex-none font-heir text-[15px] leading-[var(--work-fact,1.5)] text-ds-key2">{f.key}</dt>
            <dd className="m-0 min-w-0 break-keep font-heir text-[15px] leading-[var(--work-fact,1.5)] text-ds-text">{f.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
