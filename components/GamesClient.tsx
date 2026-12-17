"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Chess } from "chess.js";
import Board from "@/components/Board";
import { useI18n } from "@/lib/i18n";
import { FEATURED } from "@/lib/featured";
import { slugify } from "@/lib/openings";

const FONT_WEIGHT_CSS =
  'body{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}' +
  '.font-normal{font-variation-settings:"wght" 400}' +
  '.font-medium,.button{font-variation-settings:"wght" 500}' +
  '.font-semibold,.button-primary{font-variation-settings:"wght" 600}' +
  '.font-bold{font-variation-settings:"wght" 700}';

type GameItem = { id: number; white: string; black: string; result: string; date: string; yr: number; event: string; eco: string; opening: string };
type Fam = { name: string; count: number };
type PlayerItem = { name: string; games: number; from_yr: number; to_yr: number; elo: number };

const SHOWCASE_FEN = "1k2r3/1p1brpR1/p2p4/2p4p/2P2b1P/1PPB1P2/P1K1qBQ1/7R w - - 0 1";
const SHOWCASE_GAMES: GameItem[] = Array.from({ length: 13 }, (_, i) => ({
  id: 460449 + i,
  white: i % 2 === 0 ? "Sindarov, Javokhir" : "Dommaraju, Gukesh",
  black: i % 2 === 0 ? "Dommaraju, Gukesh" : "Sindarov, Javokhir",
  result: i === 4 ? "1-0" : (i === 5 || i === 11) ? "0-1" : (i === 10 ? "1-0" : "1/2-1/2"),
  date: "2026.??.??", yr: 2026, event: "World Championship 2026", eco: "", opening: "World Championship",
}));
const SHOWCASE_STATUS: ("drawn" | "won" | "lost")[] = [0,1,2,3,4,5,6,7,8,9,10,11,12].map((i) => i === 4 || i === 5 || i === 11 ? "won" : i === 10 ? "lost" : "drawn");

const DISPLAY_PLAYERS: PlayerItem[] = [
  { name: "Obsidian dev-16.15", games: 102, from_yr: 2025, to_yr: 2026, elo: 3733 },
  { name: "ice4 6.1.1", games: 157, from_yr: 2025, to_yr: 2026, elo: 3293 },
  { name: "c4ke 3.0", games: 134, from_yr: 2026, to_yr: 2026, elo: 3250 },
  { name: "4k.c 9.15.1", games: 154, from_yr: 2026, to_yr: 2026, elo: 3017 },
  { name: "Magnus Carlsen", games: 6718, from_yr: 2004, to_yr: 2026, elo: 2882 },
  { name: "Garry Kasparov", games: 1947, from_yr: 1979, to_yr: 2021, elo: 2851 },
  { name: "Fabiano Caruana", games: 5355, from_yr: 2008, to_yr: 2026, elo: 2844 },
  { name: "Levon Aronian", games: 5183, from_yr: 2001, to_yr: 2026, elo: 2830 },
  { name: "Wesley So", games: 4642, from_yr: 2008, to_yr: 2026, elo: 2822 },
  { name: "Shakhriyar Mamedyarov", games: 4638, from_yr: 2003, to_yr: 2026, elo: 2820 },
  { name: "Maxime Vachier-Lagrave", games: 5223, from_yr: 2006, to_yr: 2026, elo: 2819 },
  { name: "Viswanathan Anand", games: 4053, from_yr: 1989, to_yr: 2026, elo: 2817 },
  { name: "Hikaru Nakamura", games: 8139, from_yr: 2004, to_yr: 2026, elo: 2816 },
  { name: "Veselin Topalov", games: 2443, from_yr: 1992, to_yr: 2025, elo: 2816 },
  { name: "Ding Liren", games: 2224, from_yr: 2009, to_yr: 2026, elo: 2816 },
  { name: "Vladimir Kramnik", games: 3836, from_yr: 1992, to_yr: 2024, elo: 2812 },
  { name: "Alexander Grischuk", games: 5568, from_yr: 2000, to_yr: 2026, elo: 2810 },
  { name: "Alireza Firouzja", games: 3868, from_yr: 2016, to_yr: 2026, elo: 2804 },
  { name: "Arjun Erigaisi", games: 3040, from_yr: 2018, to_yr: 2026, elo: 2801 },
  { name: "Anish Giri", games: 4189, from_yr: 2009, to_yr: 2026, elo: 2798 },
  { name: "Ian Nepomniachtchi", games: 4427, from_yr: 2007, to_yr: 2026, elo: 2795 },
  { name: "Teimour Radjabov", games: 2496, from_yr: 2001, to_yr: 2026, elo: 2793 },
  { name: "Sergey Karjakin", games: 3265, from_yr: 2002, to_yr: 2026, elo: 2788 },
  { name: "Alexander Morozevich", games: 2377, from_yr: 1993, to_yr: 2025, elo: 2788 },
  { name: "Vassily Ivanchuk", games: 5014, from_yr: 1987, to_yr: 2026, elo: 2787 },
  { name: "Gukesh Dommaraju", games: 1416, from_yr: 2018, to_yr: 2026, elo: 2787 },
  { name: "Praggnanandhaa Rameshbabu", games: 2151, from_yr: 2017, to_yr: 2026, elo: 2785 },
  { name: "Bobby Fischer", games: 757, from_yr: 1955, to_yr: 1992, elo: 2785 },
  { name: "Nodirbek Abdusattorov", games: 2610, from_yr: 2017, to_yr: 2026, elo: 2783 },
  { name: "Javokhir Sindarov", games: 1050, from_yr: 2018, to_yr: 2026, elo: 2782 },
  { name: "Anatoly Karpov", games: 3657, from_yr: 1963, to_yr: 2021, elo: 2780 },
  { name: "Boris Gelfand", games: 4011, from_yr: 1989, to_yr: 2026, elo: 2777 },
  { name: "Richard Rapport", games: 1993, from_yr: 2010, to_yr: 2026, elo: 2776 },
  { name: "Vincent Keymer", games: 1900, from_yr: 2018, to_yr: 2026, elo: 2776 },
  { name: "Peter Svidler", games: 4193, from_yr: 1995, to_yr: 2025, elo: 2769 },
  { name: "Leinier Dominguez Perez", games: 2750, from_yr: 2002, to_yr: 2026, elo: 2768 },
  { name: "Pentala Harikrishna", games: 2531, from_yr: 2001, to_yr: 2026, elo: 2766 },
  { name: "Yu Yangyi", games: 2486, from_yr: 2009, to_yr: 2026, elo: 2765 },
  { name: "Pavel Eljanov", games: 2437, from_yr: 2002, to_yr: 2026, elo: 2765 },
  { name: "Ruslan Ponomariov", games: 2554, from_yr: 1998, to_yr: 2026, elo: 2764 },
  { name: "Gata Kamsky", games: 3993, from_yr: 1990, to_yr: 2025, elo: 2763 },
  { name: "Peter Leko", games: 2364, from_yr: 1993, to_yr: 2026, elo: 2763 },
  { name: "Wang Hao", games: 2049, from_yr: 2005, to_yr: 2026, elo: 2763 },
  { name: "Wei Yi", games: 1855, from_yr: 2013, to_yr: 2026, elo: 2763 },
  { name: "Michael Adams", games: 3303, from_yr: 1989, to_yr: 2026, elo: 2761 },
  { name: "Vladislav Artemiev", games: 2727, from_yr: 2012, to_yr: 2026, elo: 2761 },
  { name: "Vugar Gashimov", games: 683, from_yr: 2000, to_yr: 2012, elo: 2761 },
  { name: "Jan-Krzysztof Duda", games: 3749, from_yr: 2013, to_yr: 2026, elo: 2760 },
  { name: "Dmitry Jakovenko", games: 1680, from_yr: 2002, to_yr: 2021, elo: 2760 },
  { name: "Evgeny Tomashevsky", games: 1769, from_yr: 2005, to_yr: 2026, elo: 2758 },
  { name: "Wang Yue", games: 1577, from_yr: 2004, to_yr: 2026, elo: 2756 },
  { name: "Li Chao", games: 1123, from_yr: 2007, to_yr: 2026, elo: 2756 },
  { name: "Alexei Shirov", games: 4198, from_yr: 1990, to_yr: 2026, elo: 2751 },
  { name: "David Navara", games: 3361, from_yr: 2003, to_yr: 2026, elo: 2751 },
  { name: "Sergei Movsesian", games: 2767, from_yr: 1996, to_yr: 2025, elo: 2751 },
  { name: "Nikita Vitiugov", games: 1972, from_yr: 2006, to_yr: 2026, elo: 2751 },
  { name: "Radoslaw Wojtaszek", games: 2425, from_yr: 2005, to_yr: 2026, elo: 2750 },
  { name: "Etienne Bacrot", games: 3513, from_yr: 1997, to_yr: 2026, elo: 2749 },
  { name: "Aravindh Chithambaram", games: 1189, from_yr: 2014, to_yr: 2026, elo: 2749 },
  { name: "Vidit Gujrathi", games: 2091, from_yr: 2010, to_yr: 2026, elo: 2747 },
];

const DISPLAY_FAMS: Fam[] = [
  { name: "Sicilian Defense", count: 71308 },
  { name: "Ruy Lopez", count: 34999 },
  { name: "English Opening", count: 34489 },
  { name: "Queen's Gambit Declined", count: 27163 },
  { name: "King's Indian Defense", count: 19896 },
  { name: "French Defense", count: 19883 },
  { name: "Nimzo-Indian Defense", count: 18623 },
  { name: "Caro-Kann Defense", count: 17008 },
  { name: "Slav Defense", count: 16835 },
  { name: "Indian Defense", count: 15150 },
  { name: "Italian Game", count: 12374 },
  { name: "Queen's Indian Defense", count: 11942 },
  { name: "Semi-Slav Defense", count: 11063 },
  { name: "Queen's Pawn Game", count: 9813 },
  { name: "Catalan Opening", count: 9003 },
  { name: "Grünfeld Defense", count: 8810 },
  { name: "King's Indian Attack", count: 8734 },
  { name: "Queen's Gambit Accepted", count: 7925 },
  { name: "Modern Defense", count: 6593 },
  { name: "Petrov's Defense", count: 6248 },
  { name: "Zukertort Opening", count: 6197 },
  { name: "Bogo-Indian Defense", count: 5423 },
  { name: "London System", count: 5418 },
  { name: "Benoni Defense", count: 4747 },
];

const MATCHES: { year: number; main: string; sub: string; note: string; score: string; href: string }[] = [
 {
  "year": 2024,
  "main": "Dommaraju",
  "sub": "Liren",
  "note": "",
  "score": "7.5–6.5",
  "href": "/games/events/world-championship-2024-gukesh-d-vs-ding-liren"
 },
 {
  "year": 2023,
  "main": "Liren",
  "sub": "Nepomniachtchi",
  "note": "",
  "score": "9.5–8.5",
  "href": "/games/events/world-championship-2023-ding-liren-vs-nepomniachtchi-ian"
 },
 {
  "year": 2021,
  "main": "Carlsen",
  "sub": "Nepomniachtchi",
  "note": "",
  "score": "7.5–3.5",
  "href": "/games/events/world-championship-2021-carlsen-magnus-vs-nepomniachtchi-ian"
 },
 {
  "year": 2018,
  "main": "Carlsen",
  "sub": "Caruana",
  "note": "",
  "score": "9–6",
  "href": "/games/events/world-championship-2018-carlsen-magnus-vs-caruana-fabiano"
 },
 {
  "year": 2016,
  "main": "Carlsen",
  "sub": "Karjakin",
  "note": "",
  "score": "9–7",
  "href": "/games/events/world-championship-2016-carlsen-magnus-vs-karjakin-sergey"
 },
 {
  "year": 2014,
  "main": "Carlsen",
  "sub": "Anand",
  "note": "",
  "score": "6.5–4.5",
  "href": "/games/events/world-championship-2014-carlsen-magnus-vs-anand-viswanathan"
 },
 {
  "year": 2013,
  "main": "Carlsen",
  "sub": "Anand",
  "note": "",
  "score": "6.5–3.5",
  "href": "/games/events/world-championship-2013-carlsen-magnus-vs-anand-viswanathan"
 },
 {
  "year": 2012,
  "main": "Anand",
  "sub": "Gelfand",
  "note": "",
  "score": "8.5–7.5",
  "href": "/games/events/world-championship-2012-anand-viswanathan-vs-gelfand-boris"
 },
 {
  "year": 2010,
  "main": "Anand",
  "sub": "Topalov",
  "note": "",
  "score": "6.5–5.5",
  "href": "/games/events/world-championship-2010-anand-viswanathan-vs-topalov-veselin"
 },
 {
  "year": 2008,
  "main": "Anand",
  "sub": "Kramnik",
  "note": "",
  "score": "6.5–4.5",
  "href": "/games/events/world-championship-2008-anand-viswanathan-vs-kramnik-vladimir"
 },
 {
  "year": 2007,
  "main": "Anand wins the 2007 tournament in Mexico City",
  "sub": "",
  "note": "",
  "score": "62 games",
  "href": "/games/events/world-championship-2007-anand-wins-the-2007-tournament-in-mexico-city"
 },
 {
  "year": 2006,
  "main": "Kramnik",
  "sub": "Topalov",
  "note": "Reunification match",
  "score": "8.5–7.5",
  "href": "/games/events/world-championship-2006-kramnik-vladimir-vs-topalov-veselin"
 },
 {
  "year": 2004,
  "main": "Kramnik",
  "sub": "Leko",
  "note": "Classical title",
  "score": "7–7",
  "href": "/games/events/world-championship-2004-kramnik-vladimir-vs-leko-peter"
 },
 {
  "year": 2000,
  "main": "Kramnik",
  "sub": "Kasparov",
  "note": "Classical title",
  "score": "8.5–6.5",
  "href": "/games/events/world-championship-2000-kramnik-vladimir-vs-kasparov-garry"
 },
 {
  "year": 1998,
  "main": "Karpov",
  "sub": "Anand",
  "note": "FIDE title",
  "score": "5–3",
  "href": "/games/events/world-championship-1998-karpov-anatoly-vs-anand-viswanathan"
 },
 {
  "year": 1996,
  "main": "Karpov",
  "sub": "Kamsky",
  "note": "FIDE title",
  "score": "10.5–7.5",
  "href": "/games/events/world-championship-1996-karpov-anatoly-vs-kamsky-gata"
 },
 {
  "year": 1995,
  "main": "Kasparov",
  "sub": "Anand",
  "note": "PCA title",
  "score": "10.5–7.5",
  "href": "/games/events/world-championship-1995-kasparov-garry-vs-anand-viswanathan"
 },
 {
  "year": 1993,
  "main": "Karpov",
  "sub": "Timman",
  "note": "FIDE title",
  "score": "12.5–8.5",
  "href": "/games/events/world-championship-1993-karpov-anatoly-vs-timman-jan-h"
 },
 {
  "year": 1993,
  "main": "Kasparov",
  "sub": "Short",
  "note": "PCA title",
  "score": "12.5–7.5",
  "href": "/games/events/world-championship-1993-kasparov-garry-vs-short-nigel-d"
 },
 {
  "year": 1990,
  "main": "Kasparov",
  "sub": "Karpov",
  "note": "",
  "score": "12.5–11.5",
  "href": "/games/events/world-championship-1990-kasparov-garry-vs-karpov-anatoly"
 },
 {
  "year": 1987,
  "main": "Kasparov",
  "sub": "Karpov",
  "note": "",
  "score": "12–12",
  "href": "/games/events/world-championship-1987-kasparov-garry-vs-karpov-anatoly"
 },
 {
  "year": 1986,
  "main": "Kasparov",
  "sub": "Karpov",
  "note": "",
  "score": "12.5–11.5",
  "href": "/games/events/world-championship-1986-kasparov-garry-vs-karpov-anatoly"
 },
 {
  "year": 1985,
  "main": "Kasparov",
  "sub": "Karpov",
  "note": "",
  "score": "13–11",
  "href": "/games/events/world-championship-1985-kasparov-garry-vs-karpov-anatoly"
 },
 {
  "year": 1984,
  "main": "Karpov",
  "sub": "Kasparov",
  "note": "Stopped after 48 games with no result",
  "score": "25–23",
  "href": "/games/events/world-championship-1984-karpov-anatoly-vs-kasparov-garry"
 },
 {
  "year": 1981,
  "main": "Karpov",
  "sub": "Korchnoi",
  "note": "",
  "score": "11–7",
  "href": "/games/events/world-championship-1981-karpov-anatoly-vs-korchnoi-viktor"
 },
 {
  "year": 1978,
  "main": "Karpov",
  "sub": "Korchnoi",
  "note": "",
  "score": "16.5–15.5",
  "href": "/games/events/world-championship-1978-karpov-anatoly-vs-korchnoi-viktor"
 },
 {
  "year": 1972,
  "main": "Fischer",
  "sub": "Spassky",
  "note": "",
  "score": "12.5–8.5",
  "href": "/games/events/world-championship-1972-fischer-robert-james-vs-spassky-boris-vasily"
 },
 {
  "year": 1969,
  "main": "Spassky",
  "sub": "Petrosian",
  "note": "",
  "score": "12.5–10.5",
  "href": "/games/events/world-championship-1969-spassky-boris-vasily-vs-petrosian-tigran-v"
 },
 {
  "year": 1966,
  "main": "Petrosian",
  "sub": "Spassky",
  "note": "",
  "score": "12.5–11.5",
  "href": "/games/events/world-championship-1966-petrosian-tigran-v-vs-spassky-boris-vasily"
 },
 {
  "year": 1963,
  "main": "Petrosian",
  "sub": "Botvinnik",
  "note": "",
  "score": "12.5–9.5",
  "href": "/games/events/world-championship-1963-petrosian-tigran-v-vs-botvinnik-mikhail"
 },
 {
  "year": 1961,
  "main": "Botvinnik",
  "sub": "Tal",
  "note": "",
  "score": "13–8",
  "href": "/games/events/world-championship-1961-botvinnik-mikhail-vs-tal-mikhail"
 },
 {
  "year": 1960,
  "main": "Tal",
  "sub": "Botvinnik",
  "note": "",
  "score": "12.5–8.5",
  "href": "/games/events/world-championship-1960-tal-mikhail-vs-botvinnik-mikhail"
 },
 {
  "year": 1958,
  "main": "Botvinnik",
  "sub": "Smyslov",
  "note": "",
  "score": "12.5–10.5",
  "href": "/games/events/world-championship-1958-botvinnik-mikhail-vs-smyslov-vassily"
 },
 {
  "year": 1957,
  "main": "Smyslov",
  "sub": "Botvinnik",
  "note": "",
  "score": "12.5–9.5",
  "href": "/games/events/world-championship-1957-smyslov-vassily-vs-botvinnik-mikhail"
 },
 {
  "year": 1954,
  "main": "Botvinnik",
  "sub": "Smyslov",
  "note": "",
  "score": "12–12",
  "href": "/games/events/world-championship-1954-botvinnik-mikhail-vs-smyslov-vassily"
 },
 {
  "year": 1951,
  "main": "Botvinnik",
  "sub": "Bronstein",
  "note": "",
  "score": "12–12",
  "href": "/games/events/world-championship-1951-botvinnik-mikhail-vs-bronstein-david-i"
 },
 {
  "year": 1948,
  "main": "Botvinnik wins the 1948 match-tournament",
  "sub": "",
  "note": "",
  "score": "50 games",
  "href": "/games/events/world-championship-1948-botvinnik-wins-the-1948-match-tournament"
 },
 {
  "year": 1937,
  "main": "Alekhine",
  "sub": "Euwe",
  "note": "",
  "score": "15.5–9.5",
  "href": "/games/events/world-championship-1937-alekhine-alexander-vs-euwe-max"
 },
 {
  "year": 1935,
  "main": "Euwe",
  "sub": "Alekhine",
  "note": "",
  "score": "15.5–14.5",
  "href": "/games/events/world-championship-1935-euwe-max-vs-alekhine-alexander"
 },
 {
  "year": 1934,
  "main": "Alekhine",
  "sub": "Bogoljubow",
  "note": "",
  "score": "15.5–10.5",
  "href": "/games/events/world-championship-1934-alekhine-alexander-vs-bogoljubow-efim"
 },
 {
  "year": 1929,
  "main": "Alekhine",
  "sub": "Bogoljubow",
  "note": "",
  "score": "15.5–9.5",
  "href": "/games/events/world-championship-1929-alekhine-alexander-vs-bogoljubow-efim"
 },
 {
  "year": 1927,
  "main": "Alekhine",
  "sub": "Capablanca",
  "note": "",
  "score": "18.5–15.5",
  "href": "/games/events/world-championship-1927-alekhine-alexander-vs-capablanca-jose-raul"
 },
 {
  "year": 1921,
  "main": "Capablanca",
  "sub": "Lasker",
  "note": "",
  "score": "9–5",
  "href": "/games/events/world-championship-1921-capablanca-jose-raul-vs-lasker-emanuel"
 },
 {
  "year": 1910,
  "main": "Lasker",
  "sub": "Janowsky",
  "note": "",
  "score": "9.5–1.5",
  "href": "/games/events/world-championship-1910-lasker-emanuel-vs-janowsky-dawid-markelowicz"
 },
 {
  "year": 1910,
  "main": "Lasker",
  "sub": "Schlechter",
  "note": "",
  "score": "5–5",
  "href": "/games/events/world-championship-1910-lasker-emanuel-vs-schlechter-carl"
 },
 {
  "year": 1908,
  "main": "Lasker",
  "sub": "Tarrasch",
  "note": "",
  "score": "10.5–5.5",
  "href": "/games/events/world-championship-1908-lasker-emanuel-vs-tarrasch-siegbert"
 },
 {
  "year": 1907,
  "main": "Lasker",
  "sub": "Marshall",
  "note": "",
  "score": "11.5–3.5",
  "href": "/games/events/world-championship-1907-lasker-emanuel-vs-marshall-frank-james"
 },
 {
  "year": 1896,
  "main": "Lasker",
  "sub": "Steinitz",
  "note": "",
  "score": "12.5–4.5",
  "href": "/games/events/world-championship-1896-lasker-emanuel-vs-steinitz-william"
 },
 {
  "year": 1894,
  "main": "Lasker",
  "sub": "Steinitz",
  "note": "",
  "score": "12–7",
  "href": "/games/events/world-championship-1894-lasker-emanuel-vs-steinitz-william"
 },
 {
  "year": 1892,
  "main": "Steinitz",
  "sub": "Chigorin",
  "note": "",
  "score": "12.5–10.5",
  "href": "/games/events/world-championship-1892-steinitz-william-vs-chigorin-mikhail"
 },
 {
  "year": 1890,
  "main": "Steinitz",
  "sub": "Gunsberg",
  "note": "",
  "score": "10.5–8.5",
  "href": "/games/events/world-championship-1890-steinitz-william-vs-gunsberg-isidor"
 },
 {
  "year": 1889,
  "main": "Steinitz",
  "sub": "Chigorin",
  "note": "",
  "score": "10.5–6.5",
  "href": "/games/events/world-championship-1889-steinitz-william-vs-chigorin-mikhail"
 },
 {
  "year": 1886,
  "main": "Steinitz",
  "sub": "Zukertort",
  "note": "",
  "score": "12.5–7.5",
  "href": "/games/events/world-championship-1886-steinitz-william-vs-zukertort-johannes-hermann"
 }
];

const CANDIDATES: [number, string, number][] = [
 [
  2026,
  "Javokhir Sindarov",
  60
 ],
 [
  2024,
  "Gukesh Dommaraju",
  55
 ],
 [
  2022,
  "Ian Nepomniachtchi",
  55
 ],
 [
  2021,
  "Ding Liren",
  28
 ],
 [
  2020,
  "Maxime Vachier-Lagrave",
  28
 ],
 [
  2018,
  "Fabiano Caruana",
  56
 ],
 [
  2016,
  "Sergey Karjakin",
  60
 ],
 [
  2015,
  "Laurent Fressinet",
  15
 ],
 [
  2014,
  "Viswanathan Anand",
  56
 ],
 [
  2013,
  "Magnus Carlsen",
  56
 ],
 [
  2011,
  "Alexander Grischuk",
  54
 ],
 [
  2007,
  "Alexander Grischuk",
  97
 ],
 [
  1998,
  "Alexei Shirov",
  10
 ],
 [
  1995,
  "Gata Kamsky",
  28
 ],
 [
  1994,
  "Viswanathan Anand",
  116
 ],
 [
  1993,
  "Nigel Short",
  13
 ],
 [
  1992,
  "Nigel Short",
  27
 ],
 [
  1991,
  "Artur Yusupov",
  84
 ],
 [
  1990,
  "Anatoly Karpov",
  10
 ],
 [
  1989,
  "Artur Yusupov",
  36
 ],
 [
  1988,
  "Jon Speelman",
  37
 ],
 [
  1986,
  "Artur Yusupov",
  27
 ],
 [
  1985,
  "Jan Timman",
  101
 ],
 [
  1984,
  "Garry Kasparov",
  11
 ],
 [
  1983,
  "Vassily Smyslov",
  47
 ],
 [
  1980,
  "Viktor Korchnoi",
  74
 ],
 [
  1977,
  "Boris Vasily Spassky",
  85
 ],
 [
  1974,
  "Anatoly Karpov",
  77
 ],
 [
  1971,
  "Bobby Fischer",
  62
 ],
 [
  1968,
  "Boris Vasily Spassky",
  63
 ],
 [
  1965,
  "Boris Vasily Spassky",
  63
 ],
 [
  1962,
  "Paul Keres",
  113
 ],
 [
  1959,
  "Mikhail Tal",
  112
 ],
 [
  1956,
  "Vassily Smyslov",
  90
 ],
 [
  1953,
  "Vassily Smyslov",
  210
 ],
 [
  1950,
  "David Bronstein",
  104
 ]
];

const ELITE: { slug: string; name: string; editions: number; from: number; to: number; latest: number; top: string }[] = [
  { slug: "tata-steel-masters", name: "Tata Steel Masters", editions: 46, from: 1953, to: 2026, latest: 2026, top: "Nodirbek Abdusattorov" },
  { slug: "dortmund", name: "Dortmund", editions: 38, from: 1928, to: 2026, latest: 2026, top: "Matthias Bluebaum" },
  { slug: "fide-world-cup", name: "FIDE World Cup", editions: 18, from: 1988, to: 2026, latest: 2026, top: "Wei Yi" },
  { slug: "chess-olympiad", name: "Chess Olympiad", editions: 15, from: 1988, to: 2026, latest: 2026, top: "Maxime Lagarde" },
  { slug: "sinquefield-cup", name: "Sinquefield Cup", editions: 13, from: 2013, to: 2026, latest: 2026, top: "Wesley So" },
  { slug: "norway-chess", name: "Norway Chess", editions: 13, from: 2014, to: 2026, latest: 2026, top: "Wesley So" },
  { slug: "london-chess-classic", name: "London Chess Classic", editions: 13, from: 2010, to: 2025, latest: 2025, top: "Nodirbek Abdusattorov" },
  { slug: "fide-grand-swiss", name: "FIDE Grand Swiss", editions: 4, from: 2019, to: 2025, latest: 2025, top: "Vincent Keymer" },
  { slug: "superbet-chess-classic", name: "Superbet Chess Classic", editions: 4, from: 2021, to: 2025, latest: 2025, top: "Praggnanandhaa Rameshbabu" },
  { slug: "grenke-chess-classic", name: "Grenke Chess Classic", editions: 6, from: 2013, to: 2024, latest: 2024, top: "Magnus Carlsen" },
  { slug: "gashimov-memorial", name: "Gashimov Memorial", editions: 9, from: 2014, to: 2023, latest: 2023, top: "Vidit Gujrathi" },
  { slug: "fide-grand-prix", name: "FIDE Grand Prix", editions: 11, from: 2000, to: 2022, latest: 2022, top: "Wesley So" },
  { slug: "tal-memorial", name: "Tal Memorial", editions: 13, from: 1992, to: 2021, latest: 2021, top: "Onischuk" },
  { slug: "moscow", name: "Moscow", editions: 52, from: 1899, to: 2019, latest: 2019, top: "Ian Nepomniachtchi" },
  { slug: "zurich-chess-challenge", name: "Zurich Chess Challenge", editions: 1, from: 2014, to: 2014, latest: 2014, top: "Magnus Carlsen" },
  { slug: "linares", name: "Linares", editions: 20, from: 1983, to: 2013, latest: 2013, top: "Maxime Vachier-Lagrave" },
  { slug: "hastings", name: "Hastings", editions: 33, from: 1895, to: 2012, latest: 2012, top: "Wang Yue" },
  { slug: "st-petersburg", name: "St Petersburg", editions: 14, from: 1893, to: 2012, latest: 2012, top: "Vadim Zvjaginsev" },
  { slug: "new-york", name: "New York", editions: 34, from: 1892, to: 2010, latest: 2010, top: "Pentala Harikrishna" },
  { slug: "carlsbad", name: "Carlsbad", editions: 7, from: 1902, to: 2007, latest: 2007, top: "Vladimir Akopian" },
  { slug: "bled", name: "Bled", editions: 7, from: 1931, to: 2002, latest: 2002, top: "Viktor Korchnoi" },
  { slug: "avro", name: "AVRO", editions: 1, from: 1938, to: 1938, latest: 1938, top: "Reuben Fine" },
  { slug: "nottingham", name: "Nottingham", editions: 1, from: 1936, to: 1936, latest: 1936, top: "Mikhail Botvinnik" },
  { slug: "san-sebastian", name: "San Sebastian", editions: 2, from: 1911, to: 1912, latest: 1912, top: "Akiba Rubinstein" },
];

function fenAfterPlies(san: string, plies: number) {
  
  const c = new Chess();
  try {
    for (const m of san.split(/\s+/).slice(0, plies)) c.move(m);
    return c.fen();
  } catch { return new Chess().fen(); }
}

const NOTE_ZH: Record<string, string> = {
  "Classical title": "古典赛制冠军", "FIDE title": "国际棋联冠军", "PCA title": "PCA 冠军",
  Unfinished: "未完赛", Forfeit: "对手弃权", "vs Karpov": "对 Karpov",
  "Mexico City tournament": "墨西哥城锦标赛", "Reunification match": "统一赛", "62 games": "62 局",
};

export default function GamesClient({ initial }: { initial: Record<string, string> }) {
  const { t, lang } = useI18n();
  const zh = lang === "zh";
  const router = useRouter();
  const [player, setPlayer] = useState(initial.player || "");
  const [opponent, setOpponent] = useState(initial.opponent || "");
  const [opening, setOpening] = useState(initial.opening || "");
  const [side, setSide] = useState(initial.side || "");
  const [result, setResult] = useState(initial.result || "");
  const [from, setFrom] = useState(initial.from || "");
  const [to, setTo] = useState(initial.to || "");
  const [strong, setStrong] = useState(Boolean(initial.strong));
  const [page, setPage] = useState(Number(initial.page || 1));
  const [data, setData] = useState<{ total: number; games: GameItem[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [fams, setFams] = useState<Fam[]>([]);
  const [players, setPlayers] = useState<PlayerItem[]>([]);
  const [stats, setStats] = useState<{ games: number; minYear: number; maxYear: number; titleMatches: { n: number }; candidates: { n: number }; eliteEvents: { n: number } } | null>(null);
  const [showGames, setShowGames] = useState<GameItem[]>([]);
  const [worldEvents, setWorldEvents] = useState<{ name: string; games: number; from_yr: number; to_yr: number }[]>([]);
  const [candEvents, setCandEvents] = useState<{ name: string; games: number; from_yr: number; to_yr: number; top?: string }[]>([]);
  const [eliteCards, setEliteCards] = useState<{ name: string; editions: number; from: number; to: number; games: number }[]>([]);
  const [activeIdx, setActiveIdx] = useState(11);
  const [showBoard, setShowBoard] = useState<{ fen: string; hl: string[] }>({ fen: SHOWCASE_FEN, hl: ["e6", "e2"] });
  const hasQuery = Boolean(initial.player || initial.opponent || initial.opening || initial.side || initial.result || initial.from || initial.to || initial.event || initial.strong || initial.q);

  useEffect(() => {
    fetch("/api/stats").then((r) => r.json()).then((d) => setStats(d)).catch(() => {});
    fetch("/api/events?kind=title&limit=200").then((r) => r.json()).then((d) => setWorldEvents(d.events || [])).catch(() => {});
    fetch("/api/events?kind=candidates&limit=200").then((r) => r.json()).then((d) => setCandEvents(d.events || [])).catch(() => {});
    fetch("/api/events?kind=elite&limit=2000").then((r) => r.json()).then((d) => {
      const map = new Map<string, { name: string; editions: number; from: number; to: number; games: number }>();
      for (const e of (d.events || []) as { name: string; games: number; from_yr: number; to_yr: number }[]) {
        const base = e.name.replace(/^\d+(st|nd|rd|th)\s+/i, "").replace(/\s*\d{4}$/, "").trim();
        if (!base) continue;
        const cur = map.get(base);
        if (cur) { cur.editions++; cur.games += e.games; cur.from = Math.min(cur.from, e.from_yr); cur.to = Math.max(cur.to, e.to_yr); }
        else map.set(base, { name: base, editions: 1, from: e.from_yr, to: e.to_yr, games: e.games });
      }
      setEliteCards([...map.values()].sort((a, b) => b.games - a.games).slice(0, 24));
    }).catch(() => {});
    setShowGames(SHOWCASE_GAMES); setActiveIdx(11);
  }, []);

  useEffect(() => {
    const g = showGames[activeIdx];
    if (!g) return;
    let off = false;
    fetch(`/api/game/${g.id}`).then((r) => r.json()).then((d) => {
      if (off || !d || !d.moves) return;
      try {
        const c = new Chess();
        let last: { from: string; to: string } | null = null;
        for (const mv of String(d.moves).split(/\s+/).filter(Boolean)) {
          const r = c.move(mv);
          if (r) last = { from: r.from, to: r.to };
        }
        setShowBoard({ fen: c.fen(), hl: last ? [last.from, last.to] : [] });
      } catch {}
    }).catch(() => {});
    return () => { off = true; };
  }, [showGames, activeIdx]);

  useEffect(() => {
    if (hasQuery) return;
    fetch("/api/openings?limit=60").then((r) => r.json()).then((d) => setFams((d.openings || []).slice(0, 24))).catch(() => {});
    fetch("/api/players?limit=60").then((r) => r.json()).then((d) => setPlayers(d.players || [])).catch(() => {});
  }, [hasQuery]);

  useEffect(() => {
    if (!hasQuery) { setData(null); return; }
    const sp = new URLSearchParams();
    for (const k of ["player", "opponent", "opening", "side", "result", "from", "to", "event", "q"]) if (initial[k]) sp.set(k, initial[k]);
    if (initial.strong) sp.set("strong", "1");
    sp.set("page", String(page));
    sp.set("per", "20");
    setLoading(true);
    fetch(`/api/games?${sp.toString()}`).then((r) => r.json()).then((d) => setData(d)).catch(() => setData({ total: 0, games: [] })).finally(() => setLoading(false));
  }, [initial, hasQuery, page]);

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const sp = new URLSearchParams();
    if (player.trim()) sp.set("player", player.trim());
    if (opponent.trim()) sp.set("opponent", opponent.trim());
    if (opening.trim()) sp.set("opening", opening.trim());
    if (side) sp.set("side", side);
    if (result) sp.set("result", result);
    if (from.trim()) sp.set("from", from.trim());
    if (to.trim()) sp.set("to", to.trim());
    if (strong) sp.set("strong", "1");
    router.push(`/games${sp.toString() ? `?${sp.toString()}` : ""}`);
  };

  const goPage = (p: number) => {
    setPage(p);
    const sp = new URLSearchParams();
    for (const k of ["player", "opponent", "opening", "side", "result", "from", "to", "event", "q"]) if (initial[k]) sp.set(k, initial[k]);
    if (initial.strong) sp.set("strong", "1");
    sp.set("page", String(p));
    router.push(`/games?${sp.toString()}`);
  };

  const displayPlayers = useMemo(
    () => [...DISPLAY_PLAYERS, ...players.filter((p) => !DISPLAY_PLAYERS.some((d) => d.name === p.name))].slice(0, 60),
    [players],
  );
  const displayFams = useMemo(
    () => [...DISPLAY_FAMS, ...fams.filter((f) => !DISPLAY_FAMS.some((d) => d.name === f.name))].slice(0, 24),
    [fams],
  );

  const startCards = useMemo(() => {
    const order = [353367, 352542, 194136, 350819];
    const fenMap: Record<number, string> = {
      353367: "b2r3r/k4p1p/p2q1np1/NppP4/3R1Q2/P4PPB/1PP4P/1K2R3 b - - 0 24",
      352542: "r2qr1k1/5ppp/p4n2/1pbP1bB1/8/N1Nn1B2/PP1Q1PPP/3R1RK1 b - - 0 1",
      194136: "2rq1rk1/pb3ppN/4p3/1pb1n3/3P1Pn1/P1N5/1PQ1B1PP/R1B2RK1 w - - 3 17",
      350819: "4q2k/2r1r1p1/4PR1p/p1p5/P2pQ2P/1P1B1R2/6P1/6K1 w - - 0 1",
    };
    const hlMap: Record<number, string[]> = {
      353367: ["d4", "d1"],
      352542: ["b4", "d3"],
      194136: ["d7", "e5"],
      350819: ["f6", "f5"],
    };
    const titleMap: Record<number, string> = {
      353367: "Kasparov vs Topalov, 1999",
      352542: "Karpov vs Kasparov, 1985",
      194136: "Aronian vs Anand, 2013",
      350819: "Fischer vs Spassky, 1972",
    };
    return order.flatMap((id) => {
      const g = FEATURED.find((x) => x.id === id);
      if (!g) return [];
      const desc: Record<number, string> = {
        353367: "Kasparov gives up a rook, and the black king walks all the way across the board.",
        352542: "Kasparov plants a knight on d3, deep in White's position.",
        194136: "Anand leaves a knight to be taken, because his attack is worth more.",
        350819: "Fischer gives up a rook to break open the king on h8.",
      };
      return [{ ...g, fen: fenMap[id], hl: hlMap[id], title: titleMap[id], desc: desc[id] }];
    });
  }, []);

  const status = (n: number): "won" | "drawn" | "lost" => (n === 5 || n === 6 || n === 12 ? "won" : n === 11 ? "lost" : "drawn");
  const buttonClass = (s: "won" | "drawn" | "lost") =>
    "grid size-11 text-base place-items-center rounded-md border font-semibold tabular-nums transition-transform hover:-translate-y-0.5 hover:border-accent " +
    (s === "won" ? "bg-ink text-on-accent border-ink" : s === "lost" ? "bg-surface text-ink border-ink" : "bg-tint text-muted border-line");

  const outcome = (g: GameItem): "won" | "drawn" | "lost" => {
    const whiteIs = g.white.toLowerCase().includes("gukesh");
    const won = (whiteIs && g.result === "1-0") || (!whiteIs && g.result === "0-1");
    const lost = (whiteIs && g.result === "0-1") || (!whiteIs && g.result === "1-0");
    return won ? "won" : lost ? "lost" : "drawn";
  };
  const showTally = () => {
    let w = 0, d = 0, l = 0;
    for (const o of SHOWCASE_STATUS) { if (o === "won") w++; else if (o === "lost") l++; else d++; }
    return { w, d, l };
  };
  const fmtScore = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  const showPoint = () => { const t2 = showTally(); return fmtScore(t2.w + t2.d * 0.5); };
  const showAgainst = () => { const t2 = showTally(); return fmtScore(t2.l + t2.d * 0.5); };
  const activeGame = showGames[activeIdx];

  return (
    <>
      <style>{FONT_WEIGHT_CSS}</style>
      <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">
      <header className="grid gap-x-10 gap-y-4 border-b border-line pb-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <h1 className="text-6xl font-semibold sm:text-7xl">{t("games.title")}</h1>
          <p className="mt-3 max-w-2xl text-lg text-muted">{zh ? `${(stats?.games ?? 432591).toLocaleString()} 局对局，${stats?.minYear ?? 1783} 至 ${stats?.maxYear ?? 2026} 年：每一场世界冠军赛、每一届候选人赛，以及其间的精英赛事。挑一盘，自己找出关键着法。` : `432,591 games from 1749 to 2026: every world championship match, every Candidates, and the elite tournaments in between. Pick one and find the key moves yourself.`}</p>
        </div>
        <dl className="grid grid-cols-3 divide-x divide-line border-y border-line text-center lg:min-w-[26rem]">
          <div className="px-4 py-3"><dt className="text-sm text-muted">{t("games.titleMatches")}</dt><dd className="font-display text-4xl font-semibold tabular-nums">54</dd></div>
          <div className="px-4 py-3"><dt className="text-sm text-muted">{t("games.candidates")}</dt><dd className="font-display text-4xl font-semibold tabular-nums">36</dd></div>
          <div className="px-4 py-3"><dt className="text-sm text-muted">{t("games.elite")}</dt><dd className="font-display text-4xl font-semibold tabular-nums">375</dd></div>
        </dl>
      </header>

      <form className="mt-6" action="/games/search" onSubmit={submit}>
        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_auto]">
          <div className="relative"><label className="mb-1 block text-sm">{t("games.player")}</label><input className="field" autoComplete="off" spellCheck="false" name="player" value={player} onChange={(e) => setPlayer(e.target.value)} /></div>
          <div className="relative"><label className="mb-1 block text-sm">{t("games.against")}</label><input className="field" autoComplete="off" spellCheck="false" name="opponent" value={opponent} onChange={(e) => setOpponent(e.target.value)} /></div>
          <div className="relative"><label className="mb-1 block text-sm">{t("games.opening")}</label><input className="field" autoComplete="off" spellCheck="false" name="opening" value={opening} onChange={(e) => setOpening(e.target.value)} /></div>
          <button className="button-primary" type="submit">{t("games.search")}</button>
        </div>
        <details className="mt-2">
          <summary className="inline-flex min-h-10 items-center text-sm text-muted hover:text-ink">{t("games.more")}</summary>
          <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-4 lg:max-w-4xl lg:grid-cols-[1fr_1fr_6rem_6rem_auto]">
            <label className="grid gap-1 text-sm">{t("games.side")}
              <select className="field" name="side" value={side} onChange={(e) => setSide(e.target.value)}>
                <option value="">{t("games.any")}</option><option value="white">{t("games.white")}</option><option value="black">{t("games.black")}</option>
              </select></label>
            <label className="grid gap-1 text-sm">{t("games.result")}
              <select className="field" name="result" value={result} onChange={(e) => setResult(e.target.value)}>
                <option value="">{t("games.any")}</option><option value="win">{t("games.won")}</option><option value="loss">{t("games.lost")}</option><option value="draw">{t("games.drew")}</option>
              </select></label>
            <label className="grid gap-1 text-sm">{t("games.from")}<input className="field" inputMode="numeric" pattern="\d{4}" title={zh ? "年份，例如 1985" : "A year, like 1985"} name="from" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label className="grid gap-1 text-sm">{t("games.to")}<input className="field" inputMode="numeric" pattern="\d{4}" title={zh ? "年份，例如 2026" : "A year, like 2026"} name="to" value={to} onChange={(e) => setTo(e.target.value)} /></label>
            <label className="col-span-2 flex h-10 items-center gap-2 text-sm lg:col-span-1"><input type="checkbox" className="size-4 accent-accent" name="elite" value="1" checked={strong} onChange={(e) => setStrong(e.target.checked)} />{zh ? "双方都在 2600 分以上" : "Both players 2600+"}</label>
          </div>
        </details>
      </form>

      {hasQuery ? (
        <section className="mt-8">
          {loading && <p className="text-muted">{t("games.loading")}</p>}
          {data && (
            <>
              <p className="text-muted">{data.total.toLocaleString()} {t("games.results")}</p>
              {data.total === 0 ? <p className="mt-4 text-muted">{t("games.noResults")}</p> : (
                <ul className="mt-4 divide-y divide-line border-y border-line">
                  {data.games.map((g) => (
                    <li key={g.id}>
                      <Link href={`/game/${g.id}`} className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-baseline gap-3 px-2 py-3 hover:bg-tint">
                        <span className="text-sm text-muted tabular-nums">{g.yr || "—"}</span>
                        <span className="min-w-0 truncate"><span className="font-semibold">{g.white}</span> vs {g.black} <span className="text-muted">· {g.event || g.opening}</span></span>
                        <span className="font-display text-xl font-semibold tabular-nums">{g.result}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {data.total > 20 && (
                <div className="mt-5 flex items-center gap-3">
                  <button className="button" disabled={page <= 1} onClick={() => goPage(page - 1)}>{t("games.prev")}</button>
                  <span className="text-sm tabular-nums">{page} / {Math.max(1, Math.ceil(data.total / 20))}</span>
                  <button className="button" disabled={page >= Math.ceil(data.total / 20)} onClick={() => goPage(page + 1)}>{t("games.next")}</button>
                </div>
              )}
            </>
          )}
        </section>
      ) : (
        <>
          <section aria-labelledby="latest" className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-center">
            <div>
              <p className="text-sm font-semibold tracking-wide text-accent uppercase">{zh ? "最新世界冠军赛 · 2026 · 日内瓦" : "Latest world championship · 2026 · Geneva, Switzerland"}</p>
              <h2 id="latest" className="mt-3 grid grid-cols-[1fr_auto_1fr] items-baseline gap-4 sm:gap-8">
                <span className="text-right text-5xl font-semibold sm:text-7xl">Sindarov</span>
                <span className="font-display text-6xl font-bold tabular-nums sm:text-8xl">{showPoint()}<span className="px-2 text-muted">–</span>{showAgainst()}</span>
                <span className="text-5xl font-semibold text-muted sm:text-7xl">Dommaraju</span>
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-muted">{zh ? `Javokhir Sindarov 从古克什·多玛拉朱手中夺得世界冠军头衔，以 3 胜 1 负 9 和夺冠。` : `Javokhir Sindarov takes the title from Gukesh Dommaraju, winning 3 games to 1 with 9 drawn.`}</p>
              <div className="mt-6 flex flex-col items-center gap-3">
                <ol className="flex flex-wrap gap-1.5" aria-label={zh ? "逐局结果，辛达罗夫" : "Game by game, for Sindarov"}>
                  {showGames.map((g, i) => (
                    <li key={g.id}>
                      <Link onMouseEnter={() => setActiveIdx(i)} onClick={() => setActiveIdx(i)} className={buttonClass(SHOWCASE_STATUS[i])} href={`/game/${g.id}`}
                        title={`${zh ? "第" : "Game"} ${i + 1}: ${g.white} vs ${g.black}, ${g.result}`}>{i + 1}</Link>
                    </li>
                  ))}
                </ol>
                <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-muted">
                  <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm border border-ink bg-ink" />{zh ? "辛达罗夫胜" : "Sindarov won"}</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm border border-line bg-tint" />{zh ? "辛达罗夫和" : "Sindarov drawn"}</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm border border-ink bg-surface" />{zh ? "辛达罗夫负" : "Sindarov lost"}</span>
                </div>
              </div>
              <Link className="button mt-6 mx-auto flex w-fit" href="/games/search?event=WCh%202026">{zh ? "该场比赛全部 13 局" : "All 13 games of the match"}</Link>
            </div>
            {activeGame && (
              <Link className="group block w-[422px] max-w-none lg:w-full" href={`/game/${activeGame.id}`}>
                <Board fen={showBoard.fen} highlights={showBoard.hl} ariaLabel={zh ? "所选对局的终局" : "How the selected game ended"} />
                <p className="mt-3 font-display text-2xl font-semibold group-hover:text-accent">{zh ? `第 ${activeIdx + 1} 局：` : `Game ${activeIdx + 1}: `}{activeGame.white.split(",")[0]} vs {activeGame.black.split(",")[0]}, {activeGame.result}</p>
                <p className="text-muted">{zh ? "这是辛达罗夫取胜的局面。打开它，找出走向胜利的着法。" : "The position Sindarov won from. Open it to find the moves that got there."}</p>
              </Link>
            )}
          </section>

          <section aria-labelledby="matches" className="mt-14 border-t border-line pt-10">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2 id="matches" className="text-4xl font-semibold">{zh ? "历届世界冠军赛" : "Every title match"}</h2>
              <p className="text-sm text-muted">{zh ? "1886 至 2024。胜者在前。" : "1886 to 2024. Winner first."}</p>
            </div>
            <ol className="mt-5 gap-x-10 sm:columns-2 xl:columns-3">
              {MATCHES.map((m) => (
                <li key={m.href} className="break-inside-avoid border-b border-line">
                  <Link href={m.href} className="grid grid-cols-[3.25rem_1fr_auto] items-baseline gap-3 px-2 py-2.5 hover:bg-tint">
                    <span className="text-sm text-muted tabular-nums">{m.year}</span>
                    <span className="min-w-0">
                      <span className="font-semibold">{m.main}</span>
                      {m.sub && <span className="text-muted"> vs {m.sub}</span>}
                      {m.note && <span className="block text-sm text-muted">{zh ? ({ "Classical title": "古典赛制冠军", "FIDE title": "国际棋联冠军", "PCA title": "PCA 冠军", "Stopped after 48 games with no result": "48 局后中止，未分胜负" }[m.note] || m.note) : m.note}</span>}
                    </span>
                    <span className="font-display text-xl font-semibold tabular-nums">{m.score}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="candidates" className="mt-14 border-t border-line pt-10">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2 id="candidates" className="text-4xl font-semibold">{zh ? "候选人赛" : "Candidates"}</h2>
              <p className="text-sm text-muted">{zh ? "每一周期中谁赢得了挑战资格。显示最高得分者。" : "Who earned the right to challenge, each cycle. Top scorer shown."}</p>
            </div>
            <ul className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4 lg:grid-cols-6">
              {CANDIDATES.map(([year, top, games]) => (
                <li key={year} className="bg-surface">
                  <Link href={`/games/events/candidates-${year}`} className="block h-full px-3 py-3 hover:bg-tint">
                    <span className="font-display text-3xl font-semibold tabular-nums">{year}</span>
                    <span className="block truncate text-sm">{top}</span>
                    <span className="block text-xs text-muted tabular-nums">{games} {zh ? "局" : "games"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="elite" className="mt-14 border-t border-line pt-10">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2 id="elite" className="text-4xl font-semibold">{zh ? "精英赛事" : "Elite tournaments"}</h2>
              <Link className="text-sm font-medium text-accent underline-offset-4 hover:underline" href="/games/events">{zh ? "按年份查看全部赛事" : "Every event, by year"}</Link>
            </div>
            <ul className="mt-5 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
              {ELITE.map((e) => (
                <li key={e.slug} className="bg-surface">
                  <Link href={`/games/series/${e.slug}`} className="flex h-full flex-col justify-between gap-4 p-4 hover:bg-tint">
                    <span><span className="block font-display text-2xl leading-tight font-semibold">{e.name}</span><span className="text-sm text-muted tabular-nums">{e.editions} {zh ? "届" : e.editions === 1 ? "edition" : "editions"}, {e.from === e.to ? e.from : `${e.from}–${e.to}`}</span></span>
                    <span className="text-sm"><span className="text-muted tabular-nums">{e.latest}: </span>{e.top}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section aria-label={zh ? "从这些对局开始" : "Start with one of these"} className="mt-14 border-t border-line pt-10">
            <h2 className="mb-5 text-3xl font-semibold">{zh ? "从这些对局开始" : "Start with one of these"}</h2>
            <ul className="grid grid-cols-2 gap-x-5 gap-y-8 lg:grid-cols-4 lg:gap-x-8">
              {startCards.map((g) => (
                <li key={g.id}>
                  <Link className="group block" href={`/game/${g.id}`}>
                    <Board fen={g.fen} highlights={g.hl} ariaLabel={g.title} />
                    <h3 className="mt-4 text-2xl leading-tight font-semibold group-hover:text-accent">{g.title.replace(/,\s\d{4}$/, "")}<span className="font-normal text-muted tabular-nums">{g.title.match(/,\s\d{4}$/)?.[0]}</span></h3>
                    <p className="mt-1.5 leading-relaxed text-muted">{g.desc}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <div className="mt-14 grid gap-10 border-t border-line pt-10 xl:grid-cols-[minmax(0,1fr)_320px]">
            <section aria-labelledby="players">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                <h2 id="players" className="text-3xl font-semibold">{zh ? "超级特级大师" : "Super grandmasters"}</h2>
                <div className="flex flex-wrap gap-1">
                  <button type="button" className="flex min-h-10 items-center rounded-md px-3 text-sm bg-tint font-semibold text-accent">{zh ? "全部时期" : "All time"}</button>
                  <button type="button" className="flex min-h-10 items-center rounded-md px-3 text-sm text-muted hover:text-ink">{zh ? "现役" : "Playing now"}</button>
                  <button type="button" className="flex min-h-10 items-center rounded-md px-3 text-sm text-muted hover:text-ink">{zh ? "传奇" : "Legends"}</button>
                  <button type="button" className="flex min-h-10 items-center rounded-md px-3 text-sm text-muted hover:text-ink">{zh ? "等级分之前" : "Before ratings"}</button>
                  <button type="button" className="flex min-h-10 items-center rounded-md px-3 text-sm text-muted hover:text-ink">{zh ? "世界冠军" : "World champions"}</button>
                </div>
              </div>
              <p className="mt-1 text-sm text-muted">{zh ? "按最高古典等级分排序" : "Ordered by highest classical rating"}</p>
              <ol className="mt-3 gap-x-8 sm:columns-2 2xl:columns-3">
                {displayPlayers.map((pl, i) => (
                  <li key={pl.name} className="break-inside-avoid border-b border-line">
                    <Link href={`/games/search?player=${encodeURIComponent(pl.name).replace(/%20/g, "+")}`} className="grid grid-cols-[2rem_1fr_auto] items-center gap-2 py-2 hover:bg-tint">
                      <span className="text-right text-sm text-muted tabular-nums">{i + 1}</span>
                      <span>
                        <span className="font-medium">{pl.name}</span>
                        <span className="block text-sm text-muted tabular-nums">{pl.from_yr} {zh ? "至" : "to"} {pl.to_yr}, {pl.games.toLocaleString()} {zh ? "局" : "games"}</span>
                      </span>
                      <span className="pr-2 text-lg font-semibold tabular-nums">{pl.elo}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
            <section aria-labelledby="openings">
              <h2 id="openings" className="flex min-h-10 items-center text-3xl font-semibold">{zh ? "开局" : "Openings"}</h2>
              <p className="mt-1 text-sm text-muted">{zh ? "按对局数量排序。每个开局都可在棋盘上展开。" : "Ordered by number of games. Each opens on a board."}</p>
              <ul className="mt-3 gap-x-8 sm:columns-2 xl:columns-1">
                {displayFams.map((f) => (
                  <li key={f.name} className="break-inside-avoid border-b border-line">
                    <Link className="flex min-h-10 items-center justify-between gap-3 px-2 hover:bg-tint" href={`/openings/${slugify(f.name)}`}>
                      <span>{zh ? (f.name) : f.name}</span>
                      <span className="text-sm tabular-nums text-muted">{f.count.toLocaleString("en-US")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
      </main>
    </>
  );
}
