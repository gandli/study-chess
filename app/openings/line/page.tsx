"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Board from "@/components/Board";
import { OPENING_LINES, fenAfter, slugify } from "@/lib/openings";

type Lesson = { name: string; games: number; line: { san: string; color: string; why: string }[] };
function Inner() {
  const sp = useSearchParams();
  const moves = sp.get("moves") || "";
  const name = sp.get("name") || "";
  const router = useRouter();
  const q = name.trim();
  const nameMatch = !moves && q
    ? OPENING_LINES.find((o) => o.name.toLowerCase().includes(q.toLowerCase()) || o.slug.includes(slugify(q)) || (o.zh || "").includes(q))
    : undefined;
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [ply, setPly] = useState(0);
  useEffect(() => {
    if (nameMatch) { router.replace(`/openings/${nameMatch.slug}`); return; }
    if (!moves && q) { setLesson(null); return; }
    const qs = moves ? `moves=${encodeURIComponent(moves)}` : `name=${encodeURIComponent(name || "sicilian defense")}`;
    fetch(`/api/openings/line?${qs}`).then((r) => r.json()).then((d) => setLesson(d.lesson || null)).catch(() => setLesson(null));
  }, [moves, name, q, nameMatch, router]);
  if (!moves && q && !nameMatch) {
    return (
      <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <h1 className="text-5xl font-semibold sm:text-6xl">Openings</h1>
          <form className="flex w-full items-end gap-2 sm:w-96" action="/openings/line" method="get">
            <div className="min-w-0 flex-1">
              <label className="mb-1 block text-sm" htmlFor="opening-name">Find an opening or variation</label>
              <input id="opening-name" name="name" role="combobox" aria-autocomplete="list" className="field" defaultValue={name} />
            </div>
            <button type="submit" className="button">Open</button>
          </form>
        </div>
        <p className="mt-10 text-muted">No opening is called &quot;{name}&quot;. Try its main name, like Sicilian, London or Caro-Kann.</p>
        <Link className="mt-4 inline-flex min-h-10 items-center text-accent underline underline-offset-4" href="/openings">Choose another opening</Link>
      </main>
    );
  }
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
