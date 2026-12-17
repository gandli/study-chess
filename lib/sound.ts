"use client";

type Ctor = typeof AudioContext;
let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  const AC = w.AudioContext || w.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number, slideTo?: number) {
  const c = context();
  if (!c) return;
  const t0 = c.currentTime + start;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(start: number, dur: number, vol: number) {
  const c = context();
  if (!c) return;
  const t0 = c.currentTime + start;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const gain = c.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1800, t0);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  src.start(t0);
}

export type SoundKind = "move" | "capture" | "castle" | "check" | "promote" | "end" | "win" | "lose";

export function playSound(kind: SoundKind) {
  const c = context();
  if (!c) return;
  switch (kind) {
    case "move":
      tone(240, 0, 0.07, "triangle", 0.07, 170);
      break;
    case "capture":
      noise(0, 0.09, 0.12);
      tone(120, 0, 0.1, "square", 0.05, 80);
      break;
    case "castle":
      tone(220, 0, 0.06, "triangle", 0.06, 180);
      tone(200, 0.08, 0.07, "triangle", 0.06, 160);
      break;
    case "check":
      tone(660, 0, 0.08, "sine", 0.07);
      tone(880, 0.09, 0.1, "sine", 0.07);
      break;
    case "promote":
      tone(523, 0, 0.07, "sine", 0.06);
      tone(659, 0.07, 0.07, "sine", 0.06);
      tone(784, 0.14, 0.1, "sine", 0.06);
      break;
    case "end":
      tone(330, 0, 0.12, "sine", 0.07);
      tone(262, 0.12, 0.16, "sine", 0.07);
      break;
    case "win":
      tone(523, 0, 0.1, "sine", 0.07);
      tone(659, 0.1, 0.1, "sine", 0.07);
      tone(784, 0.2, 0.18, "sine", 0.07);
      break;
    case "lose":
      tone(392, 0, 0.12, "sine", 0.07);
      tone(330, 0.12, 0.12, "sine", 0.07);
      tone(262, 0.24, 0.2, "sine", 0.07);
      break;
  }
}

export function soundForMove(flags: string, check: boolean, mate: boolean, captured: boolean): SoundKind {
  if (mate) return "end";
  if (check) return "check";
  if (flags.includes("k") || flags.includes("q")) return "castle";
  if (flags.includes("p")) return "promote";
  if (flags.includes("c") || captured) return "capture";
  return "move";
}
