"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS as items, TICKET_URL } from "@/content/nav";

const DESKTOP_CTA =
  "flex h-[37px] w-36 items-center justify-center rounded-lg bg-ds-key2-fill font-heir text-[16px] leading-none text-ds-key1 transition-opacity hover:opacity-85";
const MOBILE_CTA =
  "flex h-12 min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-lg bg-ds-key2-fill px-2 font-heir text-[16px] text-ds-key1";


const isActive = (pathname: string, to: string) =>
  pathname === to || pathname.startsWith(`${to}/`);

/**
 * 시안 규격
 * - 데스크톱: 높이 80px, 메뉴 그룹 gap 48px, CTA 144×37
 * - 메뉴 글자 18px, 활성 메뉴는 밑줄 없이 금색으로만 표시한다 (12/10 확정)
 * - CTA는 홈 카드와 같은 ds-key2-fill 배경에 모서리 8px (12/10 확정)
 * - 모바일(390): 높이 56px, 로고 + 햄버거만 두고 메뉴는 접는다 (docs/mobile-ui.md)
 *
 * 시안의 메뉴 그룹은 중앙에서 16.5px 왼쪽으로 치우쳐 있으나 정렬 오차로 보고
 * 완전 중앙으로 구현한다 — docs/decisions.md 8번.
 * 같은 이유로 좌우 여백을 통일한다(시안은 로고 left:32 / CTA right:18로 비대칭).
 */
export function Header({ supportFormUrl }: { supportFormUrl?: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="sticky top-0 z-[100] bg-ds-bg/95 backdrop-blur-md">
      <nav
        aria-label="주 메뉴"
        className="relative mx-auto flex h-14 max-w-[1920px] items-center gap-6 px-4 xl:h-20 xl:px-8"
      >
        {/*
          시안 90×94 심볼(Figma 코멘트 #24). 원본은 벡터가 아니라 980×1016 PNG 라
          비율 그대로 줄여 쓴다. 높이만 지정하고 폭은 auto 로 두어 원본 비율을 지킨다.
          GNB 높이가 56(모바일)·80(데스크톱)이므로 그 안에 드는 34·44 로 맞췄다.
        */}
        <Link
          href="/"
          aria-label="나지르 홈"
          onClick={close}
          className="tap-target flex shrink-0 items-center"
        >
          <img
            src="/images/logo-symbol.webp"
            alt=""
            width={308}
            height={320}
            className="h-[34px] w-auto xl:h-[44px]"
          />
        </Link>

        {/*
          12/26 QA로 CTA가 두 개(예매·후원, 296px)가 되면서 1280 화면에서는 절대 중앙 메뉴의
          오른쪽 끝(≈1015px)이 CTA 시작(≈952px)을 덮는다. 그래서 xl 에서는 메뉴를 흐름 안에 두고
          간격을 32px로 줄여 CTA가 밀어내게 하고, 자리가 넉넉한 2xl(1536+)부터만 정중앙·48px 간격으로 둔다.
        */}
        <ul className="hidden min-w-0 items-center gap-8 xl:mx-auto xl:flex 2xl:absolute 2xl:left-1/2 2xl:-translate-x-1/2 2xl:gap-12">
          {items.map((it) => {
            const active = isActive(pathname, it.to);
            return (
              <li key={it.to}>
                <Link
                  href={it.to}
                  aria-current={active ? "page" : undefined}
                  className={`whitespace-nowrap font-heir text-[18px] font-bold leading-none tracking-[-0.025em] transition-colors ${
                    active
                      ? "text-ds-key2"
                      : "text-ds-text hover:text-ds-key2"
                  }`}
                >
                  {it.label}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* 예매 바로가기는 후원 바로가기 왼쪽에 같은 모양으로 둔다(12/26 QA). */}
        <div className="ml-auto hidden shrink-0 items-center gap-2 xl:flex 2xl:gap-3">
          <a
            href={TICKET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`${DESKTOP_CTA} shrink-0`}
          >
            예매 바로가기
          </a>
          <a
            href={supportFormUrl ?? "#"}
            target="_blank"
            rel="noopener"
            className={`${DESKTOP_CTA} shrink-0`}
          >
            후원 바로가기
          </a>
        </div>

        {/* 시안 모바일 GNB는 햄버거 24×16 하나뿐이다. */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
          className="tap-target ml-auto flex h-10 w-10 shrink-0 flex-col items-center justify-center gap-[5px] xl:hidden"
        >
          <span aria-hidden className="block h-[2px] w-6 bg-ds-text" />
          <span aria-hidden className="block h-[2px] w-6 bg-ds-text" />
          <span aria-hidden className="block h-[2px] w-6 bg-ds-text" />
        </button>
      </nav>

      {open && (
        <div id="mobile-menu" className="border-t border-ds-text/10 bg-ds-bg px-6 pb-6 pt-2 xl:hidden">
          <ul className="flex flex-col">
            {items.map((it) => {
              const active = isActive(pathname, it.to);
              return (
                <li key={it.to}>
                  <Link
                    href={it.to}
                    onClick={close}
                    aria-current={active ? "page" : undefined}
                    className={`block py-3 font-heir text-[18px] font-bold tracking-[-0.025em] ${
                      active ? "text-ds-key2" : "text-ds-text"
                    }`}
                  >
                    {it.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          {/*
            모바일도 예매 → 후원 순서로 나란히 둔다. 각 버튼이 남은 폭을 반씩 나눠 갖고(flex-1 min-w-0)
            글자가 길어도 줄바꿈되지 않게 해 320px 화면에서도 서로 겹치거나 밖으로 넘치지 않는다.
          */}
          <div className="mt-3 flex gap-2">
            <a
              href={TICKET_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={close}
              className={MOBILE_CTA}
            >
              예매 바로가기
            </a>
            <a
              href={supportFormUrl ?? "#"}
              target="_blank"
              rel="noopener"
              onClick={close}
              className={MOBILE_CTA}
            >
              후원 바로가기
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
