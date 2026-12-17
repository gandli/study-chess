import { NextRequest, NextResponse } from "next/server";
import { queryGames } from "@/lib/db";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const data = queryGames({
    player: sp.get("player") || undefined,
    opponent: sp.get("opponent") || undefined,
    opening: sp.get("opening") || undefined,
    side: sp.get("side") || undefined,
    result: sp.get("result") || undefined,
    from: sp.get("from") || undefined,
    to: sp.get("to") || undefined,
    event: sp.get("event") || undefined,
    kind: sp.get("kind") || undefined,
    q: sp.get("q") || undefined,
    strong: sp.get("strong") || undefined,
    page: parseInt(sp.get("page") || "1", 10) || 1,
    per: parseInt(sp.get("per") || "20", 10) || 20,
  });
  return NextResponse.json(data);
}
