import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getContent } from '@/lib/content';
import { CARD_BOX, CARD_TITLE } from '@/components/ui/card';
import { MarkdownText } from '@/components/ui/MarkdownText';
import { FactsCard } from '@/components/about/FactsCard';
import { Synopsis } from '@/components/about/Synopsis';
import { CharacterCards } from '@/components/about/CharacterCards';
import { SectionDots } from '@/components/section/SectionDots';
import { SwipeNavigator } from '@/components/section/SwipeNavigator';
import { getNeighbors } from '@/lib/sectionNav';
import { LetterCarousel } from '@/components/about/LetterCarousel';
import {
  ABOUT_SECTIONS,
  findAboutSection,
  hasLetterCarousel,
  letterAspect,
  type AboutSection,
} from '@/content/about';
import type { AllContent } from '@/content/types';
import { pageMeta } from '@/lib/pageMeta';

export const revalidate = 60;

export function generateStaticParams() {
  return ABOUT_SECTIONS.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const section = findAboutSection(slug);
  if (!section) return {};
  return {
    title: `${section.title} · 〈나지르〉에 대하여`,
    ...pageMeta(`/about/${section.slug}`),
  };
}

/**
 * 좌측 컬럼 본문. 시안은 4개 다 `간단한 설명 간단한 설명…` 더미라(코멘트 #42)
 * 실제 문구가 있는 01·02만 채워 두었다.
 *
 * 03·04 도 관리자에서 채울 수 있다. 다만 기본값은 비어 있다 — 로그라인·시놉시스·인물
 * 설명이 이미 우측에 있어서 아무거나 끌어다 넣으면 같은 문장이 한 화면에 두 번 나온다.
 * 비어 있으면 아래에서 아예 그리지 않으므로 빈 자리가 남지 않는다.
 */
function intro(section: AboutSection, content: AllContent): string {
  switch (section.slug) {
    case 'greeting':
      return content.site.aboutGreeting;
    case 'praysound':
      return `${content.site.praysoundStory1}\n\n${content.site.praysoundStory2}`;
    case 'work':
      return content.site.aboutWork;
    case 'characters':
      return content.site.aboutCharacters;
  }
}

/**
 * 03 작품 소개의 카드 묶음. 두 단(lg 이상)에서는 시놉시스 끝까지 첫 화면에 들어와야 한다.
 * 높이 740 이하에서는 우측 칸만 위로 24px 올린다. 제목과 이동 버튼 자리는 다른 장과 같다.
 * 680 이하에서는 글자 크기를 두고 여백과 행간도 줄인다.
 */
const workCards = [
  'grid gap-[var(--work-gap,12px)]',
  '[@media(min-width:1024px)_and_(max-height:740px)]:-mt-6',
  '[@media(min-width:1024px)_and_(max-height:680px)]:[--work-gap:10px]',
  '[@media(min-width:1024px)_and_(max-height:680px)]:[--work-pad:14px]',
  '[@media(min-width:1024px)_and_(max-height:680px)]:[--work-rule:8px]',
  '[@media(min-width:1024px)_and_(max-height:680px)]:[--work-row:2px]',
  '[@media(min-width:1024px)_and_(max-height:680px)]:[--work-fact:1.4]',
  '[@media(min-width:1024px)_and_(max-height:680px)]:[--work-hr:10px]',
  '[@media(min-width:1024px)_and_(max-height:680px)]:[--work-para:8px]',
  '[@media(min-width:1024px)_and_(max-height:680px)]:[--work-read:1.7]',
].join(' ');

/**
 * 시안 `<나지르>에 대하여` 4개 프레임.
 * 좌측 제목 블록(폭 497, 제목 45px) + 우측 콘텐츠 + 도트 4개 구조가 4개 공통이다.
 *
 * 도트와 화살표는 네 장 모두 제목 바로 아래에 둔다. 본문 길이가 장마다 달라 본문 뒤에
 * 두면 탭을 넘길 때마다 버튼이 움직인다.
 *
 * 03 작품 소개만 lg(1024)부터 두 단이다. 우측에 작품 개요 → 로그라인 → 시놉시스를
 * 쌓으므로, 한 단으로 두면 노트북 첫 화면을 넘는다.
 */
export default async function AboutSectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const section = findAboutSection(slug);
  if (!section) notFound();
  const content = await getContent();
  const { site, characters } = content;

  const isWork = section.slug === 'work';

  const neighbors = getNeighbors(ABOUT_SECTIONS, section.slug, '/about');

  return (
    <SwipeNavigator neighbors={neighbors}>
      <section className="mx-auto max-w-content px-6 xl:px-8 py-[clamp(48px,7vw,88px)] short:py-12">
        <div
          className={`grid xl:grid-cols-[497px_1fr] xl:gap-x-16 ${
            isWork
              ? 'gap-x-8 gap-y-6 lg:grid-cols-[5fr_7fr]'
              : 'gap-x-16 gap-y-12'
          }`}
        >
          <header className="flex flex-col gap-3">
            <p className="font-heir text-[20px] leading-none text-ds-text/70">{section.no}</p>
            <h1 className="font-heir text-[clamp(30px,4vw,45px)] leading-[1.4] tracking-[-0.025em] text-ds-text">
              {section.title}
            </h1>
            <div className="mt-2">
              <SectionDots
                items={ABOUT_SECTIONS}
                activeSlug={section.slug}
                basePath="/about"
                label="〈나지르〉에 대하여"
              />
            </div>
            {/* 비어 있으면 그리지 않는다. 빈 문단이 남으면 제목 아래 여백만 벌어진다. */}
            {intro(section, content).trim() && (
              <MarkdownText className="mt-4 max-w-[586px] break-keep font-desc font-extralight text-[15px] leading-[2] text-ds-text/70">
                {intro(section, content)}
              </MarkdownText>
            )}
          </header>

          <div className="min-w-0">
            {hasLetterCarousel(section.slug) && (
              // xl 에서는 제목보다 위에서 시작한다. 그만큼 글자가 큰 채로 첫 화면에 들어온다.
              // --fit-off 는 이미지 시작 위치 + 조작 줄 40 + 숨 쉴 자리 12 다(LetterCarousel).
              <div className="mx-auto max-w-[634px] [--fit-off:172px] xl:-mt-12 xl:mr-0 short:!-mt-6 short:[--fit-off:156px] xl:max-w-none">
                <LetterCarousel
                  fitViewport
                  letters={content.letters.filter((l) => l.section === section.slug)}
                  label={section.title}
                  aspect={letterAspect(section.slug)}
                />
              </div>
            )}

            {isWork && (
              <div className={workCards}>
                <FactsCard facts={site.facts} />
                <div className={`${CARD_BOX} !py-[var(--work-pad,20px)] border-ds-key2/40`}>
                  <h2 className={`${CARD_TITLE} text-ds-key2`}>로그라인</h2>
                  <p className="mt-3 whitespace-pre-line text-balance break-keep font-read text-[16px] font-normal leading-[var(--work-read,1.8)] tracking-[-0.02em] text-ds-text">
                    {site.logline}
                  </p>
                  <hr className="my-[var(--work-hr,16px)] border-0 border-t border-ds-key2/25" />
                  <h2 className={`${CARD_TITLE} text-ds-key2`}>시놉시스</h2>
                  <Synopsis text={site.synopsis} />
                </div>
              </div>
            )}

            {/*
              시안 인물 카드는 이름 + 설명만 있고 사진이 없다. 반면 요구사항 명세서 21행은
              "이미지 카드 형태"를 요구한다. 사진이 등록된 인물만 사진을 얹어 둘 다 만족시킨다
              — 지금은 전원 미등록이라 화면은 시안과 같고, 관리자가 올리면 카드에 나타난다.
            */}
            {section.slug === 'characters' && <CharacterCards characters={characters} />}
          </div>
        </div>
      </section>
    </SwipeNavigator>
  );
}
