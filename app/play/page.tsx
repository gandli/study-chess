"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import Board from "@/components/Board";
import { useI18n } from "@/lib/i18n";
import { explainMove, materialCount } from "@/lib/coach";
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
  const [result, setResult] = useState<string | null>(null);
  const [evalCp, setEvalCp] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const chessRef = useRef(new Chess());
  const engineRef = useRef<Stockfish | null>(null);
  const historyRef = useRef<string[]>([]);
  const loadedRef = useRef(false);

  useEffect(() => () => { engineRef.current?.destroy(); }, []);

  const zh = lang === "zh";
  const turn = chessRef.current.turn();
  const myTurn = started && !result && turn === playerColour;

  const sync = () => {
    setFen(chessRef.current.fen());
    historyRef.current.push(chessRef.current.fen());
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
    setSelected(null);
    setTargets([]);
    setResult(null);
    setEvalCp(0);
    setMsgs([{ who: "system", text: t("play.yourMove") }]);
    setStarted(true);
    if (!engineRef.current) engineRef.current = new Stockfish();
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
    setEvalCp(playerAfter);
    const loss = playerBefore - playerAfter;
    if (ask) {
      if (loss >= 250) setMsgs((m) => [...m, { who: "system", text: t("play.mistake") }]);
      else if (loss <= 20 && evBefore.best && evBefore.best !== mv.from + mv.to) setMsgs((m) => [...m, { who: "system", text: t("play.best") }]);
      else if (loss >= 100) setMsgs((m) => [...m, { who: "system", text: t("play.inaccuracy") }]);
      else setMsgs((m) => [...m, { who: "system", text: t("play.good") }]);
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
    // undo coach move and player move
    try { c.undo(); if (c.turn() !== playerColour) c.undo(); } catch { /* ignore */ }
    setFen(c.fen());
    setSelected(null);
    setTargets([]);
    setResult(null);
    setLastMove(null);
    setMsgs((m) => [...m, { who: "system", text: zh ? "已悔棋。" : "Move taken back." }]);
  };

  const material = useMemo(() => materialCount(fen), [fen]);
  const orientation = playerColour === "w" ? "white" : "black";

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

  return (
    <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-[64px] sm:px-6 sm:pb-16">
      <div className="workspace workspace-two">
        <div>
          <div className="mx-auto max-w-[34rem]">
            <Board fen={fen} orientation={orientation} variant="colored" selected={selected} targets={targets} lastMove={lastMove} onSquareClick={onSquare} ariaLabel={t("play.title")} coordsOutside />
          </div>
          <div className="mx-auto mt-3 flex max-w-[34rem] flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-muted">{zh ? "子力" : "Material"}: {material.w} – {material.b}</span>
            <div className="flex gap-2">
              <button className="button h-10 px-4" onClick={undo} disabled={thinking}>{t("play.undo")}</button>
              <button className="button h-10 px-4" onClick={() => { playSound("lose"); setResult(t("play.youLost")); setMsgs((m) => [...m, { who: "system", text: t("play.youLost") }]); }} disabled={Boolean(result)}>{t("play.resign")}</button>
              <button className="button-primary h-10 px-4" onClick={() => setStarted(false)}>{t("play.newGame")}</button>
            </div>
          </div>
        </div>
        <div className="talk">
          <div>
            <h1 className="text-4xl leading-none font-bold">{t("play.title")}</h1>
            <p className="mt-2 text-sm text-muted">
              {t("play.youPlay")} {playerColour === "w" ? t("play.white") : t("play.black")} · {strength === "hard" ? t("play.hard") : t("play.extraHard")}
            </p>
            <div className="mt-3 flex items-center gap-3 text-sm">
              <span className="text-muted">{zh ? "评估" : "Eval"}: {evalCp > 0 ? "+" : ""}{(evalCp / 100).toFixed(2)}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-tint">
                <div className="h-full bg-accent" style={{ width: `${Math.max(5, Math.min(95, 50 + evalCp / 10))}%` }} />
              </div>
            </div>
          </div>
          <div className="space-y-3">
            {msgs.map((m, i) => (
              <p key={i} className={`rounded-lg px-3 py-2 text-sm leading-relaxed ${m.who === "coach" ? "bg-tint" : m.who === "you" ? "border border-line" : "text-muted"}`}>
                {m.who === "coach" && <strong className="mr-1">{t("play.coachPlays")}:</strong>}
                {m.who === "you" && <strong className="mr-1">{t("play.youPlay")}:</strong>}
                {m.text}
              </p>
            ))}
            {thinking && <p className="text-sm text-muted">{t("play.thinking")}</p>}
          </div>
          {result && <p className="font-display text-2xl font-bold">{result}</p>}
        </div>
      </div>
    </main>
  );
}
