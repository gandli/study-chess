"use client";
import { PIECES, PIECES_NO_SHADOW, PIECES_CLASSIC } from "@/lib/pieces";
import { useMemo } from "react";

export type BoardVariant = "hatched" | "colored";
export type BoardProps = {
  fen: string;
  orientation?: "white" | "black";
  variant?: BoardVariant;
  pieceSet?: "classic" | "modern";
  highlights?: string[]; // squares with yellow mark
  rings?: string[]; // squares with accent ring
  targets?: string[]; // legal move dots
  selected?: string | null;
  lastMove?: [string, string] | null;
  onSquareClick?: (sq: string) => void;
  className?: string;
  coords?: boolean;
  coordsOutside?: boolean;
  ariaLabel?: string;
};

const FILES = "abcdefgh";
export function fenToPieces(fen: string): { square: string; color: "w" | "b"; type: string }[] {
  const rows = fen.split(" ")[0].split("/");
  const out: { square: string; color: "w" | "b"; type: string }[] = [];
  rows.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else {
        out.push({ square: FILES[f] + (8 - r), color: ch === ch.toUpperCase() ? "w" : "b", type: ch.toLowerCase() });
        f++;
      }
    }
  });
  return out;
}

export default function Board({
  fen, orientation = "white", variant = "hatched",
  pieceSet = "classic", highlights = [], rings = [], targets = [], selected, lastMove, onSquareClick, className = "", coords = false, coordsOutside = false, ariaLabel,
}: BoardProps) {
  const pieces = useMemo(() => fenToPieces(fen), [fen]);
  const map = useMemo(() => new Map(pieces.map((p) => [p.square, p])), [pieces]);
  const hl = useMemo(() => new Set(highlights), [highlights]);
  const rg = useMemo(() => new Set(rings), [rings]);
  const tg = useMemo(() => new Set(targets), [targets]);

  const cells = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const f = orientation === "white" ? col : 7 - col;
      const r = orientation === "white" ? row : 7 - row;
      const sq = FILES[f] + (8 - r);
      const dark = (f + r) % 2 === 1; // a8 light, a1 dark
      const p = map.get(sq);
      const isTarget = tg.has(sq);
      cells.push(
        <span
          key={sq}
          data-square={sq}
          onClick={onSquareClick ? () => onSquareClick(sq) : undefined}
          className={`relative ${onSquareClick ? "cursor-pointer" : ""} ${dark ? (variant === "colored" ? "bg-square-dark" : "hatched") : variant === "colored" ? "bg-square-light" : ""} ${hl.has(sq) ? "bg-mark! bg-none!" : ""} ${rg.has(sq) ? "ring-4 ring-accent ring-inset" : ""} ${selected === sq ? "ring-4 ring-accent ring-inset" : ""}`}
        >
          {p && (
            <span
              className="pointer-events-none absolute inset-0 [&>svg]:size-full"
              dangerouslySetInnerHTML={{ __html: (variant === "colored" ? PIECES : pieceSet === "classic" ? PIECES_CLASSIC : PIECES_NO_SHADOW)[`${p.color}${p.type.toUpperCase()}`] || "" }}
            />
          )}
          {isTarget && (
            <span className="pointer-events-none absolute inset-0 grid place-items-center">
              <span className={`${p ? "size-[86%] rounded-full border-[5px] border-accent/50" : "size-[28%] rounded-full bg-accent/45"}`} />
            </span>
          )}
          {coords && col === 0 && (
            <span className="pointer-events-none absolute top-0.5 left-0.5 text-[10px] font-semibold text-muted">{8 - r}</span>
          )}
          {coords && row === 7 && (
            <span className="pointer-events-none absolute right-0.5 bottom-0.5 text-[10px] font-semibold text-muted">{FILES[f]}</span>
          )}
        </span>
      );
    }
  }
  const grid = (
    <div
      role={coordsOutside ? undefined : "img"}
      aria-label={coordsOutside ? undefined : ariaLabel ?? "Chess board"}
      className={`grid aspect-square w-full grid-cols-8 grid-rows-8 ${coordsOutside ? "" : "border-2 border-ink"} ${coordsOutside ? "" : className}`}
    >
      {cells}
    </div>
  );
  if (!coordsOutside) return grid;
  const files = orientation === "white" ? FILES.split("") : FILES.split("").reverse();
  const ranks = orientation === "white" ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  return (
    <div role="img" aria-label={ariaLabel ?? "Chess board"} className={`grid w-full grid-cols-[1rem_minmax(0,1fr)] grid-rows-[minmax(0,1fr)_1rem] ${className}`}>
      <div className="grid grid-rows-8 place-items-center pr-0.5 text-[10px] leading-none font-semibold text-ink">
        {ranks.map((n) => <span key={n}>{n}</span>)}
      </div>
      {grid}
      <div />
      <div className="grid grid-cols-8 place-items-center pt-0.5 text-[10px] leading-none font-semibold text-ink">
        {files.map((f) => <span key={f}>{f}</span>)}
      </div>
    </div>
  );
}
