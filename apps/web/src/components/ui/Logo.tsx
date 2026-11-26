import { cn } from "@/lib/cn";

/** The wordmark, with an eraser swipe through it (the game in a nutshell). */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("relative inline-block font-display font-extrabold tracking-tight", className)}>
      <span className="bg-gradient-to-r from-lime via-aqua to-hot bg-clip-text text-transparent">logo</span>
      <span className="text-white/90">guessr</span>
      <svg
        aria-hidden
        viewBox="0 0 120 40"
        className="pointer-events-none absolute top-[0.12em] left-[0.55em] h-[0.9em] w-[1.3em]"
        preserveAspectRatio="none"
      >
        <path
          d="M8 30 C 30 8, 55 34, 80 12 S 108 18, 114 8"
          fill="none"
          stroke="var(--color-night-950)"
          strokeWidth="11"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
