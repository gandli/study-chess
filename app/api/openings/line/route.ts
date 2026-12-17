import { NextRequest, NextResponse } from "next/server";
import { OPENING_LINES, fenAfter } from "@/lib/openings";
import { explainMove } from "@/lib/coach";
import { Chess } from "chess.js";
import { searchFamilies } from "@/lib/db";


export async function GET(req: NextRequest) {
  const movesParam = req.nextUrl.searchParams.get("moves") || "";
  const uci = movesParam.split(",").filter(Boolean);
  const c = new Chess();
  const sans: string[] = [];
  for (const m of uci) {
    try {
      const mv = c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] || "q" });
      if (mv) sans.push(mv.san);
    } catch { break; }
  }
  const match = OPENING_LINES.find((o) => o.moves.every((m, i) => sans[i] === m)) || OPENING_LINES[0];
  const fams = searchFamilies(match.name, 1);
  const games = fams.length ? fams[0].count : 0;
  const line = match.moves.map((san, i) => {
    const before = fenAfter(match.moves.slice(0, i)).fen;
    const cc = new Chess(before);
    const mv = cc.move(san);
    return { san: mv.san, color: mv.color, why: explainMove(before, mv, "en") };
  });
  return NextResponse.json({ lesson: { name: match.name, turn: "w", games, line } });
}
