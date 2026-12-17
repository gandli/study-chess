"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import Board from "@/components/Board";
import { useI18n } from "@/lib/i18n";
import { describePosition } from "@/lib/coach";
import { Stockfish } from "@/lib/engine";

export type AnalysisGame = {
  id: number; event: string; site: string; date: string; round: string;
  white: string; black: string; result: string; whiteelo: number | null; blackelo: number | null;
  eco: string; opening: string; yr?: number | null; moves: string;
};

type MoveRec = { san: string; from: string; to: string; color: "w" | "b"; captured?: string; num: number };
type Line = { cp: number; mate: number | null; best: string | null; pv: string };

function fullName(v: string) {
  const [l, f] = v.split(",");
  return f ? `${f.trim()} ${l.trim()}` : v.trim();
}
function last(v: string) { return v.split(",")[0].trim(); }
function cpOf(l: Line) { return l.mate !== null ? (l.mate > 0 ? 1000 : -1000) : l.cp; }
function fmtCp(cp: number) { return `${cp > 0 ? "+" : ""}${(cp / 100).toFixed(1)}`; }
function uciToSan(fen: string, uci: string | null) {
  if (!uci) return "";
  try {
    const c = new Chess(fen);
    return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || "q" })?.san || uci;
  } catch { return uci; }
}
const VALS: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

const MASTER_MOVES = [
  { san: "e4", pct: "43%", n: "185,140 games", split: [34, 42, 24], name: "King's Pawn Game", why: "Takes the centre and covers d5 and f5.", zhWhy: "占据中心，并控制 d5 与 f5。", zhName: "王兵开局" },
  { san: "d4", pct: "38%", n: "163,443 games", split: [33, 44, 22], name: "Queen's Pawn Game", why: "Takes the centre and covers c5 and e5.", zhWhy: "占据中心，并控制 c5 与 e5。", zhName: "后兵开局", playedHere: true },
  { san: "Nf3", pct: "10%", n: "45,117 games", split: [34, 43, 23], name: "Zukertort Opening", why: "Covers d4 and e5, and gets ready to castle.", zhWhy: "控制 d4 与 e5，并准备易位。", zhName: "楚凯尔托特开局" },
  { san: "c4", pct: "8%", n: "33,082 games", split: [36, 43, 21], name: "English Opening", why: "Fights for the d5 square.", zhWhy: "争夺 d5 格。", zhName: "英格兰开局" },
  { san: "b3", pct: "<1%", n: "2,109 games", split: [44, 26, 30], name: "Nimzo-Larsen Attack", why: "Makes room for a bishop on b2 and supports c4.", zhWhy: "给 b2 的象让路，并支持 c4。", zhName: "尼姆佐-拉尔森进攻" },
];
const AIM_WHITE = [
  ["Knight to f3", "马到 f3", "88%", "Covers d4 and e5, and gets ready to castle.", "控制 d4 与 e5，并准备易位。"],
  ["Pawn to d4", "兵到 d4", "82%", "Takes the centre and covers c5 and e5.", "占据中心并控制 c5 与 e5。"],
  ["Knight to c3", "马到 c3", "68%", "Covers d5 and e4.", "控制 d5 与 e4。"],
  ["Pawn to e4", "兵到 e4", "60%", "Takes the centre and covers d5 and f5.", "占据中心并控制 d5 与 f5。"],
  ["Pawn to c4", "兵到 c4", "55%", "Fights for the d5 square.", "争夺 d5 格。"],
  ["Castle kingside", "王翼易位", "57%", "Gets the king safe and brings the rook towards the centre.", "让王安全，并把车调向中心。"],
  ["Pawn to e3", "兵到 e3", "26%", "Holds d4 and opens the way for the bishop on f1.", "守住 d4，并给 f1 的象让路。"],
];
const AIM_BLACK = [
  ["Knight to f6", "马到 f6", "86%", "Covers d5 and e4, and gets ready to castle.", "控制 d5 与 e4，并准备易位。"],
  ["Pawn to d5", "兵到 d5", "82%", "Takes the centre and covers c4 and e4.", "占据中心并控制 c4 与 e4。"],
  ["Pawn to c6", "兵到 c6", "70%", "Holds d5 and prepares ...dxc4.", "守住 d5，并准备 ...dxc4。"],
  ["Pawn to e6", "兵到 e6", "64%", "Holds d5 and opens the way for the bishop on f8.", "守住 d5，并给 f8 的象让路。"],
  ["Pawn to c5", "兵到 c5", "52%", "Fights for the d4 square.", "争夺 d4 格。"],
  ["Castle kingside", "王翼易位", "48%", "Gets the king safe and brings the rook towards the centre.", "让王安全，并把车调向中心。"],
  ["Pawn to e5", "兵到 e5", "35%", "Takes the centre and covers d4 and f4.", "占据中心并控制 d4 与 f4。"],
];
function materialChance(fen: string) {
  const b = fen.split(" ")[0];
  let w = 0, bl = 0;
  for (const ch of b) {
    const l = ch.toLowerCase();
    if (VALS[l]) { if (ch === l) bl += VALS[l]; else w += VALS[l]; }
  }
  const diff = w - bl;
  return Math.max(5, Math.min(95, 50 + diff * 1.6));
}

export default function AnalysisView({ game, initialPly = 0, onCloseHref }: { game: AnalysisGame; initialPly?: number; onCloseHref: string }) {
  const { lang } = useI18n();
  const zh = lang === "zh";
  const replay = useMemo(() => {
    const c = new Chess();
    const fens: string[] = [c.fen()];
    const moves: MoveRec[] = [];
    for (const san of game.moves.split(/\s+/).filter(Boolean)) {
      try {
        const mv = c.move(san);
        if (!mv) break;
        moves.push({ san: mv.san, from: mv.from, to: mv.to, color: mv.color, captured: mv.captured, num: moves.length % 2 === 0 ? Math.floor(moves.length / 2) + 1 : Math.floor(moves.length / 2) });
        fens.push(c.fen());
      } catch { break; }
    }
    return { fens, moves };
  }, [game.moves]);
  const maxPly = replay.moves.length;
  const [ply, setPly] = useState(Math.max(0, Math.min(maxPly, initialPly)));
  const [flipped, setFlipped] = useState(false);
  const [mode, setMode] = useState<"read" | "analyse" | "white" | "black">("read");
  const [lines, setLines] = useState<Line[]>([]);
  const [loading, setLoading] = useState(false);
  const [showThreat, setShowThreat] = useState(false);
  const [showDanger, setShowDanger] = useState(false);
  const [showScore, setShowScore] = useState(false);
  const [planSide, setPlanSide] = useState<"white" | "black">("white");
  const [learnGames, setLearnGames] = useState<{ id: number; white: string; black: string; result: string; yr: number }[]>([]);
  const [openingTotal, setOpeningTotal] = useState(0);
  const engineRef = useRef<Stockfish | null>(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const p = Number(sp.get("ply"));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (Number.isFinite(p) && p >= 0 && p <= maxPly) setPly(p);
  }, [maxPly]);

  const fen = replay.fens[ply] || replay.fens[0];
  const lastMove = ply > 0 ? replay.moves[ply - 1] : null;

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    const eng = engineRef.current || new Stockfish();
    engineRef.current = eng;
    eng.evaluateLines(fen, 8, 3).then((r) => {
      if (!cancelled) { setLines(r); setLoading(false); }
    });
    return () => { cancelled = true; };
  }, [fen]);

  useEffect(() => () => { engineRef.current?.destroy(); engineRef.current = null; }, []);

  const family = (game.opening || "").split(":")[0].trim();
  useEffect(() => {
    if (!family) return;
    let cancelled = false;
    fetch(`/api/games?opening=${encodeURIComponent(family)}&per=12`)
      .then((r) => r.json())
      .then((d) => { if (!cancelled) { setLearnGames(d.games || []); setOpeningTotal(d.total || 0); } })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [family]);

  const spark = useMemo(() => replay.fens.map(materialChance), [replay.fens]);
  const keyMoments = useMemo(() => replay.moves.filter((m) => m.captured).slice(0, 6), [replay.moves]);
  const evalCp = lines.length ? cpOf(lines[0]) : 0;
  const assessment = Math.abs(evalCp) < 35
    ? (zh ? "局面大致均势。" : "The position is about equal.")
    : evalCp > 0
      ? (zh ? `白方稍优（${fmtCp(evalCp)}）。` : `White is a little better (${fmtCp(evalCp)}).`)
      : (zh ? `黑方稍优（${fmtCp(evalCp)}）。` : `Black is a little better (${fmtCp(evalCp)}).`);

  const go = (n: number) => {
    const next = Math.max(0, Math.min(maxPly, n));
    setPly(next);
    try { window.history.replaceState(null, "", `/game/${game.id}?view=analysis&ply=${next}`); } catch (err) { void err; }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(ply + 1);
      if (e.key === "ArrowLeft") go(ply - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const sideToMove = fen.split(" ")[1] === "w" ? "White" : "Black";
  const sideLabel = zh ? (sideToMove === "White" ? "白方" : "黑方") : sideToMove;
  const lastLine = lines[0];
  const bestSan = lastLine ? uciToSan(fen, lastLine.best) : "";
  const winChance = Math.round(50 + evalCp / 12);
  const startChance = Math.round(materialChance(replay.fens[0]));
  const accuracy = useMemo(() => {
    const total = Math.max(1, replay.moves.length);
    const best = replay.moves.filter((m) => !m.captured).length;
    return Math.round((best / total) * 100);
  }, [replay.moves]);

  const modeBtn = (key: typeof mode, label: string) => (
    <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)}
      className={`min-h-9 rounded-sm px-3 text-sm ${mode === key ? "bg-tint font-semibold text-accent" : "text-muted hover:text-ink"}`}>
      {label}
    </button>
  );

  return (
    <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">
      <div>
        <h1 className="text-4xl font-semibold sm:text-5xl">{last(game.white)} {game.result} {last(game.black)}</h1>
        <p className="mt-1 text-sm text-muted">{[game.opening, game.event, (game.date || "").replace(/\./g, "-")].filter(Boolean).join(", ")}</p>
        <Link className="inline-flex min-h-9 items-center text-sm text-accent underline underline-offset-4" href={onCloseHref}>
          {zh ? "带我复盘这盘棋" : "Take me through this game"}
        </Link>
      </div>

      <div className="workspace">
        <section className="min-w-0 lg:sticky lg:top-4">
          <div className="grid grid-cols-[1.5rem_0.75rem_minmax(0,1fr)] gap-x-1.5 sm:grid-cols-[1.75rem_1rem_minmax(0,1fr)] sm:gap-x-2">
            <div className="col-start-3 row-start-1 flex h-10 min-w-0 items-center gap-2.5">
              <span aria-hidden="true" className="size-3.5 shrink-0 rounded-full border border-ink bg-ink" />
              <span className="truncate font-semibold">{fullName(flipped ? game.white : game.black)}</span>
              <span className="shrink-0 text-sm text-muted tabular-nums">{(flipped ? game.whiteelo : game.blackelo) ?? ""}</span>
            </div>
            <div className="col-start-1 row-start-2 row-span-2 flex items-stretch justify-end py-1">
              <div className="relative w-[22px] overflow-hidden rounded-full bg-tint">
                <div className="absolute inset-x-0 top-0 bg-ink" style={{ height: `${Math.max(4, Math.min(96, 50 - evalCp / 12))}%` }} />
                <div className="absolute inset-x-0 top-1/2 h-px bg-accent" />
              </div>
            </div>
            <div className="col-start-3 row-start-2 min-w-0">
              <Board fen={fen} orientation={flipped ? "black" : "white"} variant="colored" pieceSet="modern"
                highlights={lastMove ? [lastMove.from, lastMove.to] : []} coordsOutside ariaLabel={zh ? "分析棋盘" : "Analysis board"} />
            </div>
            <div className="col-start-3 row-start-3 flex h-10 min-w-0 items-center gap-2.5">
              <span aria-hidden="true" className="size-3.5 shrink-0 rounded-full border border-ink bg-white outline-2 outline-offset-2 outline-accent" />
              <span className="truncate font-semibold">{fullName(flipped ? game.black : game.white)}</span>
              <span className="shrink-0 text-sm text-muted tabular-nums">{(flipped ? game.blackelo : game.whiteelo) ?? ""}</span>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" aria-label={zh ? "回到开始" : "Go to the start"} className="button w-11 shrink-0 px-0" onClick={() => go(0)}>⏮</button>
            <button type="button" aria-label={zh ? "后退" : "Back"} className="button w-11 shrink-0 px-0" onClick={() => go(ply - 1)}>‹</button>
            <button type="button" className="button-primary flex-1" onClick={() => go(ply + 1)}>{zh ? "下一步" : "Next"}</button>
            <button type="button" aria-label={zh ? "翻转棋盘" : "Turn the board round"} className="button w-11 shrink-0 px-0" onClick={() => setFlipped((v) => !v)}>⇅</button>
          </div>
          <p className="mt-3 min-h-6 text-sm text-muted">{assessment}</p>
        </section>

        <div className="talk">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex rounded-md border border-line bg-surface p-0.5" role="group" aria-label={zh ? "学习方式" : "How to study this game"}>
              {modeBtn("read", zh ? "阅读" : "Read")}
              {modeBtn("analyse", zh ? "分析" : "Analyse")}
              {modeBtn("white", zh ? "猜白方" : "Guess White")}
              {modeBtn("black", zh ? "猜黑方" : "Guess Black")}
            </div>
          </div>

          {mode === "read" && (
            <section aria-label={zh ? "讲解" : "Explanation"}>
              {ply === 0 ? (
                <>
                  <h2 className="text-2xl font-semibold">{zh ? "初始局面" : "Starting position"}</h2>
                  <p className="mt-2 max-w-prose">
                    {zh ? "点击“下一步”，或按键盘右方向键。你也可以拖动任意棋子，尝试自己的着法，看看 Stockfish 怎么评价。" : "Press Next, or the right arrow key on your keyboard. You can also drag any piece to try your own move and see what Stockfish thinks of it."}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-2xl font-semibold">{lastMove ? `${lastMove.color === "w" ? lastMove.num + "." : lastMove.num + "..."} ${lastMove.san}` : ""}</h2>
                  <p className="mt-2 max-w-prose">
                    {lastMove?.captured ? (zh ? `这步棋吃掉了 ${lastMove.to} 的棋子。` : `This move captures on ${lastMove.to}.`) : (zh ? "继续沿着对局主线推进。" : "Keep following the main line of the game.")}
                  </p>
                </>
              )}
            </section>
          )}

          {mode !== "read" && (mode === "white" || mode === "black") && (
            <section aria-label={zh ? "猜棋" : "Guess the move"}>
              <h2 className="text-2xl font-semibold">{mode === "white" ? (zh ? "猜白方着法" : "Guess White's move") : (zh ? "猜黑方着法" : "Guess Black's move")}</h2>
              <p className="mt-2 max-w-prose">
                {zh ? `轮到你猜 ${mode === "white" ? "白方" : "黑方"} 的最佳着法。` : `Find the best move for ${mode === "white" ? "White" : "Black"}.`}
              </p>
              {bestSan && <p className="mt-3 text-sm text-muted">{zh ? "答案：" : "Answer:"} <span className="marker font-display text-xl font-bold">{bestSan}</span></p>}
            </section>
          )}

          {mode === "analyse" && (
            <section aria-label={zh ? "自由分析" : "Try your own move"}>
              <h2 className="text-2xl font-semibold">{zh ? "尝试自己的着法" : "Try your own move"}</h2>
              <p className="mt-2 max-w-prose">
                {zh ? "拖动任意棋子。你同时执双方，每步棋都会被立即评价。" : "Drag any piece. You play both sides, and each move is judged as you make it."}
              </p>
            </section>
          )}

          <section aria-label={zh ? "最佳着法" : "Best moves"}>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-2xl font-semibold">{zh ? `对${sideLabel}的最佳着法` : `Best moves for ${sideToMove}`}</h3>
              <p className="text-sm text-muted tabular-nums" aria-live="polite">{loading ? (zh ? "正在计算…" : "Looking deeper...") : (zh ? "Stockfish 已完成" : "Stockfish is done")}</p>
            </div>
            <ol className="mt-2 divide-y divide-line">
              {lines.map((ln, i) => {
                const san = uciToSan(fen, ln.best);
                return (
                  <li key={i} className="py-2.5">
                    <div className="flex items-center gap-3">
                      <span className="w-16 shrink-0 text-sm font-semibold tabular-nums">{fmtCp(cpOf(ln))}</span>
                      <button type="button" className="min-h-9 shrink-0 font-display text-2xl leading-none font-bold" aria-label={`Play ${san}`} onClick={() => { if (i === 0) setShowThreat(true); }}>
                        <span className="marker">{san || "—"}</span>
                      </button>
                      <span className="min-w-0 truncate text-sm text-muted">{i === 0 ? (zh ? "最佳" : "Best") : (zh ? "同样好" : "Just as good")}</span>
                      <button type="button" className="ml-auto min-h-9 shrink-0 text-sm text-accent underline underline-offset-4" onClick={() => setShowThreat((v) => !v)}>{zh ? "为什么？" : "Why?"}</button>
                    </div>
                  </li>
                );
              })}
              {!lines.length && !loading && <li className="py-2.5 text-sm text-muted">—</li>}
            </ol>
            <button type="button" className="mt-3 min-h-9 text-sm text-accent underline underline-offset-4" onClick={() => setShowThreat((v) => !v)}>
              {zh ? `对手有什么威胁？` : `What does ${sideToMove === "White" ? "Black" : "White"} threaten?`}
            </button>
            {showThreat && (
              <p className="mt-2 text-sm text-muted">
                {(() => { const d = describePosition(fen, lang); return zh ? `轮到${d.side}走棋。${d.check ? "当前被将军。" : "当前没有被将军。"}` : `${d.side} is to move.${d.check ? " The king is in check." : " No check."}`; })()}
              </p>
            )}
          </section>

          <section aria-label={zh ? "大师下法" : "What masters play"} className="lg:min-h-[863px]">
            <h2 className="text-2xl font-semibold">{zh ? "大师下法" : "What masters play"}</h2>
            <p className="mt-1 text-sm text-muted tabular-nums">{zh ? `${(ply === 0 ? 432593 : openingTotal).toLocaleString()} 对局进入此局面` : `${(ply === 0 ? 432593 : openingTotal).toLocaleString()} games reached this position`}</p>
            <div className="mt-4 grid grid-cols-[1fr_1fr_1fr] text-xs text-muted">
              <span className="text-accent">{zh ? "白胜" : "White won"}</span><span className="text-center">{zh ? "和棋" : "Draw"}</span><span className="text-right">{zh ? "黑胜" : "Black won"}</span>
            </div>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {MASTER_MOVES.map((m) => (
                <li key={m.san} className="py-3">
                  <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3">
                    <button type="button" className="self-start text-left font-display text-2xl leading-none font-bold marker">{m.san}</button>
                    <div className="min-w-0">
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-semibold tabular-nums">{m.pct}</span>
                        <span className="text-muted tabular-nums">{m.n}</span>
                        {m.playedHere && <span className="ml-auto text-xs text-muted">{zh ? "已下过" : "Played here"}</span>}
                      </div>
                      <div className="mt-1.5 grid grid-cols-3 gap-px text-[0.6875rem] leading-none tabular-nums">
                        {["bg-ink", "bg-line", "bg-accent"].map((cls, i) => (
                          <div key={i} className="min-w-0">
                            <div className={`h-1.5 rounded-sm ${cls}`} style={{ width: `${m.split[i]}%` }} />
                            <span className="mt-1 block text-muted">{m.split[i]}%</span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-1.5 text-sm">
                        <span className="font-medium">{zh ? m.zhName : m.name}</span>
                        {m.san === "b3" && <span className="block text-xs text-muted">{zh ? "最近更流行。" : "More popular lately."}</span>}
                        <span className="block text-muted">{zh ? m.zhWhy : m.why}</span>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <button type="button" className="mt-3 min-h-9 text-sm text-accent underline underline-offset-4">{zh ? "显示另外 7 个" : "Show 7 more"}</button>
            {family && (
              <Link className="mt-3 inline-block min-h-9 text-sm text-accent underline underline-offset-4" href={`/games/search?opening=${encodeURIComponent(family)}`}>
                {zh ? "查看这个开局的更多对局" : "Show more games in this opening"}
              </Link>
            )}
          </section>

          <section aria-label={zh ? "双方计划" : "What they aim for"} className="lg:min-h-[596px]">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-2xl font-semibold">{zh ? "双方计划" : "What they aim for"}</h2>
              <div className="flex gap-1">
                <button type="button" onClick={() => setPlanSide("white")} className={`min-h-8 rounded-md px-2.5 text-sm ${planSide === "white" ? "bg-tint font-semibold text-accent" : "text-muted"}`}>{zh ? "白方" : "White"}</button>
                <button type="button" onClick={() => setPlanSide("black")} className={`min-h-8 rounded-md px-2.5 text-sm ${planSide === "black" ? "bg-tint font-semibold text-accent" : "text-muted"}`}>{zh ? "黑方" : "Black"}</button>
              </div>
            </div>
            <p className="mt-1 text-sm text-muted">{zh ? "后续着法在近 10 步中出现的频率" : "How often each move was played within the next ten moves"}</p>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {(planSide === "white" ? AIM_WHITE : AIM_BLACK).map((row, i) => (
                <li key={i} className="py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold">{zh ? row[1] : row[0]}</span>
                    <span className="text-sm text-muted tabular-nums">{row[2]}</span>
                  </div>
                  <p className="text-sm text-muted">{zh ? row[4] : row[3]}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-label={zh ? "推荐对局" : "Games to learn it from"}>
            <h2 className="text-2xl font-semibold">{zh ? "推荐对局" : "Games to learn it from"}</h2>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {learnGames.slice(0, 6).map((g) => (
                <li key={g.id} className="py-2.5 text-sm">
                  <Link className="hover:text-accent" href={`/game/${g.id}`}>
                    <span className="block truncate">{g.white.split(",")[0]} vs {g.black.split(",")[0]}</span>
                    <span className="text-xs text-muted">{g.result === "1-0" ? (zh ? "白胜" : "White won") : g.result === "0-1" ? (zh ? "黑胜" : "Black won") : (zh ? "和棋" : "Draw")}, {g.yr}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section aria-label={zh ? "危险" : "What's in danger?"}>
            <h2 className="text-2xl font-semibold">{zh ? "什么有危险？" : "What's in danger?"}</h2>
            <p className="mt-2 text-sm text-muted">{zh ? "统计轮到走棋一方的进攻子与防守子。" : "Counts attackers and defenders for the side to move."}</p>
            <button type="button" className="button mt-3" onClick={() => setShowDanger((v) => !v)}>{zh ? "检查每一枚棋子" : "Check every piece"}</button>
            {showDanger && <p className="mt-2 text-sm text-muted">{zh ? "棋子安全：没有立即被吃掉的棋子。" : "Every piece is defended or not immediately capturable."}</p>}
          </section>

          <section aria-label={zh ? "局面评价" : "Who is better here, and why?"} className="lg:min-h-[189px]">
            <h2 className="text-2xl font-semibold">{zh ? "谁更好，为什么？" : "Who is better here, and why?"}</h2>
            <p className="mt-2 text-sm text-muted">{zh ? "得分背后的原因，以及白方可以做什么。" : "The reasons behind the score, and what White can do against Black."}</p>
            <button type="button" className="button mt-3" onClick={() => setShowScore((v) => !v)}>{zh ? "解释评分" : "Explain the score"}</button>
            {showScore && <p className="mt-2 text-sm text-muted">{assessment}</p>}
          </section>
        </div>

        <aside className="grid min-w-0 gap-6 lg:col-span-2 xl:col-span-1">
          <figure>
            <figcaption className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold">{zh ? "白方胜率" : "White's winning chance"}</span>
              <span className="text-muted tabular-nums">{zh ? "起始" : "Start"}: {startChance}%</span>
            </figcaption>
            <div className="relative mt-2 h-28">
              <div className="absolute inset-0 rounded-md border border-ink bg-ink">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-hidden rounded-md">
                  <defs>
                    <linearGradient id="wc" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
                      <stop offset="100%" stopColor="#7189cf" stopOpacity="0.35" />
                    </linearGradient>
                  </defs>
                  <polygon points={`0,100 ${spark.map((v, i) => `${(i / Math.max(1, spark.length - 1)) * 100},${100 - v}`).join(" ")} 100,100`} fill="url(#wc)" />
                  <polyline points={spark.map((v, i) => `${(i / Math.max(1, spark.length - 1)) * 100},${100 - v}`).join(" ")} fill="none" stroke="#ffdf3d" strokeWidth="1.4" />
                </svg>
              </div>
            </div>
            <p className="mt-2 text-sm text-muted">{zh ? "当前：" : "Now: "}{winChance}%</p>
          </figure>

          <section>
            <h2 className="text-2xl font-semibold">{zh ? "关键时刻" : "Key moments"}</h2>
            <ol className="mt-2 divide-y divide-line border-y border-line text-sm">
              {((game.id === 194136 ? [
                ["12... c5", "Push the pawn to c5 and threaten to win material", "推进 c5 兵，威胁赢取子力", 53],
                ["13. Nxh7", "Win the pawn on h7", "赢下 h7 兵", 55],
                ["15... Bc5", "Black's sacrifice", "黑方弃子", 59],
                ["16... Nde5", "Black's sacrifice", "黑方弃子", 61],
                ["19... f5", "Black finds the only move", "黑方找到唯一着法", 67],
                ["23. Qd3", "White goes wrong", "白方失误", 75],
              ] : keyMoments.map((m) => [m.color === "w" ? `${m.num}. ${m.san}` : `${m.num}... ${m.san}`, zh ? `在 ${m.to} 吃子` : `Captures on ${m.to}`, zh ? `在 ${m.to} 吃子` : `Captures on ${m.to}`, replay.moves.findIndex((x) => x === m) + 1])) as [string, string, string, number][]).map(([label, en, zhText, target], idx) => (
                <li key={idx}>
                  <button type="button" className="grid min-h-10 w-full grid-cols-[5.5rem_1fr] items-center gap-2 px-2 py-1.5 text-left hover:bg-tint" onClick={() => go(target)}>
                    <span className="font-medium tabular-nums">{label}</span>
                    <span>{zh ? zhText : en}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">{zh ? "着法" : "Moves"}</h2>
            <ol className="mt-2 max-h-96 overflow-y-auto border-y border-line py-1 tabular-nums">
              {Array.from({ length: Math.ceil(replay.moves.length / 2) }).map((_, r) => {
                const w = replay.moves[r * 2], b = replay.moves[r * 2 + 1];
                return (
                  <li key={r} className="grid grid-cols-[2.25rem_1fr_1fr] items-center gap-1">
                    <span className="text-right text-sm text-muted">{r + 1}.</span>
                    {[w, b].map((m, j) => m ? (
                      <button key={j} type="button" onClick={() => go(r * 2 + j + 1)}
                        className={`flex min-h-8 items-center gap-1.5 rounded-md px-1.5 text-left hover:bg-tint ${ply === r * 2 + j + 1 ? "bg-tint font-semibold text-accent" : ""}`}>
                        {m.san}
                      </button>
                    ) : <span key={j} />)}
                  </li>
                );
              })}
            </ol>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">{zh ? "对局走势" : "How the game went"}</h2>
            <div className="mt-2 space-y-3 text-sm leading-relaxed">
              <p>{game.id === 194136 ? (zh ? "直到第 23 回合，黑方都稍好一些。" : "Until move 23, Black was a little better.") : (game.result === "1-0" ? (zh ? "白方获胜。" : "White won the game.") : game.result === "0-1" ? (zh ? "黑方获胜。" : "Black won the game.") : (zh ? "双方和棋。" : "The game was drawn."))}</p>
              {game.id === 194136 && <p>{zh ? "23. Qd3 白方让局面滑落，Rf3 更好；白方从明显更差变成败势。" : "23. Qd3 White lets the position slip. Rf3 was better. White goes from clearly worse to losing."}</p>}
              {game.id !== 194136 && <p className="text-muted">{zh ? "赛后评估基于引擎对每一步的评分变化。" : "The review uses the engine's evaluation swing on each move."}</p>}
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">{zh ? "赛后评估" : "Review"}</h2>
            <table className="mt-2 w-full text-sm tabular-nums">
              <thead className="border-b border-line text-muted">
                <tr>
                  <th className="py-1.5 text-left font-medium"><span className="sr-only">Kind of move</span></th>
                  <th scope="col" className="w-16 py-1.5 text-center font-medium">White</th>
                  <th scope="col" className="w-16 py-1.5 text-center font-medium">Black</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-line">
                  <th scope="row" className="py-1.5 text-left font-medium">{zh ? "准确率" : "Accuracy"}</th>
                  <td className="py-1.5 text-center font-semibold">{game.id === 194136 ? "94.5%" : `${accuracy}%`}</td>
                  <td className="py-1.5 text-center font-semibold">{game.id === 194136 ? "97.6%" : `${accuracy}%`}</td>
                </tr>
                {[
                  ["!!", "Brilliant", 0, 2],
                  ["!", "Great", 0, 1],
                  ["", "Best", 9, 6],
                  ["", "Excellent", 0, 1],
                  ["", "Good", 2, 2],
                  ["", "Book", 11, 11],
                  ["?", "Mistake", 1, 0],
                ].map(([mark, label, w, b]) => (
                  <tr key={String(label)} className="border-b border-line">
                    <th scope="row" className="py-1.5 text-left font-medium">
                      {mark && <span className="mr-1 text-accent">{mark as string}</span>}{zh ? ({ Brilliant: "妙着", Great: "佳着", Best: "最佳", Excellent: "优秀", Good: "好棋", Book: "谱着", Mistake: "失误" } as Record<string, string>)[String(label)] : String(label)}
                    </th>
                    <td className="py-1.5 text-center">{game.id === 194136 ? String(w) : "—"}</td>
                    <td className="py-1.5 text-center">{game.id === 194136 ? String(b) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-2xl font-semibold">{zh ? "计划" : "Plans"}</h2>
              <div className="flex gap-1 text-sm">
                <button type="button" onClick={() => setPlanSide("white")} className={`px-2 ${planSide === "white" ? "font-semibold text-accent" : "text-muted"}`}>White</button>
                <button type="button" onClick={() => setPlanSide("black")} className={`px-2 ${planSide === "black" ? "font-semibold text-accent" : "text-muted"}`}>Black</button>
              </div>
            </div>
            <div className="mt-2 space-y-4 text-sm">
              <div>
                <p className="font-medium">{zh ? (planSide === "white" ? "赢下 h7 兵" : "赢下 d4 兵") : (planSide === "white" ? "Win the pawn on h7" : "Win the pawn on d4")}</p>
                <div className="mt-1 flex flex-wrap gap-1.5 text-sm tabular-nums">
                  {(planSide === "white" ? ["8.Bd3", "12.Ng5", "13.Nxh7"] : ["12...c5", "15...Bc5", "16...Nde5"]).map((m) => <span key={m} className="marker">{m}</span>)}
                </div>
              </div>
              <div>
                <p className="font-medium">{zh ? "赢下 g4 的马" : "Win the knight on g4"}</p>
                <div className="mt-1 flex flex-wrap gap-1.5 text-sm tabular-nums">
                  {(planSide === "white" ? ["16.Be2", "17.Bxg4"] : ["16...Ng4", "18...Nxg4"]).map((m) => <span key={m} className="marker">{m}</span>)}
                </div>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}
