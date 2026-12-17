"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Board from "@/components/Board";
import { fenAfter } from "@/lib/openings";

type Lesson = { name: string; games: number; line: { san: string; color: string; why: string }[] };
function Inner() {
  const sp = useSearchParams();
  const moves = sp.get("moves") || "";
  const name = sp.get("name") || "";
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [ply, setPly] = useState(0);
  useEffect(() => {
    const q = moves ? `moves=${encodeURIComponent(moves)}` : `name=${encodeURIComponent(name || "sicilian defense")}`;
    fetch(`/api/openings/line?${q}`).then((r) => r.json()).then((d) => setLesson(d.lesson || null)).catch(() => setLesson(null));
  }, [moves, name]);
  const sans = lesson ? lesson.line.map((l) => l.san) : [];
  const info = lesson ? fenAfter(sans.slice(0, ply)) : null;
  return (
    <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">
      <p className="text-sm text-muted"><Link href="/openings" className="marker">Openings</Link> / line</p>
      <h1 className="mt-3 text-5xl font-semibold sm:text-6xl">{lesson ? lesson.name : "Opening line"}</h1>
      {lesson && (
        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
          <div>
            <Board fen={info ? info.fen : "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"} highlights={info && info.last ? [info.last[0], info.last[1]] : []} variant="colored" />
            <div className="mt-3 flex gap-2">
              <button className="button" onClick={() => setPly(Math.max(0, ply - 1))}>Prev</button>
              <button className="button" onClick={() => setPly(Math.min(sans.length, ply + 1))}>Next</button>
            </div>
          </div>
          <ol className="divide-y divide-line border-y border-line text-sm">
            {lesson.line.map((m, i) => (
              <li key={i} className={`py-2 ${i < ply ? "text-ink" : "text-muted"}`}><span className="mr-2 font-semibold">{m.san}</span>{m.why}</li>
            ))}
          </ol>
        </div>
      )}
    </main>
  );
}
export default function LinePage() { return <Suspense><Inner /></Suspense>; }
