import { NextResponse } from "next/server";
import { getGame, showcaseGame } from "@/lib/db";
import { FEATURED } from "@/lib/featured";


export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const n = parseInt(id, 10);
  if (!Number.isFinite(n)) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (n >= 460449 && n <= 460461) {
    const sg = showcaseGame(n - 460449);
    if (sg) return NextResponse.json({ game: { ...sg, id: n } });
  }
  const featuredId = n;
  const f = FEATURED.find((g) => g.id === featuredId);
  if (f) {
    const ecoNames: Record<string, string> = {
      B07: "Pirc Defense",
      B85: "Sicilian Defense: Najdorf Variation",
      D47: "Semi-Slav Defense: Chigorin Defense",
      B04: "Alekhine Defense",
    };
    const opening = f.opening || ecoNames[f.eco] || "";
    return NextResponse.json({ game: { ...f, id: n, opening, yr: parseInt(f.date.slice(0, 4), 10), family: opening.split(":")[0] } });
  }
  const g = getGame(n);
  if (!g) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ game: g });
}
