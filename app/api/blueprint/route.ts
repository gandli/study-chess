import { NextRequest, NextResponse } from "next/server";
import { Chess } from "chess.js";
import { explainMove } from "@/lib/coach";
import { FEATURED } from "@/lib/featured";
import { OPENING_LINES } from "@/lib/openings";


export async function GET(req: NextRequest) {
  const movesParam = req.nextUrl.searchParams.get("moves") || "";
  const uci = movesParam.split(",").filter(Boolean);
  if (uci.length < 2) return NextResponse.json({ blueprint: null });
  const c = new Chess();
  const sans: string[] = [];
  for (const m of uci) {
    try {
      const mv = c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] || "q" });
      if (mv) sans.push(mv.san);
    } catch { break; }
  }
  if (sans.length < 2) return NextResponse.json({ blueprint: null });
  const opening = OPENING_LINES.find((o) => o.moves.every((m, i) => sans[i] === m));
  const scene = FEATURED[0];
  const board = c.board();
  const homes: Record<string, unknown> = {};
  for (const color of ["w", "b"] as const) {
    const pieces: unknown[] = [];
    board.forEach((row) => row.forEach((p) => {
      if (!p || p.color !== color) return;
      pieces.push({ from: p.square, type: p.type, to: p.square, via: [], share: 0.5, why: null, then: null });
    }));
    homes[color] = { pieces, pawns: [], at: uci.length, scene: { id: scene.id, white: scene.white, black: scene.black, year: parseInt(scene.date.slice(0, 4), 10), moves: uci, at: uci.length } };
  }
  return NextResponse.json({
    blueprint: {
      name: opening ? opening.name : sans.slice(0, 4).join(" "),
      homes,
      hint: explainMove(new Chess().fen(), { san: sans[0], from: uci[0].slice(0, 2), to: uci[0].slice(2, 4), piece: "p", flags: "" }, "en"),
    },
  });
}
