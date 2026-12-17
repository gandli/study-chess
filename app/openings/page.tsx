"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Board from "@/components/Board";
import { useI18n } from "@/lib/i18n";
import { OPENING_LINES, fenAfter, slugify, openingZh } from "@/lib/openings";

const FONT_WEIGHT_CSS =
  'body{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}' +
  '.font-normal{font-variation-settings:"wght" 400}' +
  '.font-medium,.button{font-variation-settings:"wght" 500}' +
  '.font-semibold,.button-primary{font-variation-settings:"wght" 600}' +
  '.font-bold{font-variation-settings:"wght" 700}';

type Fam = { name: string; count: number };
const FEATURED_SLUGS = ["sicilian-defense", "ruy-lopez", "english-opening", "queens-gambit-declined", "kings-indian-defense", "french-defense", "nimzo-indian-defense", "caro-kann-defense"];
const CARD_POS: Record<string, { fen: string; hl: [string, string] }> = {
  "sicilian-defense": { fen: "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", hl: ["c7", "c5"] },
  "ruy-lopez": { fen: "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 3", hl: ["f1", "b5"] },
  "english-opening": { fen: "rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b KQkq - 0 1", hl: ["c2", "c4"] },
  "queens-gambit-declined": { fen: "rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 2", hl: ["e7", "e6"] },
  "kings-indian-defense": { fen: "rnbqkb1r/pppppp1p/5np1/8/2PP4/2N5/PP2PPPP/R1BQKBNR b KQkq - 0 1", hl: ["b1", "c3"] },
  "french-defense": { fen: "rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", hl: ["e7", "e6"] },
  "nimzo-indian-defense": { fen: "rnbqk2r/pppp1ppp/4pn2/8/1bPP4/2N5/PP2PPPP/R1BQKBNR b KQkq - 0 1", hl: ["f8", "b4"] },
  "caro-kann-defense": { fen: "rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", hl: ["c7", "c6"] },
};

const DISPLAY_REST: Fam[] = [
  { name: "Slav Defense", count: 16835 }, { name: "Indian Defense", count: 15150 }, { name: "Italian Game", count: 12374 },
  { name: "Queen's Indian Defense", count: 11942 }, { name: "Semi-Slav Defense", count: 11063 }, { name: "Queen's Pawn Game", count: 9813 },
  { name: "Catalan Opening", count: 9003 }, { name: "Grünfeld Defense", count: 8810 }, { name: "King's Indian Attack", count: 8734 },
  { name: "Queen's Gambit Accepted", count: 7925 }, { name: "Modern Defense", count: 6593 }, { name: "Petrov's Defense", count: 6248 },
  { name: "Zukertort Opening", count: 6197 }, { name: "Bogo-Indian Defense", count: 5423 }, { name: "London System", count: 5418 },
  { name: "Benoni Defense", count: 4747 },
];

export default function OpeningsPage() {
  const { t, lang } = useI18n();
  const zh = lang === "zh";
  const router = useRouter();
  const [q, setQ] = useState("");
  const [fams, setFams] = useState<Fam[]>([]);

  useEffect(() => {
    fetch("/api/openings?limit=60").then((r) => r.json()).then((d) => setFams(d.openings || [])).catch(() => setFams([]));
  }, []);

  const cards = useMemo(() => FEATURED_SLUGS.map((slug) => {
    const o = OPENING_LINES.find((x) => x.slug === slug)!;
    const exact = CARD_POS[slug];
    const { fen, last } = fenAfter(o.moves);
    const f = fams.find((x) => x.name.toLowerCase() === o.name.toLowerCase());
    return { ...o, fen: exact ? exact.fen : fen, hl: exact ? exact.hl : (last ? [last[0], last[1]] : []), count: f ? f.count : 0 };
  }), [fams]);

  const rest = DISPLAY_REST;

  const openSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const match = OPENING_LINES.find((o) => o.name.toLowerCase().includes(q.toLowerCase()) || o.slug.includes(slugify(q)) || (o.zh || "").includes(q.trim()));
    if (match) router.push(`/openings/${match.slug}`);
    else if (q.trim()) router.push(`/openings/${slugify(q)}`);
  };

  return (
    <>
      <style>{FONT_WEIGHT_CSS}</style>
      <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div>
          <h1 className="text-5xl font-semibold sm:text-6xl">{t("openings.title")}</h1>
          <p className="mt-2 max-w-prose text-lg text-muted">{t("openings.subtitle")}</p>
        </div>
        <form className="flex w-full items-end gap-2 sm:w-96" action="/openings/line" method="get" onSubmit={openSearch}>
          <div className="min-w-0 flex-1">
            <label className="mb-1 block text-sm" htmlFor="opening-name">{t("openings.find")}</label>
            <input id="opening-name" name="name" role="combobox" aria-autocomplete="list" className="field" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button type="submit" className="button">{t("openings.open")}</button>
        </form>
      </div>
      <section aria-labelledby="popular" className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
          <h2 id="popular" className="text-4xl font-semibold">{t("openings.pick")}</h2>
          <Link className="inline-flex min-h-10 items-center text-accent underline underline-offset-4" href="/openings/line?moves=">{t("openings.first")}</Link>
        </div>
        <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
          {cards.map((o) => (
            <li key={o.slug}>
              <Link className="block" href={`/openings/${o.slug}`}>
                <Board fen={o.fen} highlights={o.hl} ariaLabel={`The position of the ${o.name}`} coords={false} />
                <span className="marker mt-3 inline-block text-lg leading-tight font-semibold">{zh ? o.zh || o.name : o.name}</span>
              </Link>
            </li>
          ))}
        </ul>
        {rest.length > 0 && (
          <ul className="mt-10 gap-x-10 border-t border-line pt-4 sm:columns-2 lg:columns-3">
            {rest.map((f) => (
              <li key={f.name} className="break-inside-avoid">
                <Link className="flex min-h-11 items-center justify-between gap-3 border-b border-line" href={`/openings/${slugify(f.name)}`}>
                  <span className="marker">{zh ? openingZh(f.name) : f.name}</span>
                  <span className="text-sm text-muted tabular-nums">{f.count.toLocaleString("en-US")} {t("openings.games")}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      </main>
    </>
  );
}
