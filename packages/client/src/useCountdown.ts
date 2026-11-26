import type { PhaseTimer } from "@logo-guessr/shared";
import { useEffect, useState } from "react";

/**
 * Seconds left on a server phase timer, ticking locally. Returns progress in [0, 1] too.
 *
 * Re-renders once per displayed second (scheduled on the second boundary) rather than polling,
 * so a countdown on screen costs one small render a second.
 */
export function useCountdown(timer: PhaseTimer | null) {
  const [remainingMs, setRemainingMs] = useState(timer?.remainingMs ?? 0);

  useEffect(() => {
    if (!timer) return setRemainingMs(0);
    const endsAt = Date.now() + timer.remainingMs;
    let handle: ReturnType<typeof setTimeout>;
    const tick = () => {
      const left = Math.max(0, endsAt - Date.now());
      setRemainingMs(left);
      // Wake up just after the displayed second changes.
      if (left > 0) handle = setTimeout(tick, (left % 1000 || 1000) + 20);
    };
    tick();
    return () => clearTimeout(handle);
  }, [timer]);

  return {
    seconds: Math.ceil(remainingMs / 1000),
    progress: timer ? remainingMs / timer.totalMs : 0,
  };
}
