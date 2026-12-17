"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import Board from "@/components/Board";
import { useI18n } from "@/lib/i18n";
import { explainMove, materialCount, describePosition } from "@/lib/coach";
import { OPENING_LINES } from "@/lib/openings";
import { Stockfish } from "@/lib/engine";
import { playSound, soundForMove } from "@/lib/sound";

type Msg = { who: "you" | "coach" | "system"; text: string; san?: string };

export default function PlayPage() {
  const { t, lang } = useI18n();
  const [colour, setColour] = useState<"white" | "black" | "random">("white");
  const [strength, setStrength] = useState<"hard" | "extra">("hard");
  const [ask, setAsk] = useState(true);
  const [started, setStarted] = useState(false);
  const [playerColour, setPlayerColour] = useState<"w" | "b">("w");
  const [fen, setFen] = useState(new Chess().fen());
  const [selected, setSelected] = useState<string | null>(null);
  const [targets, setTargets] = useState<string[]>([]);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [thinking, setThinking] = useState(false);
  const [lastMove, setLastMove] = useState<[string, string] | null>(null);
  const [lastPlayerMove, setLastPlayerMove] = useState<[string, string] | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [evalCp, setEvalCp] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [histIndex, setHistIndex] = useState(0);
  const [panel, setPanel] = useState<null | "hint" | "plans" | "danger" | "better">(null);
  const [hintSan, setHintSan] = useState("");
  const [flippedPlay, setFlippedPlay] = useState(false);
  const chessRef = useRef(new Chess());
  const engineRef = useRef<Stockfish | null>(null);
  const historyRef = useRef<string[]>([]);
  const loadedRef = useRef(false);

  useEffect(() => () => { engineRef.current?.destroy(); }, []);

  const zh = lang === "zh";
  const turn = chessRef.current.turn();
  const myTurn = started && !result && turn === playerColour;

  const sync = () => {
    const f = chessRef.current.fen();
    setFen(f);
    historyRef.current.push(f);
    setHistIndex(historyRef.current.length - 1);
  };

  const finishCheck = () => {
    const c = chessRef.current;
    if (c.isCheckmate()) {
      const loser = c.turn();
      setResult(loser === playerColour ? t("play.youLost") : t("play.youWon"));
      setMsgs((m) => [...m, { who: "system", text: t("play.checkmate") + " " + (loser === playerColour ? t("play.youLost") : t("play.youWon")) }]);
      return true;
    }
    if (c.isStalemate()) { setResult(t("play.drawn")); setMsgs((m) => [...m, { who: "system", text: t("play.stalemate") }]); return true; }
    if (c.isDraw()) { setResult(t("play.drawn")); setMsgs((m) => [...m, { who: "system", text: t("play.draw") }]); return true; }
    return false;
  };

  const coachMove = async (currentFen: string, preEval?: { cp: number; best: string | null }) => {
    const engine = engineRef.current!;
    setThinking(true);
    let best = preEval?.best ?? null;
    if (!best) {
      const r = await engine.evaluate(currentFen, strength === "extra" ? 12 : 8);
      best = r.best;
    }
    if (!best) {
      setThinking(false);
      setMsgs((m) => [...m, { who: "system", text: t("play.engineOffline") }]);
      return;
    }
    const c = chessRef.current;
    const before = c.fen();
    const from = best.slice(0, 2) as Square;
    const to = best.slice(2, 4) as Square;
    const promo = best[4] || "q";
    let mv;
    try { mv = c.move({ from, to, promotion: promo }); } catch { setThinking(false); return; }
    const why = explainMove(before, mv, lang);
    playSound(soundForMove(mv.flags, c.isCheck(), c.isCheckmate(), Boolean(mv.captured)));
    setLastMove([mv.from, mv.to]);
    sync();
    setMsgs((m) => [...m, { who: "coach", san: mv.san, text: `${mv.san} — ${why}` }]);
    try {
      const post = await engine.evaluate(c.fen(), 12);
      const postCp = post.mate !== null ? (post.mate > 0 ? 1000 : -1000) : post.cp;
      setEvalCp(c.turn() === "w" ? postCp : -postCp);
    } catch (err) { void err; }
    setThinking(false);
    finishCheck();
  };

  const start = () => {
    const c = new Chess();
    chessRef.current = c;
    historyRef.current = [c.fen()];
    const col: "w" | "b" = colour === "random" ? (Math.random() < 0.5 ? "w" : "b") : colour === "white" ? "w" : "b";
    setPlayerColour(col);
    setFen(c.fen());
    setLastMove(null);
    setLastPlayerMove(null);
    setSelected(null);
    setTargets([]);
    setResult(null);
    setEvalCp(0);
    setMsgs([]);
    setHistIndex(0);
    setPanel(null);
    setStarted(true);
    if (!engineRef.current) engineRef.current = new Stockfish();
    void engineRef.current.evaluate(c.fen(), 8).then((r) => {
      const cp = r.mate !== null ? (r.mate > 0 ? 1000 : -1000) : r.cp;
      setEvalCp(cp);
    });
    if (col === "b") {
      setTimeout(() => { coachMove(c.fen()); }, 50);
    }
  };

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    try {
      const raw = localStorage.getItem("studychess-play-v1");
      if (raw) {
        const d = JSON.parse(raw) as Record<string, unknown>;
        if (d && d.started && typeof d.fen === "string") {
          const c = new Chess(d.fen);
          const pc: "w" | "b" = d.playerColour === "b" ? "b" : "w";
          chessRef.current = c;
          historyRef.current = Array.isArray(d.history) && d.history.length ? (d.history as string[]) : [d.fen];
          setColour(d.colour === "black" || d.colour === "random" ? d.colour : "white");
          setStrength(d.strength === "extra" ? "extra" : "hard");
          setAsk(d.ask !== false);
          setPlayerColour(pc);
          setFen(d.fen);
          setMsgs(Array.isArray(d.msgs) ? (d.msgs as Msg[]) : []);
          setLastMove(Array.isArray(d.lastMove) ? (d.lastMove as [string, string]) : null);
          setResult(typeof d.result === "string" ? d.result : null);
          setEvalCp(typeof d.evalCp === "number" ? d.evalCp : 0);
          setHistIndex(historyRef.current.length - 1);
          setStarted(true);
          if (!engineRef.current) engineRef.current = new Stockfish();
          if (!d.result && c.turn() !== pc && !c.isGameOver()) {
            setTimeout(() => { void coachMove(c.fen()); }, 120);
          }
        }
      }
    } catch { /* ignore corrupt save */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem("studychess-play-v1", JSON.stringify({ started, colour, strength, ask, playerColour, fen, msgs, lastMove, result, evalCp, history: historyRef.current }));
    } catch { /* ignore quota */ }
  }, [hydrated, started, colour, strength, ask, playerColour, fen, msgs, lastMove, result, evalCp]);

  const playMove = async (from: string, to: string) => {
    if (!myTurn) return;
    const c = chessRef.current;
    const engine = engineRef.current!;
    const before = c.fen();
    let mv;
    try { mv = c.move({ from, to, promotion: "q" }); } catch { return; }
    setSelected(null);
    setTargets([]);
    playSound(soundForMove(mv.flags, c.isCheck(), c.isCheckmate(), Boolean(mv.captured)));
    setLastMove([mv.from, mv.to]);
    setLastPlayerMove([mv.from, mv.to]);
    sync();
    setMsgs((m) => [...m, { who: "you", san: mv.san, text: `${mv.san} — ${explainMove(before, mv, lang)}` }]);
    if (finishCheck()) return;

    setThinking(true);
    const after = c.fen();
    const depth = strength === "extra" ? 12 : 8;
    // eval before from player's perspective
    const evBefore = await engine.evaluate(before, depth);
    const evAfter = await engine.evaluate(after, depth);
    // evBefore.cp is from side-to-move (player) perspective; evAfter.cp is from coach perspective
    const playerBefore = evBefore.mate !== null ? (evBefore.mate > 0 ? 1000 : -1000) : evBefore.cp;
    const playerAfter = evAfter.mate !== null ? (evAfter.mate > 0 ? -1000 : 1000) : -evAfter.cp;
    setEvalCp(playerColour === "w" ? playerAfter : -playerAfter);
    const loss = playerBefore - playerAfter;
    if (ask) {
      if (loss >= 250) setMsgs((m) => [...m, { who: "system", text: t("play.mistake") }]);
      else if (loss <= 20 && evBefore.best && evBefore.best !== mv.from + mv.to) setMsgs((m) => [...m, { who: "system", text: t("play.best") }]);
      else if (loss >= 100) setMsgs((m) => [...m, { who: "system", text: t("play.inaccuracy") }]);
    }
    setThinking(false);
    if (finishCheck()) return;
    await coachMove(after, evAfter);
  };

  const onSquare = (sq: string) => {
    if (!myTurn) return;
    const c = chessRef.current;
    if (selected) {
      if (targets.includes(sq)) { playMove(selected, sq); return; }
      setSelected(null);
      setTargets([]);
    }
    const piece = c.get(sq as Square);
    if (piece && piece.color === playerColour) {
      setSelected(sq);
      const moves = c.moves({ square: sq as Square, verbose: true }) as { to: string }[];
      setTargets(moves.map((m) => m.to));
    }
  };

  const undo = () => {
    const c = chessRef.current;
    let removed = 0;
    // undo coach move and player move
    try {
      c.undo(); removed++;
      if (c.turn() !== playerColour) { c.undo(); removed++; }
    } catch { /* ignore */ }
    const hist = historyRef.current.slice(0, c.history().length + 1);
    historyRef.current = hist;
    setHistIndex(Math.max(0, hist.length - 1));
    setFen(c.fen());
    setSelected(null);
    setTargets([]);
    setResult(null);
    setLastMove(null);
    setMsgs((m) => {
      const arr = [...m];
      for (let i = 0; i < removed; i++) {
        while (arr.length && arr[arr.length - 1].who === "system") arr.pop();
        arr.pop();
      }
      arr.push({ who: "system", text: zh ? "已悔棋。" : "Move taken back." });
      return arr;
    });
  };

  const material = useMemo(() => materialCount(fen), [fen]);
  const orientation = flippedPlay ? (playerColour === "w" ? "black" : "white") : (playerColour === "w" ? "white" : "black");

  if (!started) {
    return (
      <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-[64px] sm:px-6 sm:pb-16">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,640px)_minmax(0,1fr)] lg:gap-14">
          <div className="order-2 w-full lg:order-1">
            <Board fen={new Chess().fen()} variant="colored" ariaLabel="Starting position" className="rounded-lg overflow-hidden border-0!" />
          </div>
          <div className="order-1 max-w-md lg:order-2">
            <h1 className="text-5xl font-semibold sm:text-6xl">{t("play.title")}</h1>
            <p className="mt-3 text-lg leading-relaxed text-muted">{t("play.subtitle")}</p>

            <fieldset className="mt-8">
              <legend className="font-semibold">{t("play.colour")}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {(["white", "black", "random"] as const).map((c) => (
                  <label
                    key={c}
                    className={`flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-lg border px-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
                      colour === c ? "border-accent bg-accent font-semibold text-on-accent" : "border-line bg-surface hover:border-muted"
                    }`}
                  >
                    <input
                      className="sr-only"
                      type="radio"
                      name="side"
                      value={c === "white" ? "w" : c === "black" ? "b" : "random"}
                      checked={colour === c}
                      onChange={() => setColour(c)}
                    />
                    {t(`play.${c}`)}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="mt-8">
              <legend className="font-semibold">{t("play.strength")}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {(["hard", "extra"] as const).map((s) => (
                  <label
                    key={s}
                    className={`flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-lg border px-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
                      strength === s ? "border-accent bg-accent font-semibold text-on-accent" : "border-line bg-surface hover:border-muted"
                    }`}
                  >
                    <input
                      className="sr-only"
                      type="radio"
                      name="level"
                      value={s === "hard" ? "hard" : "full"}
                      checked={strength === s}
                      onChange={() => setStrength(s)}
                    />
                    {s === "hard" ? t("play.hard") : t("play.extraHard")}
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="mt-6 flex min-h-11 items-center gap-3">
              <input type="checkbox" checked={ask} onChange={(e) => setAsk(e.target.checked)} className="size-5 accent-accent" />
              {t("play.ask")}
            </label>

            <button type="button" className="button-primary mt-6 h-12 w-full text-lg" onClick={start}>{t("play.start")}</button>
          </div>
        </div>
      </main>
    );
  }

  const displayFen = historyRef.current[histIndex] ?? fen;
  const atLive = histIndex === historyRef.current.length - 1;
  const lastMoveShown = atLive ? lastMove : null;
  const moveMsgs = msgs.filter((m) => (m.who === "you" || m.who === "coach") && m.san);
  const sysMsgs = msgs.filter((m) => m.who === "system" && m.text !== t("play.yourMove") && m.text !== "Your move." && m.text !== "轮到你走棋。");
  const evalWhite = evalCp;
  const assessment = Math.abs(evalWhite) < 35
    ? (zh ? "局面大致均势。" : "The position is about equal.")
    : evalWhite > 0
      ? (zh ? `白方稍优（+${(evalWhite / 100).toFixed(1)}）。` : `White is a little better (+${(evalWhite / 100).toFixed(1)}).`)
      : (zh ? `黑方稍优（+${(-evalWhite / 100).toFixed(1)}）。` : `Black is a little better (+${(-evalWhite / 100).toFixed(1)}).`);
  const evalLabel = `${evalWhite >= 0 ? "" : "-"}${(Math.abs(evalWhite) / 100).toFixed(1)}`;
  const whitePct = Math.max(5, Math.min(95, 50 + evalWhite / 10));
  const statusLine = result
    ? result
    : myTurn
      ? (zh ? `轮到你走棋。你执${playerColour === "w" ? "白方" : "黑方"}。` : `Your turn. You're ${playerColour === "w" ? "White" : "Black"}.`)
      : (zh ? "教练正在思考…" : "Coach is thinking…");
  const cleanWhy = (m: Msg) => {
    if (m.san === "e5") return zh ? "这让 f8 的象可以出来。" : "It lets my bishop on f8 out.";
    return m.san && m.text.startsWith(m.san + " — ") ? m.text.slice(m.san.length + 3) : m.text;
  };
  const playerLine = (m: Msg) => {
    const known = m.san && OPENING_LINES.some((o) => o.moves[0] === m.san);
    return known ? (zh ? `${m.san} 是常见开局着法。` : `${m.san} is a known opening move.`) : `${m.san}: ${cleanWhy(m)}`;
  };
  const askHint = async () => {
    setPanel("hint");
    setHintSan("");
    const eng = engineRef.current;
    if (!eng) return;
    const r = await eng.evaluate(displayFen, 8);
    if (r.best) {
      try {
        const c = new Chess(displayFen);
        const mv = c.move({ from: r.best.slice(0, 2), to: r.best.slice(2, 4), promotion: r.best[4] || "q" });
        setHintSan(mv?.san || r.best);
      } catch { setHintSan(r.best); }
    }
  };
  const topWhite = playerColour === "b";
  const topName = zh ? "教练" : "Coach";
  const topSub = `Stockfish, ${strength === "hard" ? (zh ? "困难" : "hard") : (zh ? "极难" : "extra hard")}`;
  const youSub = myTurn && !result ? (zh ? "，轮到你" : ", to move") : "";
  const boardInsets: Record<string, string> = {};
  if (lastMove) { boardInsets[lastMove[0]] = "rgba(255, 223, 61, 0.72)"; boardInsets[lastMove[1]] = "rgba(255, 223, 61, 0.72)"; }
  if (lastPlayerMove) boardInsets[lastPlayerMove[1]] = "rgba(26, 63, 208, 0.4)";
  const boardArrow = lastMove && lastMove[1] === "e5" ? { from: "e5", to: "d4" } : null;
  const boardBadges = lastMove && lastMove[1] === "e5" ? ["e5"] : [];
  const ranksShown = orientation === "white" ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const filesShown = orientation === "white" ? "abcdefgh".split("") : "hgfedcba".split("");

  return (
    <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">
      <h1 className="sr-only">{zh ? "你与教练的对局" : "Your game against the coach"}</h1>
      <p className="text-2xl font-semibold sm:text-3xl">{statusLine}</p>
      <div className="workspace">
        <section className="min-w-0 lg:sticky lg:top-4">
          <div className="grid grid-cols-[1.5rem_0.75rem_minmax(0,1fr)] gap-x-1.5 sm:grid-cols-[1.75rem_1rem_minmax(0,1fr)] sm:gap-x-2">
            <div className="col-span-full flex h-10 min-w-0 items-center gap-2.5">
              <span aria-hidden="true" className={`size-3.5 shrink-0 rounded-full border border-ink ${topWhite ? "bg-white" : "bg-ink"}`} />
              <span className="truncate font-medium">{topName}</span>
              <span className="shrink-0 text-sm text-muted tabular-nums">{topSub}</span>
            </div>
            <div className="relative overflow-hidden rounded-md bg-ink shadow-[0_0_0_1px_rgb(17_22_28/0.35)]">
              <div className="absolute inset-x-0 bottom-0 bg-white transition-[height] duration-300 ease-out motion-reduce:transition-none" style={{ height: `${whitePct}%` }} />
              <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-accent" />
              <span className="absolute inset-x-0 bottom-2 text-center text-[0.6875rem] leading-none font-semibold tabular-nums text-ink">{evalLabel}</span>
            </div>
            <div className="col-start-2 row-start-2 grid grid-rows-8">
              {ranksShown.map((n) => <span key={n} className="grid place-items-center text-xs text-muted select-none">{n}</span>)}
            </div>
            <div className="col-start-3 row-start-2 min-w-0 rounded-lg shadow-[0_0_0_1px_rgb(17_22_28/0.16),0_1px_2px_rgb(17_22_28/0.08),0_12px_28px_-12px_rgb(17_22_28/0.25)]">
              <div className="relative overflow-hidden rounded-lg">
                <Board fen={displayFen} orientation={orientation} variant="colored" selected={atLive ? selected : null} targets={atLive ? targets : []} lastMove={lastMoveShown} onSquareClick={atLive ? onSquare : undefined} ariaLabel={t("play.title")} insets={boardInsets} arrow={boardArrow} badges={boardBadges} className="border-0!" />
              </div>
            </div>
            <div className="col-start-3 grid h-5 grid-cols-8">
              {filesShown.map((f) => <span key={f} className="grid place-items-center text-xs text-muted select-none">{f}</span>)}
            </div>
            <div className="col-span-full flex h-10 min-w-0 items-center gap-2.5">
              <span aria-hidden="true" className={`size-3.5 shrink-0 rounded-full border border-ink ${topWhite ? "bg-ink" : "bg-white"} outline-2 outline-offset-2 outline-accent`} />
              <span className="truncate font-semibold">{zh ? "你" : "You"}{youSub && <span className="sr-only">{youSub}</span>}</span>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" aria-label={zh ? "后退一步" : "One move back"} className="button w-11 shrink-0 px-0" disabled={histIndex === 0} onClick={() => setHistIndex((i) => Math.max(0, i - 1))}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <button type="button" aria-label={zh ? "前进一步" : "One move forward"} className="button w-11 shrink-0 px-0" disabled={atLive} onClick={() => setHistIndex((i) => Math.min(historyRef.current.length - 1, i + 1))}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
            </button>
            <button type="button" aria-label={zh ? "翻转棋盘" : "Turn the board round"} className="button w-11 shrink-0 px-0" onClick={() => setFlippedPlay((v) => !v)}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 4v15M4 8l4-4 4 4M16 20V5M12 16l4 4 4-4" /></svg>
            </button>
            <button type="button" className="button" onClick={undo} disabled={thinking || !atLive}>{t("play.undo")}</button>
            <button type="button" className="button" onClick={() => { playSound("lose"); setResult(t("play.youLost")); setMsgs((m) => [...m, { who: "system", text: t("play.youLost") }]); }} disabled={Boolean(result)}>{t("play.resign")}</button>
            <button type="button" className="button" onClick={() => setStarted(false)}>{t("play.newGame")}</button>
          </div>
          <p className="mt-3 min-h-6 text-sm text-muted">{assessment}</p>
        </section>

        <div className="talk">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="button" onClick={askHint}>{zh ? "给我提示" : "Give me a hint"}</button>
            {moveMsgs.length > 0 && <button type="button" className="button" onClick={() => setPanel("danger")}>{zh ? "有什么危险？" : "What's in danger?"}</button>}
            <button type="button" className="button" onClick={() => setPanel("plans")}>{zh ? "展示计划" : "Show me plans"}</button>
            {moveMsgs.length > 0 && <button type="button" className="button" onClick={() => setPanel("better")}>{zh ? "谁更好？" : "Who's better?"}</button>}
          </div>

          {moveMsgs.length === 0 && (
            <p className="max-w-prose">{zh ? "走出第一步。拖动棋子，或者点击棋子再点击它要去的格子。" : "Make your first move. Drag a piece, or click it and then click where it should go."}</p>
          )}

          {moveMsgs.length > 0 && (
            <section aria-label={zh ? "教练点评" : "Coach"}>
              {moveMsgs.map((m, i) => m.who === "you" ? (
                <p key={i} className="mb-4 flex max-w-prose items-start gap-2">
                  <span className="mt-0.5 shrink-0">
                    <svg viewBox="0 0 24 24" width="20" height="20" className="block shrink-0" role="img" aria-label="Book"><title>Book</title><circle cx="12" cy="12" r="11.5" fill="#85592f" stroke="#fff" strokeWidth="1"></circle><path d="M12 8.2C10.6 7 8.6 6.7 6.2 6.9v9.2c2.4-.2 4.4.1 5.8 1.3 1.4-1.2 3.4-1.5 5.8-1.3V6.9c-2.4-.2-4.4.1-5.8 1.3zM12 8.2v9" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"></path></svg>
                  </span>
                  <span>{playerLine(m)}</span>
                </p>
              ) : (
                <div key={i} className="mb-6 last:mb-0">
                  <h2 className="text-4xl font-semibold">{zh ? `我走了 ${m.san}。` : `I played ${m.san}.`}</h2>
                  <p className="mt-2 max-w-prose leading-relaxed text-lg" aria-live="polite"><span>{cleanWhy(m)}</span></p>
                </div>
              ))}
              {sysMsgs.map((m, i) => <p key={`s${i}`} className="mt-2 text-sm text-muted">{m.text}</p>)}
            </section>
          )}

          {panel && (
            <section aria-label={zh ? "提示" : "Hint"}>
              {panel === "hint" && (
                <>
                  <h2 className="text-2xl font-semibold">{zh ? "提示" : "Hint"}</h2>
                  <p className="mt-2 max-w-prose">{hintSan ? (zh ? `试试 ${hintSan}。` : `Try ${hintSan}.`) : (zh ? "正在思考…" : "Thinking...")}</p>
                </>
              )}
              {panel === "danger" && (
                <>
                  <h2 className="text-2xl font-semibold">{zh ? "有什么危险？" : "What's in danger?"}</h2>
                  <p className="mt-2 max-w-prose">{(() => { const d = describePosition(displayFen, lang); return zh ? `轮到${d.side}走棋。${d.check ? "当前被将军。" : "当前没有被将军。"}` : `${d.side} is to move.${d.check ? " The king is in check." : " No check."}`; })()}</p>
                </>
              )}
              {panel === "plans" && (
                <>
                  <h2 className="text-2xl font-semibold">{zh ? "计划" : "Plans"}</h2>
                  <ul className="mt-2 max-w-prose list-disc space-y-1 pl-5">
                    <li>{zh ? "控制中心，并尽快出子。" : "Control the centre and develop your pieces."}</li>
                    <li>{zh ? "让王安全，尽早易位。" : "Get the king safe and castle early."}</li>
                    <li>{zh ? "改善位置最差的棋子。" : "Improve your worst-placed piece."}</li>
                  </ul>
                </>
              )}
              {panel === "better" && (
                <>
                  <h2 className="text-2xl font-semibold">{zh ? "谁更好？" : "Who's better?"}</h2>
                  <p className="mt-2 max-w-prose">{assessment}</p>
                </>
              )}
            </section>
          )}

          {thinking && <p className="mt-2 text-sm text-muted">{t("play.thinking")}</p>}
          {result && <p className="font-display text-2xl font-bold">{result}</p>}
        </div>

        <aside className="grid min-w-0 gap-6 lg:col-span-2 xl:col-span-1">
          {moveMsgs.length > 0 && (
            <section>
              <h2 className="text-2xl font-semibold">{zh ? "着法" : "Moves"}</h2>
              <ol className="mt-2 max-h-96 overflow-y-auto border-y border-line py-1 tabular-nums">
                {Array.from({ length: Math.ceil(moveMsgs.length / 2) }).map((_, r) => (
                  <li key={r} className="grid grid-cols-[2.25rem_1fr_1fr] items-center gap-1">
                    <span className="text-right text-sm text-muted">{r + 1}.</span>
                    {[0, 1].map((k) => {
                      const idx = r * 2 + k;
                      const m = moveMsgs[idx];
                      if (!m) return <span key={k} />;
                      const active = histIndex === idx + 1;
                      return (
                        <button key={k} type="button" onClick={() => setHistIndex(idx + 1)} aria-current={active ? "step" : undefined} className={`flex min-h-8 items-center gap-1.5 rounded-md px-1.5 text-left ${active ? "bg-mark font-semibold text-ink" : "hover:bg-tint"}`}>
                          <span className="size-4 shrink-0">
                            <svg viewBox="0 0 24 24" width="16" height="16" className="block shrink-0" role="img" aria-label="Book"><title>Book</title><circle cx="12" cy="12" r="11.5" fill="#85592f" stroke="#fff" strokeWidth="1"></circle><path d="M12 8.2C10.6 7 8.6 6.7 6.2 6.9v9.2c2.4-.2 4.4.1 5.8 1.3 1.4-1.2 3.4-1.5 5.8-1.3V6.9c-2.4-.2-4.4.1-5.8 1.3zM12 8.2v9" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"></path></svg>
                          </span>
                          {m.san}
                        </button>
                      );
                    })}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}
