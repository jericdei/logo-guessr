import type { Metadata } from "next";
import Link from "next/link";
import { Leaderboard } from "@/components/home/Leaderboard";
import { Logo } from "@/components/ui/Logo";

export const metadata: Metadata = {
  title: "Leaderboard · logo-guessr",
};

/** Not linked from anywhere: open /leaderboard directly to check the standings. */
export default function LeaderboardPage() {
  return (
    <main className="mx-auto max-w-xl space-y-8 px-4 py-10 lg:py-20">
      <Link href="/" aria-label="Home" className="inline-block">
        <Logo className="text-5xl" />
      </Link>
      <Leaderboard />
    </main>
  );
}
