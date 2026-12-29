import { useEffect, useRef, useState } from 'react';

interface PlayerCountdownBarProps {
  phaseEndsAt: number | null;
  roundKey: string;
}

export function PlayerCountdownBar({
  phaseEndsAt,
  roundKey,
}: PlayerCountdownBarProps) {
  const initialTotalRef = useRef<number>(1);
  const [remainingMs, setRemainingMs] = useState<number>(0);

  useEffect(() => {
    if (!phaseEndsAt) {
      setRemainingMs(0);
      return;
    }
    const diff = Math.max(0, phaseEndsAt - Date.now());
    initialTotalRef.current = Math.max(1000, diff);
    setRemainingMs(diff);

    const interval = window.setInterval(() => {
      setRemainingMs(Math.max(0, phaseEndsAt - Date.now()));
    }, 100);

    return () => window.clearInterval(interval);
  }, [phaseEndsAt, roundKey]);

  if (!phaseEndsAt) return null;

  const pct = Math.max(
    0,
    Math.min(100, (remainingMs / initialTotalRef.current) * 100)
  );
  const seconds = Math.ceil(remainingMs / 1000);
  const urgent = seconds <= 5 && seconds > 0;

  return (
    <div className="w-full bg-paper-card text-on-paper-card border-2 border-on-paper-card rounded-xl px-3 py-2 space-y-1.5">
      <div className="flex items-center justify-between text-xs font-label">
        <span className="text-on-paper-card-muted">Kalan Süre</span>
        <span
          className={[
            'inline-flex items-center gap-1 font-mono tabular-nums font-bold',
            urgent ? 'text-crimson animate-pulse' : 'text-pine-deep',
          ].join(' ')}
        >
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            timer
          </span>
          {seconds} sn
        </span>
      </div>
      <div className="h-2.5 w-full rounded-sm bg-paper-card-muted border border-paper-border overflow-hidden">
        <div
          className={[
            'h-full transition-[width] duration-100 ease-linear',
            urgent ? 'bg-crimson' : 'bg-pine-stage',
          ].join(' ')}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default PlayerCountdownBar;
