import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import type { CountdownOverride } from '@shared/types';
import { playFireworks, playTick } from '@/lib/sound';

interface NewYearCountdownProps {
  countdown: CountdownOverride;
  onResetCountdown?: () => void;
  compact?: boolean;
}

function getRealNewYearTargetMs(): number {
  const now = new Date();
  const target2027 = new Date(2027, 0, 1, 0, 0, 0, 0).getTime();
  if (now.getTime() < target2027) {
    return target2027;
  }
  return new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0, 0).getTime();
}

function splitRemaining(remainingMs: number) {
  const clamped = Math.max(0, remainingMs);
  const totalSeconds = Math.ceil(clamped / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { totalSeconds, days, hours, minutes, seconds };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function NewYearCountdown({
  countdown,
  onResetCountdown,
  compact = false,
}: NewYearCountdownProps) {
  const isDemo = countdown.mode === 'demo';
  const targetMs =
    countdown.mode === 'demo'
      ? countdown.targetEpochMs
      : getRealNewYearTargetMs();
  const targetYear =
    countdown.mode === 'demo' ? 2027 : new Date(targetMs).getFullYear();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [celebrating, setCelebrating] = useState(false);

  const triggeredKeyRef = useRef<string | null>(null);
  const lastTickSecondRef = useRef<number | null>(null);
  const fireworkTimersRef = useRef<number[]>([]);
  const demoDurationRef = useRef<{ key: string; ms: number }>({
    key: '',
    ms: 10000,
  });

  const countdownKey =
    countdown.mode === 'demo'
      ? `demo:${countdown.targetEpochMs}`
      : `new-year:${targetMs}`;

  if (isDemo && demoDurationRef.current.key !== countdownKey) {
    demoDurationRef.current = {
      key: countdownKey,
      ms: Math.max(1000, targetMs - Date.now()),
    };
  }

  const clearFireworkTimers = useCallback(() => {
    fireworkTimersRef.current.forEach((id) => window.clearTimeout(id));
    fireworkTimersRef.current = [];
  }, []);

  const launchFireworks = useCallback(() => {
    clearFireworkTimers();
    const colors = ['#D4423E', '#00873E', '#FAF7F2', '#A82E2A', '#005C2A'];

    const burst = (originX: number, originY: number, particleCount = 70) => {
      try {
        confetti({
          particleCount,
          spread: 85,
          startVelocity: 46,
          origin: { x: originX, y: originY },
          colors,
          ticks: 240,
          scalar: 1.15,
          zIndex: 120,
        });
      } catch {
        // Ignore if canvas unavailable
      }
    };

    burst(0.5, 0.42, 110);
    playFireworks();

    const schedule: Array<{
      delay: number;
      x: number;
      y: number;
      count: number;
      sound?: boolean;
    }> = [
      { delay: 320, x: 0.22, y: 0.48, count: 75 },
      { delay: 560, x: 0.78, y: 0.45, count: 75 },
      { delay: 950, x: 0.38, y: 0.32, count: 90, sound: true },
      { delay: 1350, x: 0.65, y: 0.35, count: 90 },
      { delay: 1850, x: 0.5, y: 0.3, count: 120, sound: true },
      { delay: 2500, x: 0.25, y: 0.4, count: 80 },
      { delay: 2900, x: 0.75, y: 0.4, count: 80 },
      { delay: 3500, x: 0.5, y: 0.38, count: 110, sound: true },
    ];

    schedule.forEach(({ delay, x, y, count, sound }) => {
      const id = window.setTimeout(() => {
        burst(x, y, count);
        if (sound) playFireworks();
      }, delay);
      fireworkTimersRef.current.push(id);
    });
  }, [clearFireworkTimers]);

  useEffect(() => {
    lastTickSecondRef.current = null;
    if (triggeredKeyRef.current !== countdownKey) {
      setCelebrating(false);
    }
    setNowMs(Date.now());
  }, [countdownKey]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => clearFireworkTimers, [clearFireworkTimers]);

  const remainingMs = targetMs - nowMs;
  const { totalSeconds, days, hours, minutes, seconds } =
    splitRemaining(remainingMs);

  const isFinalMinute = totalSeconds > 0 && totalSeconds <= 60;
  const isFinalTen = totalSeconds > 0 && totalSeconds <= 10;
  const isZero = remainingMs <= 0;

  useEffect(() => {
    if (remainingMs <= 0) {
      if (triggeredKeyRef.current !== countdownKey) {
        triggeredKeyRef.current = countdownKey;
        setCelebrating(true);
        launchFireworks();
      }
      return;
    }

    if (totalSeconds <= 60 && totalSeconds > 0) {
      if (lastTickSecondRef.current !== totalSeconds) {
        lastTickSecondRef.current = totalSeconds;
        playTick(totalSeconds <= 10);
      }
    }
  }, [remainingMs, totalSeconds, countdownKey, launchFireworks]);

  const handleDismiss = () => {
    setCelebrating(false);
    clearFireworkTimers();
  };

  const handleResetToReal = () => {
    setCelebrating(false);
    clearFireworkTimers();
    triggeredKeyRef.current = null;
    lastTickSecondRef.current = null;
    onResetCountdown?.();
  };

  const progressPct = isDemo
    ? Math.max(0, Math.min(100, (remainingMs / demoDurationRef.current.ms) * 100))
    : Math.max(0, Math.min(100, ((60 - seconds) / 60) * 100));

  const units = [
    { label: 'Gün', value: days >= 100 ? String(days) : pad2(days) },
    { label: 'Saat', value: pad2(hours) },
    { label: 'Dk', value: pad2(minutes) },
    { label: 'Sn', value: pad2(seconds) },
  ];

  return (
    <>
      <section
        aria-label="Yeni Yıla Kalan Süre"
        className={`rounded-md p-5 sm:p-6 flex flex-col gap-4 sketch-card-alt sketch-tilt-left transition-colors ${
          isFinalMinute
            ? 'bg-crimson-deep text-on-crimson-deep'
            : 'bg-pine-stage text-on-pine-stage'
        } ${compact ? 'p-4' : ''}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="material-symbols-outlined text-lg text-paper-card"
              aria-hidden="true"
            >
              {isFinalMinute ? 'alarm' : 'schedule'}
            </span>
            <span className="truncate font-label text-xs uppercase tracking-wider text-paper-card">
              YENİ YILA KALAN SÜRE
            </span>
          </div>
          {isDemo && (
            <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-sm bg-paper-card text-crimson-deep font-label text-[11px] uppercase border border-on-paper-card">
              Test
            </span>
          )}
        </div>

        {/* Countdown Display */}
        {isFinalTen ? (
          <div className="flex flex-col items-center justify-center py-1">
            <span
              key={totalSeconds}
              className="font-mono text-6xl font-bold leading-none text-paper-card tabular-nums"
            >
              {totalSeconds}
            </span>
            <span className="mt-1.5 font-label text-xs uppercase tracking-widest text-crimson-soft">
              SON SANİYELER!
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {units.map((unit) => (
              <div
                key={unit.label}
                className={`flex flex-col items-center justify-center rounded border px-1 py-2.5 ${
                  isFinalMinute
                    ? 'bg-crimson text-on-crimson border-paper-card/40'
                    : 'bg-pine-deep text-on-pine-deep border-pine-border'
                }`}
              >
                <span className="font-mono text-2xl xl:text-[26px] font-bold leading-none text-paper-card tabular-nums">
                  {unit.value}
                </span>
                <span className="mt-1 font-label text-[11px] uppercase text-paper-card/85">
                  {unit.label}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Progress Track (Stitch style) */}
        <div
          className={`w-full h-2.5 rounded-full overflow-hidden border border-on-paper-card/30 ${
            isFinalMinute ? 'bg-crimson' : 'bg-pine-deep'
          }`}
        >
          <div
            className="h-full bg-paper-card transition-[width] duration-150 ease-linear"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 text-xs text-paper-card/90">
          {isZero ? (
            <button
              type="button"
              onClick={() => {
                setCelebrating(true);
                launchFireworks();
              }}
              className="inline-flex items-center gap-1.5 font-label text-xs text-paper-card underline underline-offset-2 hover:opacity-85 cursor-pointer"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                celebration
              </span>
              Kutlamayı Tekrarla
            </button>
          ) : (
            <span className="font-body text-xs tabular-nums">
              {isDemo
                ? 'Gece yarısı testi aktif'
                : `1 Ocak ${targetYear} • 00:00:00`}
            </span>
          )}

          {isDemo && onResetCountdown && (
            <button
              type="button"
              onClick={handleResetToReal}
              className="inline-flex items-center gap-1 rounded-sm bg-paper-card text-on-paper-card px-2 py-0.5 font-label text-[11px] border border-on-paper-card hover:bg-paper-card-muted transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm" aria-hidden="true">
                restart_alt
              </span>
              Gerçek Saat
            </button>
          )}
        </div>
      </section>

      {/* Full-screen Midnight Celebration Overlay (Kış Gecesi ivory sketch card) */}
      {celebrating &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-crimson/92 p-6">
            <div className="relative max-w-2xl w-full bg-paper-card text-on-paper-card p-8 sm:p-12 text-center sketch-card">
              <button
                type="button"
                onClick={handleDismiss}
                className="sketch-btn absolute right-4 top-4 w-10 h-10 bg-paper-card-muted text-on-paper-card flex items-center justify-center hover:bg-crimson-soft cursor-pointer"
                aria-label="Kapat"
              >
                <span className="material-symbols-outlined text-xl" aria-hidden="true">
                  close
                </span>
              </button>

              <div className="inline-flex items-center justify-center w-20 h-20 rounded-md bg-pine-stage text-on-pine-stage border-2 border-on-paper-card mb-4 text-4xl">
                🎆
              </div>

              <div className="mb-3">
                <span className="inline-flex items-center px-3 py-1 rounded-sm bg-crimson-soft text-on-crimson-soft font-label text-xs uppercase tracking-widest border border-paper-border">
                  ŞEREFİNİZE!
                </span>
              </div>

              <h2 className="font-headline text-4xl sm:text-6xl font-bold text-crimson-deep leading-tight">
                MUTLU YILLAR {targetYear}!
              </h2>

              <p className="mt-4 font-body text-base sm:text-lg text-on-paper-card-muted max-w-lg mx-auto leading-relaxed">
                Sağlık, kahkaha, bol şans ve unutulmaz anılarla dolu sıcacık bir
                yeni yıl olsun! 🥂
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={launchFireworks}
                  className="sketch-btn inline-flex items-center gap-2 bg-pine-stage text-on-pine-stage px-6 py-3 font-label text-sm hover:bg-pine-deep cursor-pointer"
                >
                  <span className="material-symbols-outlined text-lg" aria-hidden="true">
                    celebration
                  </span>
                  Havai Fişek Patlat
                </button>
                {isDemo && onResetCountdown && (
                  <button
                    type="button"
                    onClick={handleResetToReal}
                    className="sketch-btn inline-flex items-center gap-2 bg-crimson text-on-crimson px-5 py-3 font-label text-sm hover:bg-crimson-deep cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-lg" aria-hidden="true">
                      restart_alt
                    </span>
                    Gerçek Gece Yarısına Dön
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="sketch-btn inline-flex items-center gap-2 bg-paper-card-muted text-on-paper-card px-6 py-3 font-label text-sm hover:bg-paper-border/50 cursor-pointer"
                >
                  Partiye Devam Et
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

export default NewYearCountdown;
