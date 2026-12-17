import GamesClient from "@/components/GamesClient";

export default async function GamesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const init: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) {
    if (typeof v === "string") init[k] = v;
  }
  return <GamesClient initial={init} />;
}
