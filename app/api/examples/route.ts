import { NextRequest, NextResponse } from "next/server";
import { OPENING_LINES } from "@/lib/openings";
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q");
  if (!q) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const list = OPENING_LINES.filter((o) => o.name.toLowerCase().includes(q.toLowerCase()));
  return NextResponse.json({ examples: list.map((o) => ({ name: o.name, slug: o.slug, moves: o.moves })) });
}
