import { useEffect, useRef, useState } from 'react';
import type { CountdownOverride } from '@shared/types';

interface PlayerMiniCountdownProps {
  countdown: CountdownOverride;
  onZeroChange?: (isZero: boolean) => void;
}

const NEW_YEAR_2027_MS = new Date(2027, 0, 1, 0, 0, 0, 0).getTime();

function getTargetEpochMs(countdown: CountdownOverride): number {
  if (countdown.mode === 'demo') {
    return countdown.targetEpochMs;
  }
  return NEW_YEAR_2027_MS;
}

function pad2(n: number): string {
  return String(Math.max(0, n)).padStart(2, '0');
}

export function PlayerMiniCountdown({
  countdown,
  onZeroChange,
}: PlayerMiniCountdownProps) {
  const [remainingMs, setRemainingMs] = useState(() =>
    Math.max(0, getTargetEpochMs(countdown) - Date.now())
  );
  const prevZeroRef = useRef<boolean | null>(null);

  useEffect(() => {
    const update = () => {
      const target = getTargetEpochMs(countdown);
      const next = Math.max(0, target - Date.now());
      setRemainingMs(next);
      const isZero = next === 0;
      if (prevZeroRef.current !== isZero) {
        prevZeroRef.current = isZero;
        onZeroChange?.(isZero);
      }
    };

    update();
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [countdown, onZeroChange]);

  const totalSeconds = Math.ceil(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const isZero = remainingMs <= 0;
  const isUrgent = !isZero && totalSeconds <= 10;

  const formatted =
    days > 0
      ? `${pad2(days)}:${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`
      : `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;

  return (
    <div
      className={[
        'inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold shrink-0 sketch-pill transition-colors',
        isZero
          ? 'bg-paper-card text-crimson-deep animate-pulse'
          : isUrgent
            ? 'bg-crimson-deep text-on-crimson-deep'
            : 'bg-pine-stage text-on-pine-stage',
      ].join(' ')}
      title={countdown.mode === 'demo' ? 'Demo Geri Sayım' : '2027 Geri Sayım'}
    >
      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
        {isZero ? 'celebration' : 'schedule'}
      </span>
      <span className="font-mono tabular-nums tracking-tight leading-none">
        {isZero ? '2027!' : formatted}
      </span>
    </div>
  );
}

export default PlayerMiniCountdown;
