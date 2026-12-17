"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Board from "@/components/Board";
import { useI18n } from "@/lib/i18n";
import { OPENING_LINES, fenAfter } from "@/lib/openings";
import { explainMove } from "@/lib/coach";
import { Chess } from "chess.js";

type Fam = { name: string; count: number };

export default function OpeningPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const { t, lang } = useI18n();
  const [ply, setPly] = useState(0);
  const [count, setCount] = useState<number | null>(null);
  const [games, setGames] = useState<{ id: number; white: string; black: string; result: string; yr: number; event: string }[]>([]);

  const info = useMemo(() => {
    const known = OPENING_LINES.find((o) => o.slug === slug);
    if (known) return known;
    const name = slug.split("-").map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(" ");
    return { slug, name, moves: ["e4", "e5"], blurb: { en: "", zh: "" } };
  }, [slug]);

  const { fen, last } = useMemo(() => fenAfter(info.moves.slice(0, ply)), [info.moves, ply]);

  useEffect(() => {
    fetch("/api/openings").then((r) => r.json()).then((d) => {
      const fams: Fam[] = d.openings || [];
      const f = fams.find((x) => x.name.toLowerCase() === info.name.toLowerCase());
      setCount(f ? f.count : 0);
    }).catch(() => setCount(0));
    const sp = new URLSearchParams({ opening: info.name, per: "8" });
    fetch(`/api/games?${sp.toString()}`).then((r) => r.json()).then((d) => setGames(d.games || [])).catch(() => setGames([]));
  }, [info.name]);

  const steps = info.moves.map((san, i) => {
    const before = fenAfter(info.moves.slice(0, i)).fen;
    const c = new Chess(before);
    const mv = c.move(san);
    const why = explainMove(before, { san: mv.san, from: mv.from, to: mv.to, piece: mv.piece, captured: mv.captured, promotion: mv.promotion, flags: mv.flags }, lang);
    return { san: mv.san, why };
  });

  return (
    <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">
      <div className="workspace workspace-two">
        <div>
          <div className="mx-auto max-w-[34rem]">
            <Board fen={fen} highlights={last ? [last[0], last[1]] : []} ariaLabel={lang === "zh" ? ((info as { zh?: string }).zh || info.name) : info.name} coordsOutside />
          </div>
          <div className="mx-auto mt-4 flex max-w-[34rem] items-center justify-center gap-3">
            <button className="button h-11 px-5" onClick={() => setPly((p) => Math.max(0, p - 1))} disabled={ply === 0}>{t("game.prev")}</button>
            <button className="button-primary h-11 px-6" onClick={() => setPly((p) => Math.min(info.moves.length, p + 1))} disabled={ply >= info.moves.length}>{t("game.next")}</button>
            <button className="button h-11 px-5" onClick={() => setPly(0)}>{t("game.prev")} ⏮</button>
          </div>
        </div>
        <div className="talk">
          <div>
            <p className="text-sm text-muted">{lang === "zh" ? "开局课程" : "Opening lesson"}</p>
            <h1 className="mt-2 font-display text-5xl leading-none font-bold">{lang === "zh" ? ((info as { zh?: string }).zh || info.name) : info.name}</h1>
            <p className="mt-4 text-lg leading-relaxed text-muted">{lang === "zh" ? info.blurb.zh : info.blurb.en}</p>
            {count !== null && <p className="mt-2 text-sm text-muted">{count.toLocaleString()} {t("openings.games")}</p>}
          </div>
          <div>
            <h2 className="text-xl font-semibold">{t("game.moves")}</h2>
            <ol className="mt-4 space-y-3">
              {steps.map((s, i) => (
                <li key={i} className={`flex gap-3 ${i < ply ? "" : "opacity-50"}`}>
                  <span className="w-12 shrink-0 font-display text-xl font-bold">{i % 2 === 0 ? `${i / 2 + 1}.` : ""} {s.san}</span>
                  <span className="text-muted">{s.why}</span>
                </li>
              ))}
            </ol>
          </div>
          {games.length > 0 && (
            <div>
              <h2 className="text-xl font-semibold">{lang === "zh" ? "大师对局示例" : "Master games with this opening"}</h2>
              <ul className="mt-3 divide-y divide-line">
                {games.map((g) => (
                  <li key={g.id}>
                    <Link href={`/game/${g.id}`} className="flex items-center justify-between gap-3 py-2 hover:text-accent">
                      <span>{g.white} vs {g.black} <span className="text-muted">({g.yr})</span></span>
                      <span className="font-semibold tabular-nums">{g.result}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link className="button mt-4 h-11 px-5" href={`/games?opening=${encodeURIComponent(info.name)}`}>{lang === "zh" ? "查看全部对局" : "See all games"}</Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
