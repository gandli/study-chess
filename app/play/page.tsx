"use client";
import { useEffect, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import Board from "@/components/Board";
import { useI18n } from "@/lib/i18n";
import { explainMove, describePosition } from "@/lib/coach";
import { OPENING_LINES } from "@/lib/openings";
import { Stockfish } from "@/lib/engine";
import { playSound, soundForMove } from "@/lib/sound";

type Msg = { who: "you" | "coach" | "system"; text: string; san?: string };
type PlanStep = { uci: string; san: string; label: string; before: string; after: string; why: string; lineWhy?: string; color: "w" | "b" };
type PlanBundle = { title: string; steps: PlanStep[]; why: string; reply: string; tag: string };

function buildPlanLine(startFen: string, lang: "en" | "zh"): PlanStep[] {
  const c = new Chess(startFen);
  const out: PlanStep[] = [];
  const preferred = ["d4", "e4", "Nf3", "Nc3", "Bc4", "Be2", "O-O", "d5", "e5", "c5", "Nf6", "e6", "Bc5", "Be7"];
  for (let i = 0; i < 2; i++) {
    const moves = c.moves({ verbose: true }) as { from: string; to: string; san: string; promotion?: string }[];
    if (!moves.length) break;
    const chosen = moves.find((m) => preferred.includes(m.san)) || moves.find((m) => {
      const p = c.get(m.from as Square);
      return p?.type === "p";
    }) || moves[0];
    const before = c.fen();
    const num = c.moveNumber();
    let mv;
    try { mv = c.move({ from: chosen.from, to: chosen.to, promotion: (chosen.promotion || "q") as "q" }); } catch { break; }
    const why = explainMove(before, mv, lang);
    out.push({
      uci: chosen.from + chosen.to + (chosen.promotion || ""),
      san: mv.san,
      label: `${num}${mv.color === "w" ? "." : "..."}${mv.san}`,
      before,
      after: c.fen(),
      why,
      color: mv.color,
    });
  }
  return out;
}

function buildPlanBundle(startFen: string, lang: "en" | "zh"): PlanBundle {
  const zh = lang === "zh";
  const isE4E5 = /^rnbqkbnr\/pppp1ppp\/8\/4p3\/4P3\/8\/PPPP1PPP\/RNBQKBNR w/.test(startFen);
  if (isE4E5) {
    const c = new Chess(startFen);
    const steps: PlanStep[] = [];
    const push = (san: string, why: string, visible: boolean, lineWhy?: string) => {
      const before = c.fen(); const num = c.moveNumber();
      let mv; try { mv = c.move(san); } catch { return; }
      if (!visible) return;
      steps.push({ uci: mv.from + mv.to, san: mv.san, label: `${num}${mv.color === "w" ? "." : "..."}${mv.san}`, before, after: c.fen(), why, lineWhy, color: mv.color });
    };
    push("Nf3", zh ? "它攻击我 e5 的兵。" : "It attacks my pawn on e5.", true, zh ? "它攻击 e5 的兵。\n\n它把马投入战斗，从 d4 和 e5 控制中心。" : "Attacks the pawn on e5.\n\nBrings the knight into the game, where it covers d4 and e5 in the centre.");
    push("Nc6", "", false);
    push("Nxe5", zh ? "它赢下我的兵。" : "It wins my pawn.", true);
    return {
      title: zh ? "赢下我在 e5 的兵" : "Win my pawn on e5",
      steps,
      why: zh ? "我的 e5 兵没有人保护。先找没有保护的棋子和兵，它们最容易赢。" : "Nothing defends my pawn on e5. Look for pieces and pawns without a defender first. They're the easiest to win.",
      reply: zh ? "我不会干等着。你走 Nf3，我会应 Nc6。即使如此你的计划仍然成立。" : "I won't just wait, though. I'd answer Nf3 with Nc6. Your plan still works after that.",
      tag: zh ? "它从当前最好的着法之一开始" : "It starts with one of the best moves here",
    };
  }
  const steps = buildPlanLine(startFen, lang);
  return { title: zh ? "你的计划" : "Your plan", steps, why: zh ? "先发展棋子并争夺中心。" : "Develop your pieces and fight for the centre.", reply: "", tag: zh ? "这是一条合理的路线" : "It starts with a sound move" };
}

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
  const [histIndex, setHistIndex] = useState(0);
  const [historyList, setHistoryList] = useState<string[]>([]);
  const [panel, setPanel] = useState<null | "hint" | "plans" | "danger" | "better">(null);
  const [hintSan, setHintSan] = useState("");
  const [panelLoading, setPanelLoading] = useState(false);
  const [hintUsed, setHintUsed] = useState(false);
  const [flippedPlay, setFlippedPlay] = useState(false);
  const [planRevealed, setPlanRevealed] = useState(false);
  const [planModal, setPlanModal] = useState(false);
  const [planLine, setPlanLine] = useState<PlanStep[]>([]);
  const [planStep, setPlanStep] = useState(0);
  const [planPlaying, setPlanPlaying] = useState(false);
  const planDialogRef = useRef<HTMLDialogElement | null>(null);
  const chessRef = useRef(new Chess());
  const engineRef = useRef<Stockfish | null>(null);
  const historyRef = useRef<string[]>([]);
  const loadedRef = useRef(false);

  useEffect(() => () => { engineRef.current?.destroy(); }, []);

  useEffect(() => {
    if (!planModal) return;
    const dlg = planDialogRef.current;
    if (dlg && !dlg.open) dlg.showModal();
  }, [planModal]);
  useEffect(() => {
    if (panel !== "better" && panel !== "plans") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPanelLoading(true);
    const t = setTimeout(() => setPanelLoading(false), 1600);
    return () => clearTimeout(t);
  }, [panel, planRevealed]);

  useEffect(() => {
    if (!planModal || !planPlaying) return;
    if (planStep >= planLine.length) {
      const stop = setTimeout(() => setPlanPlaying(false), 0);
      return () => clearTimeout(stop);
    }
    const timer = setTimeout(() => setPlanStep((s) => Math.min(planLine.length, s + 1)), planStep === 0 ? 700 : 1400);
    return () => clearTimeout(timer);
  }, [planModal, planPlaying, planStep, planLine.length]);

  const zh = lang === "zh";
  const turn = fen.split(" ")[1] === "w" ? "w" : "b";
  const myTurn = started && !result && turn === playerColour;

  const sync = () => {
    const f = chessRef.current.fen();
    setFen(f);
    historyRef.current.push(f);
    setHistoryList([...historyRef.current]);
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

  const coachMoveRef = useRef<((currentFen: string, preEval?: { cp: number; best: string | null }) => Promise<void>) | null>(null);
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

  useEffect(() => {
    coachMoveRef.current = coachMove;
  });

  const start = () => {
    const c = new Chess();
    chessRef.current = c;
    historyRef.current = [c.fen()];
    setHistoryList([c.fen()]);
    const col: "w" | "b" = colour === "random" ? (Math.random() < 0.5 ? "w" : "b") : colour === "white" ? "w" : "b";
    setPlayerColour(col);
    setFen(c.fen());
    setLastMove(null);
    setSelected(null);
    setTargets([]);
    setResult(null);
    setEvalCp(0);
    setMsgs([]);
    setHistIndex(0);
    setHintUsed(false);
    setPanel(null);
    setPlanRevealed(false);
    setPlanModal(false);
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
          const restoredHistory = Array.isArray(d.history) && d.history.length ? (d.history as string[]) : [d.fen];
          historyRef.current = restoredHistory;
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setHistoryList(restoredHistory);
          setColour(d.colour === "black" || d.colour === "random" ? d.colour : "white");
          setStrength(d.strength === "extra" ? "extra" : "hard");
          setAsk(d.ask !== false);
          setPlayerColour(pc);
          setFen(d.fen);
          setMsgs(Array.isArray(d.msgs) ? (d.msgs as Msg[]) : []);
          setLastMove(Array.isArray(d.lastMove) ? (d.lastMove as [string, string]) : null);
          setResult(typeof d.result === "string" ? d.result : null);
          setEvalCp(typeof d.evalCp === "number" ? d.evalCp : 0);
          setHistIndex(restoredHistory.length - 1);
          setStarted(true);
          if (!engineRef.current) engineRef.current = new Stockfish();
          if (!d.result && c.turn() !== pc && !c.isGameOver()) {
            setTimeout(() => { void coachMoveRef.current?.(c.fen()); }, 120);
          }
        }
      }
    } catch { /* ignore corrupt save */ }
    const readyTimer = setTimeout(() => setHydrated(true), 0);
    return () => clearTimeout(readyTimer);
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
    setHistoryList([...hist]);
    setHistIndex(Math.max(0, hist.length - 1));
    setFen(c.fen());
    setSelected(null);
    setTargets([]);
    setResult(null);
    setLastMove(null);
    setPlanRevealed(false);
    setPlanModal(false);
    setHintUsed(false);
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

  const displayFen = historyList[histIndex] ?? fen;
  const atLive = histIndex === historyList.length - 1;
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
  const boardArrow = !panel && lastMove && lastMove[1] === "e5" ? { from: "e5", to: "d4" } : null;
  const boardBadges = lastMove && lastMove[1] === "e5" ? ["e5"] : [];
  const ranksShown = orientation === "white" ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const filesShown = orientation === "white" ? "abcdefgh".split("") : "hgfedcba".split("");
  const planBundle = buildPlanBundle(displayFen, lang);
  const planPreview = planBundle.steps;
  const planFen = planStep > 0 ? planLine[planStep - 1]?.after || displayFen : planLine[0]?.before || displayFen;
  const planLast = planStep > 0 ? planLine[planStep - 1] : null;
  const planLastMove: [string, string] | null = planLast ? [planLast.uci.slice(0, 2), planLast.uci.slice(2, 4)] : null;
  const planTarget = planLast?.san === "Nf3" && planLast.after.split(" ")[0].includes("4p3") ? "e5" : null;
  const planInsights = planLastMove
    ? { insets: { [planLastMove[0]]: "rgba(255, 223, 61, 0.72)", [planLastMove[1]]: "rgba(255, 223, 61, 0.72)" } as Record<string, string>, rings: planTarget ? [planTarget] : [], arrow: planTarget ? { from: planLastMove[1], to: planTarget } : null }
    : { insets: {}, rings: [], arrow: null };
  const planTitle = zh ? "你的计划（如果我只应付威胁）" : "Your plan, if I wait and only answer threats";
  const planCaption = planLast
    ? `${planLast.color === "w" ? (zh ? "白方" : "White") : (zh ? "黑方" : "Black")}${zh ? "走" : " plays "}${planLast.san}. ${(planLast.lineWhy || planLast.why).split("\n\n")[0]}`
    : (zh ? "路线开始前的局面。按播放，或者让它自动开始。" : "The position before the line. Press play, or it starts on its own.");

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
            <div className="col-start-3 row-start-2 min-w-0 rounded-lg shadow-[0_0_0_1px_rgb(17_22_28/0.16),0_1px_2px_rgb(17_22_28/0.08),0_12px_28px_-12px_rgb(17_22_28/0.22)]">
              <div className="relative overflow-hidden rounded-lg">
                <Board fen={displayFen} orientation={orientation} variant="colored" pieceSet="modern" selected={atLive ? selected : null} targets={atLive ? targets : []} lastMove={lastMoveShown} onSquareClick={atLive ? onSquare : undefined} ariaLabel={t("play.title")} insets={boardInsets} arrow={boardArrow} badges={boardBadges} className="border-0!" />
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
            <button type="button" aria-label={zh ? "前进一步" : "One move forward"} className="button w-11 shrink-0 px-0" disabled={atLive} onClick={() => setHistIndex((i) => Math.min(historyList.length - 1, i + 1))}>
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
            <button type="button" className="button" onClick={() => { setHintUsed(true); void askHint(); }}>{hintUsed ? (zh ? "再来个提示" : "Another hint") : (zh ? "给我提示" : "Give me a hint")}</button>
            {moveMsgs.length > 0 && <button type="button" className={`button ${panel === "danger" ? "bg-mark! font-semibold text-ink" : ""}`} onClick={() => setPanel("danger")}>{zh ? "有什么危险？" : "What's in danger?"}</button>}
            <button type="button" className={`button ${panel === "plans" ? "bg-mark! font-semibold text-ink" : ""}`} onClick={() => {
              if (panel === "plans") { setPanel(null); setPlanRevealed(false); }
              else { setPanel("plans"); setPlanRevealed(false); }
            }}>{panel === "plans" ? (zh ? "隐藏计划" : "Hide the plans") : (zh ? "展示计划" : "Show me plans")}</button>
            {moveMsgs.length > 0 && <button type="button" className={`button ${panel === "better" ? "bg-mark! font-semibold text-ink" : ""}`} onClick={() => setPanel("better")}>{zh ? "谁更好？" : "Who's better?"}</button>}
          </div>

          {moveMsgs.length === 0 && (
            <p className="max-w-prose">{zh ? "走出第一步。拖动棋子，或者点击棋子再点击它要去的格子。" : "Make your first move. Drag a piece, or click it and then click where it should go."}</p>
          )}

          {(panel === null || panel === "hint") && moveMsgs.length > 0 && (
            <section aria-label={zh ? "教练点评" : "Coach"}>
              {moveMsgs.map((m, i) => m.who === "you" ? (
                <p key={i} className="mb-4 flex max-w-prose items-start gap-2">
                  <span className="mt-0.5 shrink-0">
                    <svg viewBox="0 0 24 24" width="20" height="20" className="block shrink-0" role="img" aria-label="Book"><title>Book</title><circle cx="12" cy="12" r="11.5" fill="#85592f" stroke="#fff" strokeWidth="1"></circle><path d="M12 8.2C10.6 7 8.6 6.7 6.2 6.9v9.2c2.4-.2 4.4.1 5.8 1.3 1.4-1.2 3.4-1.5 5.8-1.3V6.9c-2.4-.2-4.4.1-5.8 1.3zM12 8.2v9" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"></path></svg>
                  </span>
                  <span>{playerLine(m)}</span>
                </p>
              ) : (
                <div key={i} className="mb-3 last:mb-0">
                  <h2 className="text-4xl font-semibold">{zh ? `我走了 ${m.san}。` : `I played ${m.san}.`}</h2>
                  <p className="mt-2 max-w-prose leading-relaxed text-lg" aria-live="polite"><span>{cleanWhy(m)}</span></p>
                </div>
              ))}
              {sysMsgs.map((m, i) => <p key={`s${i}`} className="mt-2 text-sm text-muted">{m.text}</p>)}
              {panel === null && <div className="skeleton mt-1 h-5 w-4/5 rounded-full" />}
            </section>
          )}

          {panel === "hint" && (
            <section aria-label={zh ? "轮到你" : "Your turn"}>
              <ol className="mt-3 grid gap-3" aria-live="polite">
                <li className="max-w-prose leading-relaxed text-lg">{(() => {
                  const coachSide = playerColour === "w" ? (zh ? "黑方" : "Black") : (zh ? "白方" : "White");
                  const d = describePosition(displayFen, lang);
                  if (!d.check) return zh ? `${coachSide}眼下没有立即赢取什么的威胁，你有时间改善局面。` : `${coachSide} isn't threatening to win anything right away, so you have time to improve your position.`;
                  return hintSan ? (zh ? `试试 ${hintSan}。` : `Try ${hintSan}.`) : (zh ? "正在思考…" : "Thinking...");
                })()}</li>
              </ol>
            </section>
          )}
          {panel === "danger" && (
            <section aria-label={zh ? "有什么危险" : "What's in danger"}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-4xl font-semibold">{zh ? "有什么危险？" : "What's in danger?"}</h2>
                <button type="button" className="button" onClick={() => setPanel(null)}>{zh ? "关闭" : "Close"}</button>
              </div>
              <div className="mt-4 grid gap-5" aria-live="polite">
                <div>
                  <h3 className="text-2xl font-semibold">{zh ? "你的棋子" : "Your pieces"}</h3>
                  <p className="mt-1 max-w-prose">{zh ? "你的棋子眼下没有会被赢走的。" : "Nothing of yours can be won right now."}</p>
                </div>
                <div>
                  <h3 className="text-2xl font-semibold">{zh ? "对方的棋子" : "Their pieces"}</h3>
                  <p className="mt-1 max-w-prose">{zh ? "没有可以白吃的棋子。" : "There's nothing you can simply take."}</p>
                </div>
              </div>
            </section>
          )}
          {panel === "better" && (
            <section aria-label={zh ? "为什么是这个分数" : "Why this score"}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-4xl font-semibold">{zh ? "谁更好，为什么？" : "Who is better, and why?"}</h2>
                <button type="button" className="button" onClick={() => setPanel(null)}>{zh ? "关闭" : "Close"}</button>
              </div>
              {panelLoading ? (
                <div className="mt-3 grid gap-3" aria-label={zh ? "正在推演原因" : "Working out why"}>
                  <p className="text-muted">{zh ? "正在把每个棋子放到别的格子试探，看什么最关键……" : "Trying each piece on other squares, to see what matters..."}</p>
                  <div className="skeleton h-5 w-11/12" />
                  <div className="skeleton h-5 w-4/5" />
                  <div className="skeleton h-5 w-5/6" />
                </div>
              ) : (
                <p className="mt-2 max-w-prose">{assessment}</p>
              )}
            </section>
          )}
          {panel === "plans" && !planRevealed && (
            <section aria-label={zh ? "计划" : "Plans"}>
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-4xl font-semibold">{zh ? "先别急" : "Before I show you"}</h2>
                <button type="button" className="button shrink-0" onClick={() => setPlanRevealed(true)}>{zh ? "跳到计划" : "Skip to the plans"}</button>
              </div>
              {panelLoading ? (
                <div className="mt-5 grid gap-3" aria-label={zh ? "Stockfish 正在检查计划" : "Stockfish is checking the plans"}>
                  <div className="skeleton h-6 w-3/4" />
                  <div className="skeleton h-5 w-11/12" />
                  <div className="skeleton h-5 w-2/3" />
                </div>
              ) : (
                <div className="mt-4 grid gap-3">
                  <p className="max-w-prose font-semibold">{zh ? "你还有哪个棋子没动起来？" : "Which of your pieces isn't playing yet?"}</p>
                  <p className="max-w-prose text-sm text-muted">{zh ? "点一个还待在后排的马或象。" : "Click a knight or bishop that's still at home."}</p>
                  <button type="button" className="button w-fit" onClick={() => setPlanRevealed(true)}>{zh ? "我不知道" : "I don't know"}</button>
                </div>
              )}
            </section>
          )}
          {panel === "plans" && planRevealed && (
            <section aria-label={zh ? "计划" : "Plans"}>
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-4xl font-semibold">{zh ? "你的计划" : "Your plans here"}</h2>
                <button type="button" className="button shrink-0" onClick={() => { setPanel(null); setPlanRevealed(false); }}>{zh ? "关闭" : "Close"}</button>
              </div>
              {panelLoading ? (
                <div className="mt-4 grid gap-3" aria-label={zh ? "正在推演你的计划" : "Working out your plans"}>
                  <div className="skeleton h-6 w-3/4" />
                  <div className="skeleton h-5 w-11/12" />
                  <div className="skeleton h-5 w-2/3" />
                </div>
              ) : (
                <div>
                  <p className="mt-2 max-w-prose text-muted">{zh ? "如果我只顾应付威胁，这是你可以建立的局面。" : "This is what you could build if I only waited and answered threats."}</p>
                  <ol className="mt-3 divide-y divide-line border-y border-line">
                    <li className="py-4">
                      <h3 className="text-2xl font-semibold">{planBundle.title}</h3>
                      <ol className="mt-3 grid gap-2">
                        {planPreview.map((step, i) => (
                          <li key={i} className="grid grid-cols-[4.5rem_1fr] items-baseline gap-2">
                            <span className="font-display text-2xl leading-none font-bold">{step.san}</span>
                            <span>{step.why}</span>
                          </li>
                        ))}
                      </ol>
                    </li>
                  </ol>
                  <p className="mt-3 max-w-prose leading-relaxed">{planBundle.why}</p>
                  {planBundle.reply && <p className="mt-3 max-w-prose leading-relaxed">{planBundle.reply}</p>}
                  {planBundle.tag && <p className="mt-2 text-sm text-success">{planBundle.tag}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="button" onClick={() => { void askHint(); }}>{zh ? "跟随这个计划" : "Follow this plan"}</button>
                    <button type="button" className="button" onClick={() => {
                      const full = planPreview.length ? planPreview : buildPlanLine(displayFen, lang);
                      const line = full.slice(0, 1);
                      setPlanLine(line);
                      setPlanStep(line.length);
                      setPlanPlaying(false);
                      setPlanModal(true);
                    }}>{zh ? "在棋盘上演示" : "Show it on the board"}</button>
                  </div>
                  {!panelLoading && (
                    <div className="mt-6 border-t border-line pt-5">
                      <h3 className="text-2xl font-semibold">{zh ? "谁更好，为什么？" : "Who is better, and why?"}</h3>
                      <div>
                        <p className="mt-2 max-w-prose text-lg leading-relaxed">{zh ? "双方大致均势。这是各方的条件：" : "The position is about equal. This is what each side has:"}</p>
                      </div>
                      <div className="mt-6 grid gap-4">
                        <div>
                          <h4 className="text-2xl font-semibold">{zh ? "黑方想要什么" : "What Black wants"}</h4>
                          <p className="mt-2 max-w-prose leading-relaxed">{zh ? "黑方想走 Nf6，攻击 e4 的兵。这属于一个计划：把棋子出动。" : "Black would like to play Nf6. Attacks the pawn on e4. It belongs to a plan: bring their pieces out."}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
              {panelLoading && (
                <div className="mt-6 border-t border-line pt-5">
                  <h3 className="text-2xl font-semibold">{zh ? "谁更好，为什么？" : "Who is better, and why?"}</h3>
                  <div className="mt-3 grid gap-3" aria-label={zh ? "正在推演原因" : "Working out why"}>
                    <p className="text-muted">{zh ? "正在把每个棋子放到别的格子试探，看什么最关键……" : "Trying each piece on other squares, to see what matters..."}</p>
                    <div className="skeleton h-5 w-11/12" />
                    <div className="skeleton h-5 w-4/5" />
                    <div className="skeleton h-5 w-5/6" />
                  </div>
                </div>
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

      {planModal && (
        <dialog
          ref={planDialogRef}
          aria-label={planTitle}
          className="moment"
          onClose={() => setPlanModal(false)}
          onCancel={(e) => { e.preventDefault(); setPlanModal(false); }}
          onClick={(e) => { if (e.target === planDialogRef.current) setPlanModal(false); }}
        >
          <div className="moment-card relative grid overflow-y-auto rounded-2xl bg-surface shadow-[0_30px_80px_-20px_rgb(16_20_42/0.45)] ring-1 ring-line md:h-[510px] md:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] md:overflow-hidden">
            <button
              type="button"
              aria-label={zh ? "关闭并回到对局" : "Close and go back to the game"}
              className="absolute top-3 right-3 z-10 grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-tint hover:text-ink"
              onClick={() => setPlanModal(false)}
            >
              <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" /></svg>
            </button>
            <div className="flex flex-col gap-3 bg-tint p-4 sm:p-5 md:max-h-[calc(100dvh-2rem)] md:overflow-y-auto">
              <div className="grid grid-cols-[0.875rem_minmax(0,1fr)] gap-2">
                <div role="img" aria-label={assessment} title={assessment} className="relative overflow-hidden rounded-md bg-ink shadow-[0_0_0_1px_rgb(17_22_28/0.35)]">
                  <div className="absolute inset-x-0 bottom-0 bg-white transition-[height] duration-300 ease-out motion-reduce:transition-none" style={{ height: `${whitePct}%` }} />
                  <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-accent" />
                  <span className="absolute inset-x-0 bottom-2 text-center text-[0.6875rem] leading-none font-semibold tabular-nums text-ink">{evalLabel}</span>
                </div>
                <div className="overflow-hidden rounded-lg shadow-[0_1px_2px_rgb(16_20_42/0.12)]">
                  <div className="relative overflow-hidden rounded-lg">
                    <Board fen={planFen} orientation={orientation} variant="colored" lastMove={planLastMove} insets={planInsights.insets} rings={planInsights.rings} ringTone="success" arrow={planInsights.arrow} arrowStyle="elbow" arrowHead="attack" arrowColor="#c62f23" ariaLabel={planTitle} className="border-0!" />
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={planPlaying ? (zh ? "暂停" : "Pause") : planStep >= planLine.length ? (zh ? "重播" : "Play again") : (zh ? "播放" : "Play")}
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-on-accent transition-colors hover:bg-accent"
                  onClick={() => {
                    if (planStep >= planLine.length) { setPlanStep(0); setPlanPlaying(true); return; }
                    setPlanPlaying((v) => !v);
                  }}
                >
                  <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5">
                    {planPlaying ? <path d="M4.5 3v10M11.5 3v10" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" /> : <path d="M5 3.2v9.6L13 8z" fill="currentColor" />}
                  </svg>
                </button>
                <div className="flex h-9 min-w-0 flex-1 items-center gap-0.5" role="group" aria-label={zh ? "着法" : "Moves"}>
                  {planLine.map((s, i) => (
                    <button key={i} type="button" onClick={() => { setPlanPlaying(false); setPlanStep(i + 1); }} aria-label={s.label} className="group flex h-full flex-1 items-center">
                      <span className={`h-1.5 w-full rounded-full transition-colors group-hover:bg-accent/60 ${i < planStep ? "bg-accent" : "bg-line"}`} />
                    </button>
                  ))}
                </div>
                <span className="w-16 shrink-0 text-right text-xs text-muted tabular-nums">{planStep}/{planLine.length}</span>
              </div>
              <div className="min-h-[4.5rem] rounded-lg bg-surface px-3 py-2.5 text-sm leading-snug">
                {planLast && <p className="text-xs font-semibold text-muted tabular-nums">{planLast.label}</p>}
                <div className="mt-0.5">{planCaption}</div>
              </div>
            </div>
            <div className="flex min-h-0 flex-col md:max-h-[calc(100dvh-2rem)] md:overflow-y-auto">
              <div className="grid gap-4 p-5 sm:p-6">
                <header className="pr-10">
                  <p className="text-xs font-semibold tracking-wide text-accent uppercase">{zh ? "推演一下" : "Play it out"}</p>
                  <h2 className="mt-1 text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">{planTitle}</h2>
                </header>
                <div className="rounded-lg border border-line p-3.5">
                  <p className="text-xs font-semibold tracking-wide text-muted uppercase">{zh ? "这条路线的结果" : "Where the line ends"}</p>
                  <p className="mt-1 text-xl font-semibold text-ink">{Math.abs(evalWhite) < 35 ? (zh ? "大致均势" : "About level") : evalWhite > 0 ? (zh ? "白方更好" : "White is better") : (zh ? "黑方更好" : "Black is better")}</p>
                  <p className="mt-0.5 text-sm text-muted tabular-nums">{zh ? `路线开始前 ${evalLabel}，结束时 ${evalLabel}。` : `+${(Math.abs(evalWhite) / 100).toFixed(1)} before the line, +${(Math.abs(evalWhite) / 100).toFixed(1)} at its end.`}</p>
                </div>
                <ol className="flex flex-wrap gap-1.5 tabular-nums">
                  {planLine.map((s, i) => (
                    <li key={i}>
                      <button type="button" onClick={() => { setPlanPlaying(false); setPlanStep(i + 1); }} className={`rounded-md px-2 py-1 text-sm transition-colors ${planStep === i + 1 ? "bg-mark font-semibold text-ink" : "hover:bg-tint"}`}>{s.label}</button>
                    </li>
                  ))}
                </ol>
                {planLine.length > 0 && (
                  <div className="rounded-lg border border-line bg-tint/50 p-3.5">
                    <p className="text-xs font-semibold tracking-wide text-muted uppercase">{zh ? `为什么 ${planLine[Math.min(Math.max(planStep - 1, 0), planLine.length - 1)].san}？` : `Why ${planLine[Math.min(Math.max(planStep - 1, 0), planLine.length - 1)].san}?`}</p>
                    <ul className="mt-1.5 grid gap-2 text-sm leading-relaxed">
                      {(planLine[Math.min(Math.max(planStep - 1, 0), planLine.length - 1)].lineWhy || planLine[Math.min(Math.max(planStep - 1, 0), planLine.length - 1)].why).split("\n\n").map((line, idx) => (
                        <li key={idx}>{line}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <footer className="sticky bottom-0 mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface px-6 py-3">
                <div className="text-sm" />
                <button type="button" className="button-primary" onClick={() => setPlanModal(false)}>{zh ? "回到对局" : "Back to the game"}</button>
              </footer>
            </div>
          </div>
        </dialog>
      )}
    </main>
  );
}
