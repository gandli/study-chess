import { NextResponse } from "next/server";
export async function GET() {
  return NextResponse.json({ models: [{ id: "stockfish-19-lite-single", name: "Stockfish 19 Lite", kind: "engine" }] });
}
