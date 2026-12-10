import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

const platforms: Readonly<Record<string, string>> = {
  itch: "itch.io",
  poki: "Poki",
  crazygames: "CrazyGames",
  facebook: "Facebook",
  "addicting-games": "Addicting Games",
  gamepix: "GamePix",
  "arcade-picks": "Arcade Picks",
  youtube: "YouTube",
  famobi: "Famobi",
  gamedistribution: "GameDistribution",
  playgama: "Playgama",
  funtazio: "Funtazio",
  gamejolt: "Game Jolt",
  arkadium: "Arkadium",
  discord: "Discord",
  slack: "Slack",
  reddit: "Reddit",
};

export const metadata: Metadata = {
  title: "Play more trivia | Trivia Clan",
  description: "Play a quick trivia round or discover the full Trivia Clan game.",
  robots: { index: false, follow: true },
};

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(platforms).map((source) => ({ source }));
}

export default async function PortalLanding({ params }: { params: Promise<{ source: string }> }) {
  const { source } = await params;
  if (!Object.hasOwn(platforms, source)) notFound();
  return (
    <main className="h-dvh overflow-y-auto bg-[#171a19] px-5 py-8 text-[#f7f5ee] sm:px-8">
      <section className="mx-auto flex min-h-full max-w-md flex-col items-start justify-center">
        <Link href="/" prefetch={false} className="mb-8 flex items-center gap-3 text-sm font-bold">
          {/* Reuse the published Quick Play mark. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/arcade/quick-play/bird.png" alt="" width={36} height={36} className="rounded-lg" />
          Trivia Clan
        </Link>
        <p className="mb-3 text-xs font-bold tracking-[0.13em] text-[#dacbff] uppercase">
          Welcome from {platforms[source]}
        </p>
        <h1 className="text-4xl leading-[1.08] font-extrabold tracking-tight sm:text-5xl">
          Ready for your next round?
        </h1>
        <p className="mt-4 max-w-sm text-base leading-relaxed text-[#deded5]">
          Try ten quick questions, or explore the full game for daily trivia, duels and leagues.
        </p>
        <div className="mt-7 grid w-full gap-3 sm:w-auto sm:grid-cols-2">
          <Link href="/" prefetch={false} className="flex min-h-11 items-center justify-center rounded-xl bg-[#d7fa52] px-5 py-3 text-center text-sm font-bold text-[#171a19] hover:bg-[#e0ff78]">
            Explore Trivia Clan
          </Link>
          <a href="/arcade/quick-play" className="flex min-h-11 items-center justify-center rounded-xl border border-[#8c9284] px-5 py-3 text-center text-sm font-bold hover:bg-white/10">
            Play a free round
          </a>
        </div>
        <p className="mt-3 text-sm text-[#ced0c7]">No sign-up needed for Quick Play.</p>
      </section>
    </main>
  );
}
