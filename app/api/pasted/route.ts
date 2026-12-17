import { NextRequest, NextResponse } from "next/server";
import { Chess } from "chess.js";
export async function GET(req: NextRequest) {
  const fen = req.nextUrl.searchParams.get("fen");
  const moves = req.nextUrl.searchParams.get("moves");
  if (!fen && !moves) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const c = new Chess();
  if (moves) {
    for (const san of moves.split(/[\s,]+/).filter(Boolean)) { try { c.move(san); } catch { break; } }
  } else if (fen) {
    try { c.load(fen); } catch { return NextResponse.json({ error: "Invalid FEN" }, { status: 400 }); }
  }
  return NextResponse.json({ fen: c.fen(), turn: c.turn(), legal: c.moves() });
}
