import { NextRequest, NextResponse } from "next/server";
import { eventsByKind, titleEvents, topScorer } from "@/lib/db";

export async function GET(req: NextRequest) {
  const kind = req.nextUrl.searchParams.get("kind") || "elite";
  const limit = Math.min(parseInt(req.nextUrl.searchParams.get("limit") || "24", 10) || 24, 2000);
  const events = kind === "title" ? titleEvents() : eventsByKind(kind, limit);
  const withTop = kind === "candidates" || (kind === "elite" && req.nextUrl.searchParams.get("top") === "1") ? events.map((e) => ({ ...e, top: topScorer(e.name) })) : events;
  return NextResponse.json({ events: withTop });
}
