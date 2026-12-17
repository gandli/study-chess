"use client";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";

type GameItem = {
  id: number; white: string; black: string; result: string; yr: number; event: string;
  opening: string; whiteelo: number; blackelo: number; movesCount: number;
};
type Summary = { total: number; won: number; drawn: number; lost: number; peak: number } | null;

export default function SearchClient({ initial, games, total, summary, sort }: {
  initial: Record<string, string>;
  games: GameItem[];
  total: number;
  summary: Summary;
  sort: string;
}) {
  const { t, lang } = useI18n();
  const zh = lang === "zh";
  const page = Math.max(1, parseInt(initial.page || "1", 10) || 1);
  const per = 40;
  const totalPages = Math.max(1, Math.ceil(total / per));
  const buildHref = (overrides: Record<string, string>) => {
    const sp = new URLSearchParams();
    const keys = ["player", "opponent", "opening", "side", "result", "from", "to", "event", "q", "elite"];
    for (const k of keys) {
      const v = overrides[k] !== undefined ? overrides[k] : initial[k];
      if (!v) continue;
      if ((k === "side" || k === "result") && v === "any") continue;
      sp.set(k, v);
    }
    const nextSort = overrides.sort !== undefined ? overrides.sort : sort;
    if (nextSort && nextSort !== "strongest") sp.set("sort", nextSort);
    const p = overrides.page !== undefined ? overrides.page : (page > 1 ? String(page) : "");
    if (p && p !== "1") sp.set("page", p);
    const qs = sp.toString();
    return `/games/search${qs ? `?${qs}` : ""}`;
  };
  const title = initial.player || initial.opening || initial.event || initial.q || (zh ? "全部对局" : "all games");
  const sorts: [string, string][] = [
    ["strongest", zh ? "最强棋手" : "Strongest players"],
    ["newest", zh ? "最新" : "Newest"],
    ["oldest", zh ? "最早" : "Oldest"],
    ["shortest", zh ? "最短" : "Shortest"],
  ];
  const score = (g: GameItem, white: boolean) => {
    if (g.result === "1/2-1/2") return { s: "½", won: false };
    if (g.result === "1-0") return white ? { s: "1", won: true } : { s: "0", won: false };
    return white ? { s: "0", won: false } : { s: "1", won: true };
  };
  return (
    <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">
      <h1 className="text-5xl font-semibold sm:text-6xl">{t("games.title")}</h1>
      <p className="mt-2 max-w-prose text-lg text-muted">{t("games.searchSubtitle")}</p>
      <form className="mt-6" action="/games/search">
        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_auto]">
          <div className="relative">
            <label className="mb-1 block text-sm" htmlFor="s-player">{t("games.player")}</label>
            <input id="s-player" className="field" autoComplete="off" spellCheck={false} role="combobox" aria-expanded="false" aria-autocomplete="list" name="player" defaultValue={initial.player || ""} />
          </div>
          <div className="relative">
            <label className="mb-1 block text-sm" htmlFor="s-opponent">{t("games.against")}</label>
            <input id="s-opponent" className="field" autoComplete="off" spellCheck={false} role="combobox" aria-expanded="false" aria-autocomplete="list" name="opponent" defaultValue={initial.opponent || ""} />
          </div>
          <div className="relative">
            <label className="mb-1 block text-sm" htmlFor="s-opening">{t("games.opening")}</label>
            <input id="s-opening" className="field" autoComplete="off" spellCheck={false} role="combobox" aria-expanded="false" aria-autocomplete="list" name="opening" defaultValue={initial.opening || ""} />
          </div>
          <button className="button-primary" type="submit">{t("games.search")}</button>
        </div>
        <details className="mt-2">
          <summary className="inline-flex min-h-10 items-center text-sm text-muted hover:text-ink">{t("games.more")}</summary>
          <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-4 lg:max-w-4xl lg:grid-cols-[1fr_1fr_6rem_6rem_auto]">
            <label className="grid gap-1 text-sm">{t("games.side")}
              <select className="field" name="side" defaultValue={initial.side || "any"}>
                <option value="any">{t("games.either")}</option><option value="white">{t("games.white")}</option><option value="black">{t("games.black")}</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm">{t("games.result")}
              <select className="field" name="result" defaultValue={initial.result || "any"}>
                <option value="any">{t("games.any")}</option><option value="won">{t("games.won")}</option><option value="lost">{t("games.lost")}</option><option value="drawn">{t("games.drew")}</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm">{t("games.from")}<input className="field" inputMode="numeric" pattern="\d{4}" title={zh ? "年份，例如 1985" : "A year, like 1985"} name="from" defaultValue={initial.from || ""} /></label>
            <label className="grid gap-1 text-sm">{t("games.to")}<input className="field" inputMode="numeric" pattern="\d{4}" title={zh ? "年份，例如 2026" : "A year, like 2026"} name="to" defaultValue={initial.to || ""} /></label>
            <label className="col-span-2 flex h-10 items-center gap-2 text-sm lg:col-span-1"><input type="checkbox" className="size-4 accent-accent" name="elite" value="1" defaultChecked={initial.elite === "1"} />{t("games.elite2600")}</label>
          </div>
        </details>
      </form>

      <section className="mt-6 border-t border-line pt-6">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div>
            <h2 id="results" className="text-3xl font-semibold">{title}</h2>
            <p className="mt-1 tabular-nums text-muted">
              {summary
                ? `${summary.total.toLocaleString("en-US")} ${t("games.results")}: ${summary.won.toLocaleString("en-US")} ${zh ? "胜" : "won"}, ${summary.drawn.toLocaleString("en-US")} ${zh ? "和" : "drawn"}, ${summary.lost.toLocaleString("en-US")} ${zh ? "负" : "lost"}. ${zh ? "最高等级分" : "Peak rating"} ${summary.peak}`
                : `${total.toLocaleString("en-US")} ${t("games.results")}`}
            </p>
          </div>
          <nav className="flex flex-wrap items-center gap-1 text-sm" aria-label="Sort by">
            <span className="mr-1 text-muted">{zh ? "排序" : "Sort by"}</span>
            {sorts.map(([key, label]) => (
              <Link key={key} aria-current={sort === key ? "true" : undefined}
                className={sort === key ? "flex min-h-10 items-center rounded-md px-3 bg-tint font-semibold text-accent" : "flex min-h-10 items-center rounded-md px-3 text-muted hover:text-ink"}
                href={buildHref({ sort: key, page: "" })}>{label}</Link>
            ))}
          </nav>
        </div>
        {games.length === 0 ? <p className="mt-6 text-muted">{t("games.noResults")}</p> : (
          <ul className="mt-4 divide-y divide-line border-y border-line bg-surface">
            {games.map((g) => {
              const ws = score(g, true);
              const bs = score(g, false);
              return (
                <li key={g.id}>
                  <Link className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 px-3 py-2.5 hover:bg-tint md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_auto]" href={`/game/${g.id}`}>
                    <span className="grid gap-0.5">
                      <span className="grid grid-cols-[1rem_1fr] gap-2">
                        <span className={`text-right tabular-nums ${ws.won ? "font-semibold" : "text-muted"}`}>{ws.s}</span>
                        <span><span className={ws.won ? "font-semibold" : ""}>{g.white}</span> <span className="text-sm tabular-nums text-muted">{g.whiteelo}</span></span>
                      </span>
                      <span className="grid grid-cols-[1rem_1fr] gap-2">
                        <span className={`text-right tabular-nums ${bs.won ? "font-semibold" : "text-muted"}`}>{bs.s}</span>
                        <span><span className={bs.won ? "font-semibold" : ""}>{g.black}</span> <span className="text-sm tabular-nums text-muted">{g.blackelo}</span></span>
                      </span>
                    </span>
                    <span className="col-span-2 row-start-2 min-w-0 text-sm md:col-span-1 md:row-start-auto">
                      <span className="block">{g.opening}</span>
                      <span className="block text-muted">{g.event}</span>
                    </span>
                    <span className="text-right text-sm tabular-nums">
                      <span className="block font-medium">{g.yr}</span>
                      <span className="block text-muted">{g.movesCount} {zh ? "步" : "moves"}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <nav className="mt-4 flex flex-wrap items-center gap-3" aria-label="Pages">
          <span className="text-sm tabular-nums text-muted">
            {total === 0 ? "0" : `${(page - 1) * per + 1} ${zh ? "至" : "to"} ${Math.min(page * per, total)} ${zh ? "共" : "of"} ${total.toLocaleString("en-US")}`}
          </span>
          {page > 1 && <Link className="button" href={buildHref({ page: String(page - 1) })}>{t("games.prev")}</Link>}
          {page < totalPages && <Link className="button" href={buildHref({ page: String(page + 1) })}>{t("games.next")}</Link>}
        </nav>
      </section>
    </main>
  );
}
