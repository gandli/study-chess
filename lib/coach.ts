import { Chess, type Move } from "chess.js";
import type { Lang } from "./i18n";

const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAMES: Record<string, [string, string]> = {
  p: ["pawn", "兵"], n: ["knight", "马"], b: ["bishop", "象"], r: ["rook", "车"], q: ["queen", "后"], k: ["king", "王"],
};

function pieceName(t: string, lang: Lang) {
  return lang === "zh" ? NAMES[t][1] : NAMES[t][0];
}

export function materialCount(fen: string) {
  const board = fen.split(" ")[0];
  let w = 0, b = 0;
  for (const ch of board) {
    const low = ch.toLowerCase();
    if (!(low in VAL)) continue;
    if (ch === low) b += VAL[low]; else w += VAL[low];
  }
  return { w, b };
}

/** Deterministic rule-based explanation of a move (no AI). */
export function explainMove(fenBefore: string, move: { san: string; from: string; to: string; piece: string; captured?: string; promotion?: string; flags: string }, lang: Lang, opts?: { evalBefore?: number; evalAfter?: number; best?: string }) {
  const zh = lang === "zh";
  const c = new Chess(fenBefore);
  let mv: Move | null = null;
  try { mv = c.move({ from: move.from, to: move.to, promotion: move.promotion || "q" }); } catch { mv = null; }
  const after = mv ? c : null;
  const parts: string[] = [];
  const mover = move.piece;
  if (move.flags.includes("k") || move.flags.includes("q")) {
    parts.push(zh ? "它先王车易位，把国王藏到兵后面，再把车调出来。" : "It castles, tucking the king behind the pawns and bringing the rook out.");
  } else if (move.captured) {
    const gain = VAL[move.captured] - (move.captured && VAL[move.captured] > VAL[mover] ? 0 : 0);
    if (zh) {
      parts.push(`它吃掉 ${move.to} 的${pieceName(move.captured, lang)}（价值约 ${gain} 分）。`);
    } else {
      parts.push(`It takes the ${pieceName(move.captured, lang)} on ${move.to}, worth about ${gain} point${gain === 1 ? "" : "s"}.`);
    }
  } else if (move.promotion) {
    parts.push(zh ? `兵升变成${pieceName(move.promotion, lang)}，立刻变成强大的子力。` : `The pawn promotes to a ${pieceName(move.promotion, lang)}, turning into a strong piece at once.`);
  } else if (mover === "p") {
    const center = ["d4", "e4", "d5", "e5"].includes(move.to);
    if (center) parts.push(zh ? `它用兵占住 ${move.to}，控制中心，让子力更容易出动。` : `It puts a pawn on ${move.to}, taking the centre and making room for the pieces.`);
    else parts.push(zh ? `它把兵推进到 ${move.to}，争取空间。` : `It pushes the pawn to ${move.to} to gain space.`);
  } else if (mover === "n" || mover === "b") {
    if (after?.isCheck()) parts.push(zh ? `它把${pieceName(mover, lang)}走到 ${move.to}，同时将军。` : `It brings the ${pieceName(mover, lang)} to ${move.to} with check.`);
    else parts.push(zh ? `它把${pieceName(mover, lang)}发展到 ${move.to}，控制更多格子。` : `It develops the ${pieceName(mover, lang)} to ${move.to}, covering more squares.`);
  } else if (mover === "q") {
    parts.push(zh ? `它把后走到 ${move.to}，加强关键格子上的压力。` : `It brings the queen to ${move.to}, adding pressure on the key squares.`);
  } else if (mover === "r") {
    parts.push(zh ? `它把车调到 ${move.to}，准备占住开放的线路。` : `It moves the rook to ${move.to}, aiming for an open file.`);
  } else if (mover === "k") {
    parts.push(zh ? `它把王移到 ${move.to}，让国王更安全。` : `It moves the king to ${move.to} to safety.`);
  }
  if (after?.isCheckmate()) parts.push(zh ? "这是将杀。" : "It is checkmate.");
  else if (after?.isCheck()) parts.push(zh ? "这步棋将军。" : "It gives check.");
  if (opts?.evalBefore !== undefined && opts?.evalAfter !== undefined) {
    const loss = opts.evalBefore - opts.evalAfter; // from mover perspective (cp)
    if (loss >= 300) parts.push(zh ? "但这步棋掉了子，教练会抓住机会。" : "But this drops material, and the coach will take it.");
    else if (loss >= 100) parts.push(zh ? "不过这一步稍显松散。" : "It is a little loose, though.");
    else if (opts.best && opts.best !== move.from + move.to && loss <= 30) parts.push(zh ? "这接近引擎推荐的最佳着法。" : "This is close to the engine's best move.");
  }
  return parts.join(zh ? "" : " ");
}

export function describePosition(fen: string, lang: Lang) {
  const c = new Chess(fen);
  const zh = lang === "zh";
  const side = c.turn() === "w" ? (zh ? "白方" : "White") : (zh ? "黑方" : "Black");
  const { w, b } = materialCount(fen);
  const diff = c.turn() === "w" ? w - b : b - w;
  let mat: string;
  if (diff === 0) mat = zh ? "子力均势" : "Material is level";
  else mat = zh ? `${side}多 ${diff} 分子力` : `${side} is up ${diff} point${diff === 1 ? "" : "s"} of material`;
  return { side, mat, check: c.isCheck(), over: c.isGameOver() };
}
