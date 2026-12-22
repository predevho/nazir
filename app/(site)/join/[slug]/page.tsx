import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getContent } from '@/lib/content';
import { CopyButton } from '@/components/ui/CopyButton';
import { PrayerCard } from '@/components/join/PrayerCard';
import { BudgetCard } from '@/components/process/BudgetCard';
import { TimelineCard } from '@/components/process/TimelineCard';
import { SectionDots } from '@/components/section/SectionDots';
import { SwipeNavigator } from '@/components/section/SwipeNavigator';
import { getNeighbors } from '@/lib/sectionNav';
import { MarkdownText } from '@/components/ui/MarkdownText';
import { JOIN_SECTIONS, findJoinSection } from '@/content/join';
import { pageMeta } from '@/lib/pageMeta';

export const revalidate = 60;

export function generateStaticParams() {
  return JOIN_SECTIONS.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const section = findJoinSection(slug);
  if (!section) return {};
  return {
    title: `${section.title} · 후원과 기도`,
    ...pageMeta(`/join/${section.slug}`),
  };
}

/**
 * 시안 `후원과 기도` 2개와 `제작 과정` 2개 프레임.
 * 좌측 제목 블록(폭 497) + 우측 카드(838 폭, 반경 8px, 배경 #181A1B) + 도트 4개.
 *
 * 도트와 화살표는 제목 바로 아래에 둔다. 본문 길이가 장마다 달라 본문 뒤에 두면 장을
 * 넘길 때마다 버튼이 움직이고, 노트북 첫 화면 밖으로 밀려난다.
 *
 * 시안 좌측 본문은 01·02가 같은 문구로 복붙돼 있다(미작성). 랜딩 카드와 같은 사정이라
 * 후원은 시안 문구를 그대로 쓰고 기도는 기존 기도 안내 문구를 쓴다.
 *
 * 제작 과정은 일정을 완료 / 진행 중·예정으로 갈라 카드 2장으로 보여준다(명세 23행).
 * 제작 예산은 총액만 공개하고 항목은 이름만 2열로 나열한다(코멘트 #31 — 항목별 금액 비공개).
 * 성구는 시안대로 후원과 기도 장에만 둔다.
 */
export default async function JoinSectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const section = findJoinSection(slug);
  if (!section) notFound();
  const { site, prayers, timeline, budget } = await getContent();
  const intro = {
    support: site.joinIntro,
    schedule: site.processIntro,
    budget: site.budgetNote,
    prayer: site.prayerIntro,
  }[section.slug];
  const hasVerse = section.slug === 'support' || section.slug === 'prayer';

  const neighbors = getNeighbors(JOIN_SECTIONS, section.slug, '/join');

  return (
    <SwipeNavigator neighbors={neighbors}>
      <section className="mx-auto max-w-content px-6 xl:px-8 py-[clamp(48px,7vw,88px)] short:py-12">
        <div className="grid gap-x-16 gap-y-12 xl:grid-cols-[497px_1fr]">
          <header className="flex flex-col gap-3">
            <p className="font-heir text-[20px] leading-none text-ds-text/70">{section.no}</p>
            <h1 className="font-heir text-[clamp(30px,4vw,45px)] leading-[1.4] tracking-[-0.025em] text-ds-text">
              {section.title}
            </h1>
            <div className="mt-2">
              <SectionDots
                items={JOIN_SECTIONS}
                activeSlug={section.slug}
                basePath="/join"
                label="후원과 기도"
              />
            </div>
            <MarkdownText className="mt-4 max-w-[586px] break-keep font-desc font-extralight text-[15px] leading-[2] text-ds-text/70">
              {intro}
            </MarkdownText>
            {hasVerse && (
              <blockquote className="mt-8 m-0 border-0">
                <p className="whitespace-pre-line break-keep font-heir text-[15px] leading-[2] text-ds-text/70">
                  {site.joinVerse}
                </p>
                <cite className="mt-1 block font-heir text-[15px] not-italic text-ds-text/50">
                  {site.joinVerseRef}
                </cite>
              </blockquote>
            )}
          </header>

          <div className="min-w-0">
            {section.slug === 'support' && (
              <div className="rounded-lg border-[0.5px] border-ds-key2/30 bg-gradient-to-b from-ds-panel to-ds-bg p-[clamp(24px,4vw,44px)]">
                <h2 className="font-heir text-[26px] leading-none text-ds-key2">후원 안내</h2>
                <MarkdownText className="mt-6 break-keep font-heir text-[15px] leading-[2] text-ds-text/80">
                  {site.supportIntro}
                </MarkdownText>
                <a
                  href={site.supportFormUrl}
                  target="_blank"
                  rel="noopener"
                  className="mt-7 flex min-h-[48px] items-center justify-center rounded-sm bg-ds-key2 font-heir text-[16px] text-ds-key1 transition-opacity hover:opacity-85"
                >
                  후원 신청서 작성하기
                </a>

                <div className="mt-7 rounded-sm border border-dashed border-ds-key2/40 p-6">
                  <p className="font-heir text-[13px] leading-none text-ds-text/60">{site.accountBank}</p>
                  <p className="mt-3 whitespace-nowrap font-heir text-[clamp(22px,3vw,30px)] leading-none max-[359px]:text-[20px] text-ds-text">
                    {site.accountNumber}
                  </p>
                  <p className="mt-3 font-heir text-[13px] leading-none text-ds-text/60">
                    {site.accountHolder}
                  </p>
                  <CopyButton
                    value={site.accountNumber}
                    idleLabel="계좌번호 복사"
                    doneLabel="계좌번호가 복사되었습니다"
                    className="mt-6 flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-sm bg-ds-key2/60 font-heir text-[15px] text-ds-key1 transition-opacity hover:opacity-85"
                  />
                </div>
              </div>
            )}

            {section.slug === 'schedule' && (
              // 1024~1279 는 한 단이라 폭이 남는다. 두 장을 나란히 세워 첫 화면에 함께 보인다.
              <div className="grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-1">
                <TimelineCard
                  title="지나온 이야기"
                  note="완료된 일정"
                  events={timeline.filter((t) => t.status === '완료')}
                  tone="past"
                />
                <TimelineCard
                  title="앞으로 걸어갈 이야기"
                  note="진행 중인 일정"
                  events={timeline.filter((t) => t.status !== '완료')}
                  tone="ahead"
                />
              </div>
            )}

            {section.slug === 'budget' && <BudgetCard total={site.budgetTotal} items={budget} />}

            {section.slug === 'prayer' && <PrayerCard note={site.prayerNote} prayers={prayers} />}
          </div>
        </div>
      </section>
    </SwipeNavigator>
  );
}
