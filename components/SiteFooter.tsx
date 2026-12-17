"use client";
import Link from "next/link";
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

export default function SiteFooter() {
  const { t, lang } = useI18n();
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-end justify-between gap-x-12 gap-y-6 px-4 py-10 sm:px-6">
        <div>
          <p className="font-display text-5xl leading-none font-bold">
            <Wordmark />
          </p>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">{t("footer.tagline")}</p>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
            {lang === "zh" ? (
              <>
                对局：<a className="underline underline-offset-4" href="https://lumbrasgigabase.com/">Lumbra&apos;s Gigabase</a>（Michael Jansen，<a className="underline underline-offset-4" href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a>，已清理并索引），<a className="underline underline-offset-4" href="https://www.pgnmentor.com/">PGN Mentor</a> 与 <a className="underline underline-offset-4" href="https://database.lichess.org/#broadcasts">Lichess 直播</a>。引擎：<a className="underline underline-offset-4" href="https://github.com/nmrugg/stockfish.js">Stockfish.js</a>（GPL-3.0）。
              </>
            ) : (
              <>
                Games: <a className="underline underline-offset-4" href="https://lumbrasgigabase.com/">Lumbra&apos;s Gigabase</a> by Michael Jansen (<a className="underline underline-offset-4" href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a>, cleaned up and indexed here), <a className="underline underline-offset-4" href="https://www.pgnmentor.com/">PGN Mentor</a> and <a className="underline underline-offset-4" href="https://database.lichess.org/#broadcasts">Lichess broadcasts</a>. Engine: <a className="underline underline-offset-4" href="https://github.com/nmrugg/stockfish.js">Stockfish.js</a> (GPL-3.0).
              </>
            )}
          </p>
        </div>
        <nav aria-label={t("footer.nav")} className="flex gap-6">
          <Link className="flex min-h-10 items-center" href="/play">
            <span className="marker">{t("nav.play")}</span>
          </Link>
          <Link className="flex min-h-10 items-center" href="/games">
            <span className="marker">{t("nav.games")}</span>
          </Link>
          <Link className="flex min-h-10 items-center" href="/openings">
            <span className="marker">{t("nav.openings")}</span>
          </Link>
        </nav>
      </div>
    </footer>
  );
}
