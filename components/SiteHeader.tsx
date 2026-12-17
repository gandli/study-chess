"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";

function Wordmark() {
  return (
    <span aria-label="study.chess" role="img" className="whitespace-nowrap">
      <span aria-hidden="true">
        study
        <span className="mx-[0.045em] inline-block size-[0.15em] bg-accent"></span>
        chess
      </span>
    </span>
  );
}

export default function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { lang, setLang, t } = useI18n();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const linkClass = (active: boolean) =>
    `relative flex items-center px-3 font-medium transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors ${
      active
        ? "text-ink after:bg-accent"
        : "text-muted after:bg-transparent hover:text-ink hover:after:bg-line"
    }`;

  return (
    <header className="relative z-30 border-b border-line bg-page">
      <nav
        className="relative mx-auto flex h-16 cursor-default max-w-[1440px] items-stretch gap-8 px-4 select-none [&_a]:cursor-pointer [&_button]:cursor-pointer sm:px-6"
        aria-label="Main"
      >
        <Link
          href="/"
          className="flex items-center font-display text-3xl leading-none font-bold"
          aria-label={t("nav.home")}
        >
          <Wordmark />
        </Link>
        <ul className="hidden items-stretch gap-1 md:flex">
          <li className="flex">
            <Link href="/games" className={linkClass(pathname.startsWith("/games") || pathname.startsWith("/game/"))} aria-current={pathname.startsWith("/games") ? "page" : undefined}>
              {t("nav.games")}
            </Link>
          </li>
          <li className="flex">
            <Link href="/openings" className={linkClass(pathname.startsWith("/openings"))} aria-current={pathname.startsWith("/openings") ? "page" : undefined}>
              {t("nav.openings")}
            </Link>
          </li>
        </ul>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLang(lang === "zh" ? "en" : "zh")}
            aria-label={t("lang.label")}
            className="hidden"
          >
            {t("lang.switch")}
          </button>
          <Link
            href="/play"
            aria-current={pathname === "/play" ? "page" : undefined}
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-ink px-4 text-sm font-semibold text-on-accent transition-colors hover:bg-accent focus-visible:bg-accent aria-[current=page]:bg-accent"
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5">
              <path d="M5 3.2v9.6L13 8z" fill="currentColor" />
            </svg>
            {t("nav.play")}
          </Link>
          <button
            type="button"
            className="grid size-10 place-items-center rounded-md text-ink transition-colors hover:bg-tint md:hidden"
            aria-expanded={open}
            aria-controls="nav-menu"
            aria-label={t("nav.menu")}
            onClick={() => setOpen((v) => !v)}
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4">
              <path d="M2.5 5h11M2.5 11h11" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </nav>
      {open && (
        <div id="nav-menu" className="border-t border-line bg-page md:hidden">
          <ul className="mx-auto flex max-w-[1440px] flex-col px-4 py-2 sm:px-6">
            <li>
              <Link href="/games" className="flex min-h-11 items-center font-medium">
                {t("nav.games")}
              </Link>
            </li>
            <li>
              <Link href="/openings" className="flex min-h-11 items-center font-medium">
                {t("nav.openings")}
              </Link>
            </li>
            <li>
              <button type="button" onClick={() => { setLang(lang === "zh" ? "en" : "zh"); setOpen(false); }} className="flex min-h-11 w-full items-center text-left font-medium">
                {t("lang.switch")}
              </button>
            </li>
          </ul>
        </div>
      )}
    </header>
  );
}
