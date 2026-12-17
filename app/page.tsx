"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Board from "@/components/Board";
import { useI18n } from "@/lib/i18n";
import { FEATURED } from "@/lib/featured";
import { PIECES_NO_SHADOW } from "@/lib/pieces";
import { Chess } from "chess.js";

type HeroPiece = { id: number; color: string; type: string };
type HeroState = { pos: Record<number, [number, number]>; gone: number[]; marks: [number, number][]; trail: string | null };

const TRAIL_SHORT = "0.5,1.5 1.5,2.5 0.5,3.5 0.5,4.5";
const TRAIL_LONG = "0.5,1.5 1.5,2.5 0.5,3.5 0.5,4.5 0.5,5.5 1.5,4.5 2.5,5.5 3.5,6.5 3.5,7.5";

function sqPos(sq: string): [number, number] {
  return ["abcdefgh".indexOf(sq[0]) * 12.5, (8 - Number(sq[1])) * 12.5];
}

function buildHeroData() {
  const moves = (FEATURED.find((g) => g.id === 353367)?.moves || "").split(/\s+/).filter(Boolean);
  const c = new Chess();
  for (let i = 0; i < 46; i++) c.move(moves[i]);
  const pieces: HeroPiece[] = [];
  const map = new Map<string, number>();
  const lastPos: Record<number, [number, number]> = {};
  let nextId = 0;
  for (const row of c.board()) {
    for (const cell of row) {
      if (!cell) continue;
      const id = nextId++;
      pieces.push({ id, color: cell.color, type: cell.type });
      map.set(cell.square, id);
      lastPos[id] = sqPos(cell.square);
    }
  }
  const gone = new Set<number>();
  const snap = (marks: [number, number][], trail: string | null): HeroState => ({
    pos: { ...lastPos },
    gone: [...gone],
    marks,
    trail,
  });
  const initial = snap([], null);
  const states: HeroState[] = [initial, initial];
  const targets = [
    { ply: 46, marks: [sqPos("d1"), sqPos("d4")] as [number, number][], trail: null },
    { ply: 53, marks: [sqPos("a5"), sqPos("a4")] as [number, number][], trail: TRAIL_SHORT },
    { ply: 69, marks: [sqPos("d2"), sqPos("d1")] as [number, number][], trail: TRAIL_LONG },
    { ply: 76, marks: [sqPos("b2"), sqPos("h8")] as [number, number][], trail: TRAIL_LONG },
  ];
  let ti = 0;
  for (let i = 46; i <= 76; i++) {
    const mv = c.move(moves[i]);
    if (!mv) break;
    const pid = map.get(mv.from);
    if (pid !== undefined) {
      map.delete(mv.from);
      const victim = map.get(mv.to);
      if (victim !== undefined) {
        map.delete(mv.to);
        gone.add(victim);
      }
      map.set(mv.to, pid);
      lastPos[pid] = sqPos(mv.to);
      if (mv.promotion) pieces[pid].type = mv.promotion;
    }
    if (ti < targets.length && i === targets[ti].ply) {
      states.push(snap(targets[ti].marks, targets[ti].trail));
      ti++;
    }
  }
  return { pieces, states };
}

const HERO_DATA = buildHeroData();
const OPENING_STYLE = { "--tilt": 56, "--rise": 0 } as React.CSSProperties;
const COACH_FEN = "r1bq1rk1/pp1nbpp1/2p1pn1p/3N2B1/2PP4/P3PN2/1PQ2PPP/R3KB1R w KQ - 0 1";

const CHAMPIONS: [string, string][] = [
  ["Sindarov", "Javokhir Sindarov"],
  ["Gukesh", "Gukesh Dommaraju"],
  ["Ding", "Ding Liren"],
  ["Carlsen", "Magnus Carlsen"],
  ["Anand", "Viswanathan Anand"],
  ["Kramnik", "Vladimir Kramnik"],
  ["Kasparov", "Garry Kasparov"],
  ["Karpov", "Anatoly Karpov"],
  ["Fischer", "Bobby Fischer"],
  ["Petrosian", "Tigran V. Petrosian"],
  ["Tal", "Mikhail Tal"],
  ["Smyslov", "Vassily Smyslov"],
  ["Botvinnik", "Mikhail Botvinnik"],
  ["Euwe", "Max Euwe"],
  ["Alekhine", "Alexander Alekhine"],
  ["Capablanca", "Jose Raul Capablanca"],
  ["Lasker", "Emanuel Lasker"],
  ["Steinitz", "William Steinitz"],
];

export default function Home() {
  const { t } = useI18n();
  const openingRef = useRef<HTMLElement>(null);
  const [card, setCard] = useState(0);

  useEffect(() => {
    const el = openingRef.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sceneCount = HERO_DATA.states.length - 1;
    let frame = 0;
    const update = () => {
      frame = 0;
      const stage = el.firstElementChild as HTMLElement | null;
      if (!stage) return;
      const range = el.offsetHeight - stage.offsetHeight;
      const progress = Math.min(Math.max((parseFloat(getComputedStyle(stage).top) - el.getBoundingClientRect().top) / range, 0), 1);
      const enter = Math.min(progress / 0.24, 1);
      const rise = enter * enter * (3 - 2 * enter);
      el.style.setProperty("--tilt", reduced.matches ? "0" : String(56 * (1 - rise)));
      el.style.setProperty("--rise", String(reduced.matches ? Number(enter === 1) : rise));
      const scene = enter < 1 ? -1 : Math.min(sceneCount - 1, Math.floor(((progress - 0.24) / 0.76) * sceneCount));
      setCard(scene < 0 ? 0 : scene + 1);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    reduced.addEventListener("change", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      reduced.removeEventListener("change", onScroll);
    };
  }, []);

  return (
    <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-[64px] sm:px-6 lg:pb-16">
      <section ref={openingRef} className="opening" style={OPENING_STYLE}>
        <div className="opening-stage">
          <h1 className="opening-name">
            <span aria-label="study.chess" role="img" className="whitespace-nowrap">
              <span aria-hidden="true">
                study<span className="mx-[0.045em] inline-block size-[0.15em] bg-accent"></span>chess
              </span>
            </span>
          </h1>
          <div className="opening-words">
            <div className="opening-card" data-on={card === 0}>
              <p className="font-display text-[clamp(2rem,3.6vw,3.5rem)] leading-[1.02] font-bold tracking-tight text-balance">
                {t("hero.learn")}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link className="button-primary h-12 px-6 text-lg" href="/play">{t("hero.play")}</Link>
                <Link className="button h-12 px-6 text-lg" href="/games">{t("hero.choose")}</Link>
              </div>
            </div>
            <div className="opening-card" data-on={card === 1}>
              <p className="text-muted">Kasparov vs Topalov, 1999</p>
              <h2 className="mt-2 text-[clamp(2.25rem,4.4vw,4.25rem)] leading-none font-bold">{t("hero.white")}</h2>
              <p className="mt-4 max-w-md text-lg leading-relaxed">{t("hero.c1")}</p>
            </div>
            <div className="opening-card" data-on={card === 2}>
              <p className="text-muted">Kasparov vs Topalov, 1999</p>
              <h2 className="mt-2 text-[clamp(2.25rem,4.4vw,4.25rem)] leading-none font-bold">
                <span className="highlight mr-3 inline-block">{t("hero.c2t")}</span>{t("hero.c2")}
              </h2>
              <p className="mt-4 max-w-md text-lg leading-relaxed">{t("hero.c2b")}</p>
            </div>
            <div className="opening-card" data-on={card === 3}>
              <p className="text-muted">Kasparov vs Topalov, 1999</p>
              <h2 className="mt-2 text-[clamp(2.25rem,4.4vw,4.25rem)] leading-none font-bold">
                <span className="highlight mr-3 inline-block">{t("hero.c3t")}</span>{t("hero.c3")}
              </h2>
              <p className="mt-4 max-w-md text-lg leading-relaxed">{t("hero.c3b")}</p>
            </div>
            <div className="opening-card" data-on={card === 4}>
              <p className="text-muted">Kasparov vs Topalov, 1999</p>
              <h2 className="mt-2 text-[clamp(2.25rem,4.4vw,4.25rem)] leading-none font-bold">
                <span className="highlight mr-3 inline-block">{t("hero.c4t")}</span>{t("hero.c4")}
              </h2>
              <p className="mt-4 max-w-md text-lg leading-relaxed">{t("hero.c4b")}</p>
            </div>
            <div className="opening-card" data-on={card === 5}>
              <p className="text-muted">Kasparov vs Topalov, 1999</p>
              <h2 className="mt-2 text-[clamp(2.25rem,4.4vw,4.25rem)] leading-none font-bold">
                <span className="highlight mr-3 inline-block">{t("hero.c5t")}</span>{t("hero.c5")}
              </h2>
              <p className="mt-4 max-w-md text-lg leading-relaxed">{t("hero.c5b")}</p>
              <Link className="button-primary mt-6 h-12 px-6 text-lg" href="/game/353367">{t("hero.go")}</Link>
            </div>
          </div>
          <div className="opening-table">
            <div className="opening-board" aria-label="Position after 23...Qd6, Kasparov vs Topalov, Wijk aan Zee 1999">
              {(() => {
                const hs = HERO_DATA.states[Math.min(card, HERO_DATA.states.length - 1)];
                return (
                  <>
                    {hs.marks.map((m, i) => (
                      <span key={i} className="opening-mark" style={{ left: `${m[0]}%`, top: `${m[1]}%` }} />
                    ))}
                    <svg className="opening-trail" data-on={hs.trail !== null} viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true">
                      <polyline points={hs.trail || "0.5,1.5"} />
                    </svg>
                    <HeroPieces pieces={HERO_DATA.pieces} state={hs} />
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      </section>

      <section className="relative grid items-center gap-10 pt-20 pb-24 lg:grid-cols-12 lg:pt-32" aria-labelledby="coach">
        <div className="lg:col-span-6">
          <h2 id="coach" className="text-5xl leading-none font-bold sm:text-7xl">{t("coach.title")}</h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            {t("coach.p1")} <span className="highlight font-semibold text-ink">Nxd5</span>{t("coach.p2")}
          </p>
          <blockquote className="mt-8 max-w-2xl font-display text-3xl leading-tight font-semibold sm:text-4xl">
            {t("coach.quote")}
          </blockquote>
          <Link className="button-primary mt-9 h-12 px-6 text-lg" href="/play">{t("hero.play")}</Link>
        </div>
        <div className="aspect-square w-full overflow-hidden lg:absolute lg:inset-y-0 lg:right-[calc(50%-50vw)] lg:my-auto lg:w-[min(44vw,44rem)]">
          <div className="w-[160%] -translate-x-[18.75%]">
            <Board pieceSet="modern" fen={COACH_FEN} rings={["c6", "e6"]} highlights={["d5", "c3"]} ariaLabel={t("coach.title")} />
          </div>
        </div>
      </section>

      <section className="border-t border-line pt-20 pb-24" aria-labelledby="library">
        <h2 id="library" className="max-w-5xl text-5xl leading-none font-bold sm:text-7xl">
          432,591 {t("library.title1")} 1749 {t("library.title2")} 2026.
        </h2>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">{t("library.p")}</p>
        <section className="mt-12">
          <ul className="grid grid-cols-2 gap-x-5 gap-y-8 lg:grid-cols-4 lg:gap-x-8">
            {[
              { href: "/game/353367", fen: "b2r3r/k4p1p/p2q1np1/NppP4/3R1Q2/P4PPB/1PP4P/1K2R3 b - - 0 24", hl: ["d4", "d1"], white: "Kasparov", black: "Topalov", yr: 1999, text: "card.1" },
              { href: "/game/352542", fen: "r2qr1k1/5ppp/p4n2/1pbP1bB1/8/N1Nn1B2/PP1Q1PPP/3R1RK1 b - - 0 1", hl: ["b4", "d3"], white: "Karpov", black: "Kasparov", yr: 1985, text: "card.2" },
              { href: "/game/194136", fen: "2rq1rk1/pb3ppN/4p3/1pb1n3/3P1Pn1/P1N5/1PQ1B1PP/R1B2RK1 w - - 3 17", hl: ["d7", "e5"], white: "Aronian", black: "Anand", yr: 2013, text: "card.3" },
              { href: "/game/350819", fen: "4q2k/2r1r1p1/4PR1p/p1p5/P2pQ2P/1P1B1R2/6P1/6K1 w - - 0 1", hl: ["f6", "f5"], white: "Fischer", black: "Spassky", yr: 1972, text: "card.4" },
            ].map((g) => (
              <li key={g.href}>
                <Link className="group block rounded-lg" href={g.href}>
                  <Board pieceSet="modern" fen={g.fen} highlights={g.hl} ariaLabel={`${g.white} vs ${g.black}, ${g.yr}`} />
                  <h3 className="mt-4 text-2xl leading-tight font-semibold group-hover:text-accent">
                    {g.white} vs {g.black}
                    <span className="font-normal text-muted tabular-nums">, {g.yr}</span>
                  </h3>
                  <p className="mt-1.5 leading-relaxed text-muted">{t(g.text)}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <h3 className="mt-20 text-2xl font-semibold">{t("library.champions")}</h3>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1 font-display text-4xl leading-tight font-bold sm:text-6xl">
          {CHAMPIONS.map(([name, full]) => (
            <li key={full}>
              <Link className="marker" href={`/games?player=${encodeURIComponent(full)}`}>{name}</Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function HeroPieces({ pieces, state }: { pieces: HeroPiece[]; state: HeroState }) {
  return (
    <>
      {pieces.map((p) => {
        const xy = state.pos[p.id];
        const isGone = state.gone.includes(p.id);
        return (
          <span key={p.id} className="opening-piece" data-gone={isGone} style={{ left: `${xy[0]}%`, top: `${xy[1]}%` }}>
            <span className="opening-shadow"></span>
            <span className="opening-figure">
              <span
                className="opening-drop"
                dangerouslySetInnerHTML={{ __html: PIECES_NO_SHADOW[`${p.color}${p.type.toUpperCase()}`] || "" }}
              />
            </span>
          </span>
        );
      })}
    </>
  );
}
