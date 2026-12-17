import { NextRequest, NextResponse } from "next/server";
import { searchFamilies, openingVariations } from "@/lib/db";


export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") || "";
  const name = req.nextUrl.searchParams.get("name");
  if (name) return NextResponse.json({ variations: openingVariations(name) });
  const limit = Math.min(parseInt(req.nextUrl.searchParams.get("limit") || "30", 10) || 30, 200);
  return NextResponse.json({ openings: searchFamilies(q, limit) });
}
