import { NextResponse } from "next/server";
import { topPlayers } from "@/lib/db";

import { NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  const limit = Math.min(parseInt(req.nextUrl.searchParams.get("limit") || "36", 10) || 36, 100);
  return NextResponse.json({ players: topPlayers(limit) });
}
