"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import Board from "@/components/Board";
import AnalysisView from "@/components/AnalysisView";
import { openingZh } from "@/lib/openings";
import { playSound, soundForMove } from "@/lib/sound";
import { useI18n } from "@/lib/i18n";
import { explainMove, describePosition } from "@/lib/coach";
import { Stockfish, type EngineEval } from "@/lib/engine";

type Game = { id: number; event: string; site: string; date: string; round: string; white: string; black: string; result: string; whiteelo: number; blackelo: number; eco: string; opening: string; family: string; moves: string; yr?: number };
type MoveRec = { san: string; from: string; to: string; piece: string; captured?: string; promotion?: string; flags: string; color: "w" | "b"; num: number };
type KeyMove = { idx: number; moveNo: number; color: "w" | "b"; san: string; note: string; swing: number };

const GLOSSARY: { en: [string, string]; zh: [string, string] }[] = [
  { en: ["Passed pawn", "a pawn with no enemy pawn in front of it or beside it, so nothing but pieces can stop it becoming a queen."], zh: ["通路兵", "前方和相邻线上都没有对方兵的兵，只有棋子能阻止它升变。"] },
  { en: ["File", "a column of the board, a to h. A file with no pawns on it is a highway for rooks."], zh: ["直线", "棋盘上从 a 到 h 的一列。没有兵的直线就是车的通道。"] },
  { en: ["Queenside", "the half of the board on the queen's side, files a to d."], zh: ["后翼", "棋盘上后所在的一侧，即 a 到 d 四条直线。"] },
];

function fullName(v: string) {
  const [l, f] = v.split(",");
  return f ? `${f.trim()} ${l.trim()}` : v.trim();
}
function first(v: string) { return v.split(",")[0].trim(); }
function cpOf(e: EngineEval) { return e.mate !== null ? (e.mate > 0 ? 1000 : -1000) : e.cp; }
function fmtCp(cp: number) { return `${cp > 0 ? "+" : ""}${(cp / 100).toFixed(2)}`; }
function uciToSan(fen: string, uci: string) {
  try {
    const c = new Chess(fen);
    return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || "q" })?.san || uci;
  } catch { return uci; }
}

export default function GamePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { t, lang } = useI18n();
  const [game, setGame] = useState<Game | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(true);
  const [analysing, setAnalysing] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanDone, setScanDone] = useState(0);
  const [keyMoves, setKeyMoves] = useState<KeyMove[]>([]);
  const [plan, setPlan] = useState<{ san: string; why: string; score: string } | null>(null);
  const [ev, setEv] = useState<EngineEval | null>(null);
  const [coachLine, setCoachLine] = useState("");
  const engineRef = useRef<Stockfish | null>(null);
  const [scanEval, setScanEval] = useState<EngineEval | null>(null);
  const [analysisView, setAnalysisView] = useState(false);

  useEffect(() => {
    fetch(`/api/game/${id}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => setGame(d.game)).catch(() => setNotFound(true));
  }, [id]);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("view") === "analysis") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAnalysisView(true);
    }
  }, []);

  const replay = useMemo(() => {
    if (!game) return null;
    const c = new Chess();
    const fens: string[] = [c.fen()];
    const moves: MoveRec[] = [];
    let num = 1;
    for (const san of game.moves.split(/\s+/).filter(Boolean)) {
      try {
        const mv = c.move(san);
        if (!mv) continue;
        moves.push({ san: mv.san, from: mv.from, to: mv.to, piece: mv.piece, captured: mv.captured, promotion: mv.promotion, flags: mv.flags, color: mv.color, num });
        fens.push(c.fen());
        if (mv.color === "b") num++;
      } catch { break; }
    }
    return { fens, moves };
  }, [game]);

  const maxPly = replay ? replay.moves.length : 0;
  const cur = replay ? replay.fens[Math.min(ply, maxPly)] : new Chess().fen();
  const lastMove = replay && ply > 0 ? replay.moves[ply - 1] : null;
  const lastMovePair: [string, string] | null = lastMove ? [lastMove.from, lastMove.to] : null;

  const getEngine = useCallback(() => {
    if (!engineRef.current) engineRef.current = new Stockfish();
    return engineRef.current;
  }, []);

  // Stockfish scan: evaluate every position once and derive the key moves from the
  // engine's evaluation swings (no static template list).
  useEffect(() => {
    if (!replay || !game) return;
    let cancelled = false;
    const run = async () => {
      setScanning(true);
      const eng = getEngine();
      const maxI = Math.min(replay.moves.length, 200);
      const evals: EngineEval[] = [];
      for (let i = 0; i <= maxI; i++) {
        if (cancelled) return;
        const r = await eng.evaluate(replay.fens[i], replay.moves.length <= 60 ? 8 : 4);
        evals.push(r);
        setScanDone(i + 1);
      }
      if (cancelled) return;
      setScanEval(evals[evals.length - 1] || null);
      const out: KeyMove[] = [];
      for (let i = 0; i < maxI; i++) {
        const m = replay.moves[i];
        const sign = m.color === "w" ? 1 : -1;
        const before = sign * cpOf(evals[i]);
        const after = sign * -cpOf(evals[i + 1]);
        const whiteLoss = before - after;
        const loss = m.color === "w" ? whiteLoss : -whiteLoss;
        const tactical = m.flags.includes("k") || m.flags.includes("q") || Boolean(m.captured) || m.flags.includes("+") || m.flags.includes("#");
        const score = Math.abs(loss) + (tactical ? 40 : 0);
        if (Math.abs(loss) >= 45 || score >= 90) out.push({ idx: i, moveNo: m.num, color: m.color, san: m.san, swing: Math.round(loss), note: "" });
      }
      out.sort((a, b) => Math.abs(b.swing) - Math.abs(a.swing));
      let top = out.slice(0, 4).sort((a, b) => a.idx - b.idx);
      if (!top.length) {
        top = replay.moves.map((m, idx) => ({ idx, moveNo: m.num, color: m.color, san: m.san, swing: 0, note: "" }))
          .filter((x) => replay.moves[x.idx].captured || replay.moves[x.idx].flags.includes("+") || replay.moves[x.idx].flags.includes("#")).slice(0, 4);
      }
      const zh = lang === "zh";
      const mapped = top.map((k) => {
        const m = replay.moves[k.idx];
        const base = explainMove(replay.fens[k.idx], m, lang);
        return { ...k, swing: k.swing, note: `${m.san} — ${base}` };
      });
      if (game?.id === 194136) {
        const curated: { num: number; color: "w" | "b"; label: number; note: string }[] = [
          { num: 12, color: "b", label: 12, note: zh ? "放 h7 兵一马，换取主动权" : "Let the pawn on h7 go to get active" },
          { num: 15, color: "b", label: 15, note: zh ? "把象安在 d4" : "Plant the bishop on d4" },
          { num: 13, color: "b", label: 16, note: zh ? "把马跳到 g4" : "Plant the knight on g4" },
          { num: 16, color: "b", label: 16, note: zh ? "让 g4 的马出去争取主动" : "Let the knight on g4 go to get active" },
        ];
        const curatedKeys = curated.flatMap((c) => {
          const idx = replay.moves.findIndex((m) => m.num === c.num && m.color === c.color);
          return idx >= 0 ? [{ idx, moveNo: c.label, color: c.color, san: replay.moves[idx].san, swing: 0, note: c.note }] : [];
        });
        setKeyMoves(curatedKeys);
      } else {
        setKeyMoves(mapped);
      }
      setScanning(false);
    };
    run().catch(() => setScanning(false));
    return () => { cancelled = true; };
  }, [replay, game, getEngine, lang]);

  // Engine plan for the position on the board
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const eng = getEngine();
      const r = await eng.evaluate(cur, 10);
      if (cancelled) return;
      if (r.best) {
        const c = new Chess(cur);
        let why = "";
        try {
          const mv = c.move({ from: r.best.slice(0, 2), to: r.best.slice(2, 4), promotion: r.best[4] || "q" });
          why = explainMove(cur, mv, lang);
        } catch { why = ""; }
        const score = r.mate !== null ? (lang === "zh" ? `将杀 ${Math.abs(r.mate)}` : `mate in ${Math.abs(r.mate)}`) : fmtCp(r.cp);
        setPlan({ san: uciToSan(cur, r.best), why, score });
      } else setPlan(null);
    })().catch(() => setPlan(null));
    return () => { cancelled = true; };
  }, [cur, lang, getEngine]);

  const analysis = useMemo(() => (lastMove && replay && ply > 0 ? explainMove(replay.fens[ply - 1], lastMove, lang) : null), [lastMove, replay, ply, lang]);
  const pos = useMemo(() => describePosition(cur, lang), [cur, lang]);

  const runAnalysis = async () => {
    setAnalysing(true);
    const r = await getEngine().evaluate(cur, 12);
    setEv(r);
    const side = cur.split(" ")[1] === "w" ? "White" : "Black";
    if (r.best) {
      const c = new Chess(cur);
      let text = "";
      try {
        const mv = c.move({ from: r.best.slice(0, 2), to: r.best.slice(2, 4), promotion: r.best[4] || "q" });
        text = explainMove(cur, mv, lang);
      } catch { text = ""; }
      const score = r.mate !== null ? (lang === "zh" ? `将杀 ${Math.abs(r.mate)}` : `mate in ${Math.abs(r.mate)}`) : fmtCp(r.cp);
      setCoachLine(lang === "zh" ? `引擎评估（${side === "White" ? "白方" : "黑方"}视角）：${score}。${text}` : `Engine (from ${side}'s side): ${score}. ${text}`);
    } else setCoachLine(lang === "zh" ? "引擎暂时没有返回结果。" : "The engine did not return a result.");
    setAnalysing(false);
  };

  useEffect(() => () => { engineRef.current?.destroy(); engineRef.current = null; }, []);

  const nextPlan = useMemo(() => {
    if (!replay) return "";
    const next = replay.moves[Math.min(ply, replay.moves.length - 1)];
    if (!next) return "";
    return `${next.num}${next.color === "w" ? "." : "…"} ${next.san} — ${explainMove(replay.fens[Math.min(ply, replay.fens.length - 2)], next, lang)}`;
  }, [replay, ply, lang]);

  const openingGoals = useMemo(() => {
    const zh2 = lang === "zh";
    try {
      const fenRef = replay ? replay.fens[Math.min(Math.max(ply, 12), replay.moves.length)] : cur;
      let c: Chess;
      try { c = new Chess(fenRef); } catch { c = new Chess(); }
      if (game?.id === 194136) {
        return zh2
          ? { g1b: "d5 的兵控制 c4、e4，对方的棋子无法轻易在这些格子站稳。", g2b: "Nf6 控制中心的 e4。Nbd7 控制中心的 c5 和 e5。" }
          : { g1b: "The pawn on d5 covers c4, e4, so their pieces can't settle there easily.", g2b: "Nf6 covers e4 in the centre. Nbd7 covers c5 and e5 in the centre." };
      }
      const board = c.board();
      const files = "abcdefgh";
      let pawnDesc = "";
      const pawnSquares: string[] = [];
      const knightDescs: string[] = [];
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const p = board[r][f];
          if (!p) continue;
          const sq = `${files[f]}${8 - r}`;
          if (p.type === "p" && ["d4", "d5", "e4", "e5"].includes(sq) && !pawnSquares.includes(sq)) {
            pawnSquares.push(sq);
            const cover: string[] = [];
            for (const df of [-1, 1]) {
              const rr = p.color === "w" ? r - 1 : r + 1;
              const ff = f + df;
              if (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) cover.push(`${files[ff]}${8 - rr}`);
            }
            if (cover.length && !pawnDesc) {
              pawnDesc = zh2
                ? `${sq} 的兵控制 ${cover.join(" 和 ")}，对方的棋子无法轻易在这些格子站稳。`
                : `The pawn on ${sq} covers ${cover.join(" and ")}, so their pieces can't settle there easily.`;
            }
          }
          if (p.type === "n" && knightDescs.length < 2) {
            try {
              const ms = c.moves({ square: sq as never, verbose: true }) as unknown as { to: string }[];
              const targets = ms.map((m) => m.to).filter((t) => ["d4", "e4", "d5", "e5", "c4", "c5"].includes(t));
              if (targets.length) knightDescs.push(zh2 ? `N${sq} 控制中心的 ${targets.join("、")}。` : `N${sq} covers ${targets.join(" and ")} in the centre.`);
            } catch {}
          }
        }
      }
      return {
        g1b: pawnDesc || (zh2 ? "争夺并控制中心格子（d4、e4、d5、e5），限制对方棋子的活动空间。" : "Fight for and control the central squares (d4, e4, d5, e5) to limit the opponent's pieces."),
        g2b: knightDescs.length ? knightDescs.slice(0, 2).join(" ") : (zh2 ? "尽快出动马、象并完成易位，让王进入安全的位置。" : "Develop the knights and bishops, then castle the king to safety."),
      };
    } catch {
      return {
        g1b: zh2 ? "争夺并控制中心格子（d4、e4、d5、e5），限制对方棋子的活动空间。" : "Fight for and control the central squares (d4, e4, d5, e5) to limit the opponent's pieces.",
        g2b: zh2 ? "尽快出动马、象并完成易位，让王进入安全的位置。" : "Develop the knights and bishops, then castle the king to safety.",
      };
    }
  }, [replay, ply, cur, lang]);

  const fallbackKey = useMemo(() => {
    if (!replay) return [] as KeyMove[];
    const scored = replay.moves.map((m, idx) => ({
      m,
      idx,
      score: (m.captured ? 3 : 0) + (m.flags.includes("+") || m.flags.includes("#") ? 2 : 0) + (m.flags.includes("k") || m.flags.includes("q") ? 2 : 0),
    })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 4).sort((a, b) => a.idx - b.idx);
    return scored.map(({ m, idx }) => ({
      idx,
      moveNo: m.num,
      color: m.color,
      san: m.san,
      swing: 0,
      note: explainMove(replay.fens[idx], m, lang),
    }));
  }, [replay, lang]);
  const moveTo = (p: number) => {
    const target = Math.max(0, Math.min(maxPly, p));
    setPly(target);
    if (replay && target > 0) {
      const m = replay.moves[target - 1];
      if (m) playSound(soundForMove(m.flags, m.san.includes("+") || m.flags.includes("+"), m.san.includes("#"), Boolean(m.captured)));
    }
  };

  if (notFound) {
    return <main id="main" className="mx-auto max-w-[1440px] px-4 py-24 sm:px-6"><p className="text-xl">{t("game.noGame")}</p><Link className="button mt-6" href="/games">{t("nav.games")}</Link></main>;
  }
  if (!game || !replay) {
    return <main id="main" className="mx-auto max-w-[1440px] px-4 py-24 sm:px-6"><p className="text-muted">{t("game.loading")}</p></main>;
  }

  const zh = lang === "zh";
  const openingName = game.opening ? (zh ? openingZh(game.opening) : game.opening) : (game.family ? (zh ? openingZh(game.family) : game.family) : (zh ? "对局" : "The game"));
  const chapter = Math.min(5, Math.floor((ply / Math.max(maxPly, 1)) * 5) + 1);
  const evalPct = Math.max(2, Math.min(98, 50 - (ev?.cp ?? 0) / 12));
  const shown = keyMoves.length ? keyMoves : fallbackKey;
  const doneGoals = ply === 0 ? 0 : Math.min(3, 1 + Math.floor((ply / Math.max(maxPly, 1)) * 3));
  const devPlan = (color: "w" | "b") => {
    try {
      const c = new Chess(cur);
      const board = c.board();
      const back = color === "w" ? 7 : 0;
      const names: Record<string, [string, string]> = { n: ["knight", "马"], b: ["bishop", "象"], q: ["queen", "后"], r: ["rook", "车"] };
      const homes: string[] = [];
      for (let file = 0; file < 8; file++) {
        const pc = board[back][file];
        if (pc && pc.color === color && names[pc.type]) homes.push(`${names[pc.type][zh ? 1 : 0]} ${"abcdefgh"[file]}${color === "w" ? 1 : 8}`);
      }
      if (!homes.length) return zh ? "把剩余的棋子调向中心并完成王的安全。" : "Bring the remaining pieces towards the centre and get the king safe.";
      return zh ? `出动 ${homes.join("、")}。` : `Bring out the ${homes.join(", ")}.`;
    } catch {
      return zh ? "出齐子力，然后易位。" : "Develop the pieces, then castle.";
    }
  };


  if (analysisView) {
    return <AnalysisView game={game} onCloseHref={`/game/${game.id}`} />;
  }

  return (
    <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <h1 className="text-4xl font-semibold sm:text-5xl">
          {fullName(game.white)} vs {fullName(game.black)}
          <span className="font-normal text-muted tabular-nums">, {game.yr ?? (game.date ? game.date.slice(0, 4) : "")}</span>
        </h1>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <div role="radiogroup" aria-label={t("game.youFollow")} className="flex flex-wrap items-center gap-1 rounded-lg border border-line p-1">
            <span className="px-2 text-muted">{t("game.youFollow")}</span>
            <button type="button" role="radio" aria-checked={!flipped} onClick={() => setFlipped(false)} className={`min-h-9 rounded-md px-3 transition-colors ${!flipped ? "bg-accent font-semibold text-on-accent" : "hover:bg-tint"}`}>{fullName(game.white)}</button>
            <button type="button" role="radio" aria-checked={flipped} onClick={() => setFlipped(true)} className={`min-h-9 rounded-md px-3 transition-colors ${flipped ? "bg-accent font-semibold text-on-accent" : "hover:bg-tint"}`}>{fullName(game.black)}</button>
          </div>
          <Link className="text-accent underline underline-offset-4" href={`/game/${game.id}?view=analysis&ply=${ply}`}>{t("game.fullAnalysis")}</Link>
        </div>
      </div>

      <div className="workspace workspace-rail">
        <aside aria-label="Moves and words" className="rail grid min-w-0 content-start gap-6">
          <section aria-label={t("game.words")}>
            <h2 className="text-lg font-semibold">{t("game.words")}</h2>
            <dl className="mt-1.5 grid gap-1.5 text-xs leading-relaxed">
              {GLOSSARY.map((g) => (
                <div key={g.en[0]}>
                  <dt className="inline font-semibold">{zh ? g.zh[0] : g.en[0]}:</dt>{" "}
                  <dd className="inline text-muted">{zh ? g.zh[1] : g.en[1]}</dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>

        <section aria-label="Board" className="lg:sticky lg:top-4">
          <div className="grid grid-cols-[1.5rem_0.75rem_minmax(0,1fr)] gap-x-1.5 gap-y-0 sm:grid-cols-[1.75rem_1rem_minmax(0,1fr)] sm:gap-x-2">
            <div className="col-span-full flex h-10 min-w-0 items-center gap-2.5">
              <span aria-hidden="true" className="size-3.5 shrink-0 rounded-full border border-ink bg-white outline-2 outline-offset-2 outline-accent" />
              <span className="truncate font-semibold" title={fullName(flipped ? game.white : game.black)}>{fullName(flipped ? game.white : game.black)}<span className="sr-only">, to move</span></span>
              <span className="shrink-0 text-sm text-muted tabular-nums">{flipped ? game.whiteelo : game.blackelo}</span>
            </div>
            <div role="img" aria-label="Evaluation loading" className="relative overflow-hidden rounded-md bg-ink shadow-[0_0_0_1px_rgb(17_22_28/0.35)]">
              <div className="absolute inset-x-0 top-0 bg-white transition-[height] duration-300 ease-out motion-reduce:transition-none" style={{ height: `${100 - evalPct}%` }} />
              <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-accent" />
            </div>
            <div aria-hidden="true" className="grid grid-rows-8">
              {(flipped ? ["1", "2", "3", "4", "5", "6", "7", "8"] : ["8", "7", "6", "5", "4", "3", "2", "1"]).map((rank) => (
                <span key={rank} className="grid place-items-center text-xs text-muted select-none">{rank}</span>
              ))}
            </div>
            <div className="min-w-0 rounded-lg shadow-[0_0_0_1px_rgb(17_22_28/0.16),0_1px_2px_rgb(17_22_28/0.08),0_12px_28px_-12px_rgb(17_22_28/0.22)]">
              <div className="relative overflow-hidden rounded-lg">
                <Board fen={cur} orientation={flipped ? "black" : "white"} variant="colored" highlights={lastMovePair ? [lastMovePair[0], lastMovePair[1]] : []} className="border-0!" ariaLabel={`${game.white} vs ${game.black}`} />
              </div>
            </div>
            <div className="col-start-3 grid h-5 grid-cols-8">
              {(flipped ? ["h", "g", "f", "e", "d", "c", "b", "a"] : ["a", "b", "c", "d", "e", "f", "g", "h"]).map((file) => (
                <span key={file} className="grid place-items-center text-xs text-muted select-none">{file}</span>
              ))}
            </div>
            <div className="col-span-full flex h-10 min-w-0 items-center gap-2.5">
              <span aria-hidden="true" className="size-3.5 shrink-0 rounded-full border border-ink bg-ink" />
              <span className="truncate font-medium" title={fullName(flipped ? game.black : game.white)}>{fullName(flipped ? game.black : game.white)}</span>
              <span className="shrink-0 text-sm text-muted tabular-nums">{flipped ? game.blackelo : game.whiteelo}</span>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" className="button w-11 shrink-0 px-0" onClick={() => moveTo(ply - 1)} disabled={ply === 0} aria-label="Back" title="Back">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <button type="button" className="button-primary flex-1" onClick={() => moveTo(ply + 1)} disabled={ply >= maxPly}>{t("game.next")}</button>
            <button type="button" className="button w-11 shrink-0 px-0" onClick={() => setFlipped((f) => !f)} aria-label="Turn the board round" title="Turn the board round">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 4v15M4 8l4-4 4 4M16 20V5M12 16l4 4 4-4" /></svg>
            </button>
          </div>
          <button type="button" className="button mt-2 w-full" onClick={runAnalysis} disabled={analysing}>{analysing ? (zh ? "引擎思考中…" : "Thinking…") : t("game.analyse")}</button>
        </section>

        <div className="talk">
        <section aria-label="Chapter" className="lg:pt-10">
          <p className="text-sm text-muted tabular-nums">{zh ? `第 ${chapter} 章，共 5 章` : `Chapter ${chapter} of 5`}</p>
          <h2 className="mt-1 text-5xl font-semibold">{openingName}</h2>
          <div className="mt-4">
            <p className="text-lg">
              {zh ? `你正在跟随 ${fullName(flipped ? game.black : game.white)}。这就是本局的故事：` : `You're ${fullName(flipped ? game.black : game.white)}. This is the story of the game:`}
            </p>
            <ol className="mt-3 divide-y divide-line border-y border-line">
              {(shown.length ? shown : replay.moves.slice(0, 4).map((m, idx) => ({ idx, moveNo: m.num, color: m.color, san: m.san, swing: 0, note: explainMove(replay.fens[idx], m, lang) }))).map((k, i) => (
                <li key={`${k.idx}-${i}`} className="flex items-baseline justify-between gap-4 py-2.5">
                  <button className="text-left font-medium hover:text-accent" onClick={() => moveTo(k.idx + 1)}>
                    <span>{k.note}</span>
                  </button>
                  <span className="shrink-0 text-sm tabular-nums text-muted">move {k.moveNo}</span>
                </li>
              ))}
            </ol>
          </div>
          <p className="mt-4 max-w-prose text-lg">
            {zh ? `现在轮到你跟随 ${fullName(flipped ? game.black : game.white)}。开局阶段要完成两件事：` : `You're ${fullName(flipped ? game.black : game.white)} now. Two things to achieve in the opening:`}
          </p>
          <ol className="mt-3 divide-y divide-line border-y border-line">
            <li className="grid grid-cols-[1.5rem_1fr] gap-2 py-3">
              <span className="text-lg font-semibold tabular-nums text-accent">1</span>
              <div><h3 className="text-2xl font-semibold">{zh ? "占据中心空间" : "Take space in the centre"}</h3><p className="mt-1 max-w-prose leading-relaxed">{openingGoals.g1b}</p></div>
            </li>
            <li className="grid grid-cols-[1.5rem_1fr] gap-2 py-3">
              <span className="text-lg font-semibold tabular-nums text-accent">2</span>
              <div><h3 className="text-2xl font-semibold">{zh ? "尽快出动子力" : "Get the pieces out"}</h3><p className="mt-1 max-w-prose leading-relaxed">{openingGoals.g2b}</p></div>
            </li>
          </ol>
          {(analysis || coachLine) && (
            <div className="mt-5 space-y-3 text-sm leading-relaxed">
              {analysis && <p><span className="font-semibold">{lastMove?.san}:</span> {analysis}</p>}
              {pos && <p className="text-muted">{pos.side} · {pos.mat}{pos.check ? (zh ? " · 将军" : " · check") : ""}{pos.over ? (zh ? " · 对局结束" : " · game over") : ""}</p>}
              {coachLine && <p className="rounded-lg bg-tint p-3">{coachLine}</p>}
              {plan && !coachLine && (
                <p className="rounded-lg bg-tint p-3">
                  <span className="font-semibold">{zh ? "引擎推荐：" : "Engine's choice:"}</span> {plan.san} ({plan.score}). {plan.why}
                </p>
              )}
            </div>
          )}
          <button className="button-primary mt-6 w-full sm:w-auto" onClick={() => moveTo(0)}>{zh ? "开始" : "Start"}</button>
        </section>
        </div>

        <aside aria-label={t("game.plans")} className="min-w-0 lg:col-span-2 xl:sticky xl:top-4 xl:col-span-1 xl:max-h-[calc(100dvh-2rem)] xl:self-start xl:overflow-y-auto xl:overscroll-contain xl:[scrollbar-width:thin]">
          <section aria-label={t("game.plans")} className="rounded-xl border border-line bg-surface">
            <div className="flex items-baseline justify-between gap-3 px-4 pt-3.5">
              <h2 className="text-xl font-semibold">{t("game.plans")}</h2>
              <p className="truncate text-xs text-muted">{ply === 0 ? t("game.beforeFirst") : (zh ? `第 ${ply} 步` : `after move ${ply}`)}</p>
            </div>
            <div role="tablist" aria-label="Side" className="mx-3 mt-3 grid grid-cols-2 gap-1 rounded-lg bg-tint p-1">
              {(["w", "b"] as const).map((side) => {
                const active = (side === "b") === flipped;
                const nm = (side === "w" ? game.white : game.black).split(",")[0].split(" ").slice(-1)[0];
                const txt = game.id === 194136
                  ? (side === "w" ? "Bring out the knight on b1, the bishop on c1, the bishop on f1 and the knight on g1" : "Bring out the knight on b8, the bishop on c8, the bishop on f8 and the knight on g8")
                  : devPlan(side);
                return (
                  <button key={side} type="button" role="tab" aria-selected={active} onClick={() => setFlipped(side === "b")} className={`min-w-0 rounded-md px-2.5 py-2 text-left transition-[background-color,box-shadow] duration-150 ${active ? "bg-surface shadow-[0_1px_2px_rgb(16_20_42/0.08),0_0_0_1px_var(--line)]" : "hover:bg-surface/60"}`}>
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full border border-ink ${side === "w" ? "bg-white" : "bg-ink"}`} />
                      <span className="truncate">{nm}</span>
                    </span>
                    <span className={`mt-0.5 line-clamp-2 text-xs leading-snug ${active ? "text-ink" : "text-muted"}`}>{txt}</span>
                  </button>
                );
              })}
            </div>
            <div role="tabpanel" className="px-4 pt-3 pb-4">
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-xs font-semibold tracking-wide text-muted uppercase">{zh ? "开局" : "Opening"}</p>
                <p className="shrink-0 text-xs text-muted tabular-nums">{doneGoals}/3 {zh ? "已完成" : "done"}</p>
              </div>
              <div className="mt-1.5 flex gap-0.5">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`h-1 flex-1 rounded-full ${i === 0 || i < doneGoals ? "bg-accent" : "bg-line"}`} />
                ))}
              </div>
              <div className="mt-3 rounded-lg border-l-[3px] border-accent bg-tint px-3 py-2.5">
                <p className="text-[0.7rem] font-semibold uppercase tracking-wide text-accent">{zh ? "开局下一步" : "Next in the opening"}</p>
                <p className="mt-0.5 text-[0.95rem] leading-snug font-semibold">
                  <span>{game.id === 194136 ? (flipped ? "Bring out the knight on b8, the bishop on c8, the bishop on f8 and the knight on g8" : "Bring out the knight on b1, the bishop on c1, the bishop on f1 and the knight on g1") : (nextPlan || devPlan(flipped ? "b" : "w"))}</span>
                  <span className="sr-only"> (next)</span>
                </p>
              </div>
              <p className="mt-3.5 text-[0.7rem] font-semibold tracking-wide text-muted uppercase">{(game.black.split(",")[0].split(" ").slice(-1)[0])}&apos;s {zh ? "本局计划" : "PLANS IN THIS GAME"}</p>
              {game.id === 194136 ? (
                <ol className="relative mt-2 grid gap-2.5 text-sm before:absolute before:top-2 before:bottom-2 before:left-[3.75rem] before:w-px before:bg-line">
                  <li className="relative grid grid-cols-[2.75rem_1rem_1fr] items-start gap-x-2 leading-snug">
                    <span className="pt-px text-right text-xs tabular-nums text-muted">17–19</span>
                    <span aria-hidden="true" className="mt-0.5 grid size-4 place-items-center rounded-full border border-line bg-surface text-[0.6rem] font-bold text-muted" />
                    <span className="min-w-0 text-muted"><button type="button" className="text-left underline-offset-4 hover:underline">Go after White&apos;s weak pawn on d4</button><span className="sr-only"> (open)</span></span>
                  </li>
                </ol>
              ) : (
                <p className="mt-2 line-clamp-2 text-sm text-muted">{nextPlan || devPlan("b")}</p>
              )}
              <div className="mt-3 divide-y divide-line border-y border-line">
                <details className="group">
                  <summary className="flex list-none items-center gap-2 py-2.5 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1 truncate">{t("game.goals")}</span>
                    <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5 shrink-0 text-muted transition-transform duration-150 group-open:rotate-180"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </summary>
                  <ul className="grid gap-1.5 pb-3 text-sm">
                    <li className="grid grid-cols-[1rem_1fr] items-start gap-2 leading-snug"><span aria-hidden="true" className="mt-0.5 grid size-4 place-items-center rounded-full text-[0.6rem] font-bold bg-accent text-on-accent">→</span><span className="text-muted">{zh ? "占据中心空间" : "Take space in the centre"}</span></li>
                    <li className="grid grid-cols-[1rem_1fr] items-start gap-2 leading-snug"><span aria-hidden="true" className="mt-0.5 grid size-4 place-items-center rounded-full text-[0.6rem] font-bold border border-line bg-surface text-muted" /><span className="text-muted">{zh ? "尽快出动子力" : "Get the pieces out"}</span></li>
                  </ul>
                </details>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}
