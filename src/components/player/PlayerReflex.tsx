import { useEffect, useRef, useState } from 'react';
import type { GameActionPayload, ReflexGameState } from '@shared/types';
import { playDing, playFanfare, playPop, playWrong } from '@/lib/sound';
import { triggerHaptic } from './session';

interface PlayerReflexProps {
  state: ReflexGameState;
  playerId: string;
  onSubmit: (action: GameActionPayload) => void;
}

function getMedal(rank: number): string {
  if (rank === 1) return '1.';
  if (rank === 2) return '2.';
  if (rank === 3) return '3.';
  return `#${rank}`;
}

export function PlayerReflex({ state, playerId, onSubmit }: PlayerReflexProps) {
  // Green-light state
  const [signal, setSignal] = useState<'waiting' | 'go'>('waiting');
  const goRenderedAtRef = useRef<number | null>(null);
  const greenTimerRef = useRef<number | null>(null);

  // Blind stopwatch state
  const startPerfRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const [stopwatchElapsedMs, setStopwatchElapsedMs] = useState<number>(0);

  // Shared submission state per round
  const submittedRef = useRef(false);
  const [submittedResult, setSubmittedResult] = useState<{
    valueMs: number;
    falseStart: boolean;
  } | null>(null);
  const soundPlayedRoundRef = useRef<number | null>(null);

  const hideAfterMs = state.hideAfterMs ?? 1500;
  const targetMs = state.targetMs ?? 5000;
  const targetSecLabel = (targetMs / 1000).toFixed(2);

  const clearTimers = () => {
    if (greenTimerRef.current !== null) {
      window.clearTimeout(greenTimerRef.current);
      greenTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => {
    clearTimers();
    submittedRef.current = false;
    setSubmittedResult(null);
    setSignal('waiting');
    goRenderedAtRef.current = null;
    startPerfRef.current = null;
    setStopwatchElapsedMs(0);

    return () => clearTimers();
  }, [state.round, state.mode]);

  // Manage playing timers without relying on phone-to-server clock sync
  useEffect(() => {
    if (state.phase !== 'playing') {
      clearTimers();
      return;
    }

    if (state.mode === 'green-light') {
      if (submittedRef.current) return;

      const rawDiff = state.goAt !== null ? state.goAt - Date.now() : 2800;

      if (rawDiff <= 0) {
        goRenderedAtRef.current = performance.now();
        setSignal('go');
        triggerHaptic(20);
        return;
      }

      const waitMs = Math.min(5000, Math.max(1500, rawDiff));
      setSignal('waiting');
      goRenderedAtRef.current = null;

      greenTimerRef.current = window.setTimeout(() => {
        if (!submittedRef.current) {
          goRenderedAtRef.current = performance.now();
          setSignal('go');
          playPop();
          triggerHaptic(25);
        }
      }, waitMs);

      return () => {
        if (greenTimerRef.current !== null) {
          window.clearTimeout(greenTimerRef.current);
          greenTimerRef.current = null;
        }
      };
    }

    if (state.mode === 'blind-stopwatch') {
      if (submittedRef.current) return;
      startPerfRef.current = performance.now();
      setStopwatchElapsedMs(0);

      const tick = () => {
        if (startPerfRef.current === null || submittedRef.current) return;
        const elapsed = performance.now() - startPerfRef.current;
        setStopwatchElapsedMs(elapsed);
        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);

      return () => {
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      };
    }
  }, [state.phase, state.mode, state.round, state.goAt]);

  const myReveal =
    state.phase === 'reveal'
      ? state.results.find((r) => r.playerId === playerId) ?? null
      : null;

  useEffect(() => {
    if (state.phase === 'reveal' && soundPlayedRoundRef.current !== state.round) {
      soundPlayedRoundRef.current = state.round;
      if (myReveal && !myReveal.falseStart && myReveal.rank === 1) {
        playFanfare();
        triggerHaptic([35, 50, 35]);
      } else if (myReveal && !myReveal.falseStart) {
        playDing();
      } else {
        playWrong();
      }
    }
  }, [state.phase, state.round, myReveal]);

  const handleGreenLightPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    if (state.phase !== 'playing' || submittedRef.current) return;
    if (state.answeredPlayerIds.includes(playerId)) return;

    submittedRef.current = true;
    clearTimers();

    if (signal === 'waiting' || goRenderedAtRef.current === null) {
      setSubmittedResult({ valueMs: 0, falseStart: true });
      playWrong();
      triggerHaptic([80, 40, 80]);
      onSubmit({ gameId: 'reflex', valueMs: 0, falseStart: true });
      return;
    }

    const elapsed = Math.max(
      1,
      Math.round(performance.now() - goRenderedAtRef.current)
    );
    setSubmittedResult({ valueMs: elapsed, falseStart: false });
    playDing();
    triggerHaptic(30);
    onSubmit({ gameId: 'reflex', valueMs: elapsed, falseStart: false });
  };

  const handleStopwatchStop = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (state.phase !== 'playing' || submittedRef.current) return;
    if (state.answeredPlayerIds.includes(playerId)) return;

    const elapsed =
      startPerfRef.current !== null
        ? Math.max(1, Math.round(performance.now() - startPerfRef.current))
        : Math.round(stopwatchElapsedMs);

    submittedRef.current = true;
    clearTimers();
    setStopwatchElapsedMs(elapsed);
    setSubmittedResult({ valueMs: elapsed, falseStart: false });
    playDing();
    triggerHaptic(30);
    onSubmit({ gameId: 'reflex', valueMs: elapsed, falseStart: false });
  };

  const hasSubmitted =
    submittedResult !== null || state.answeredPlayerIds.includes(playerId);

  // INTRO
  if (state.phase === 'intro') {
    return (
      <div className="bg-paper-card text-on-paper-card sketch-card p-6 text-center space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-pine-badge text-on-pine-badge border border-success px-3 py-1 font-label text-xs font-bold uppercase">
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            bolt
          </span>
          Hızlı Refleks &amp; Geri Sayım
        </span>
        <div className="w-16 h-16 mx-auto rounded-lg bg-pine-stage text-on-pine-stage border-2 border-on-paper-card flex items-center justify-center">
          <span className="material-symbols-outlined text-[36px]" aria-hidden="true">
            {state.mode === 'green-light' ? 'bolt' : 'timer'}
          </span>
        </div>
        <h2 className="font-headline text-3xl font-bold text-on-paper-card">
          {state.mode === 'green-light'
            ? 'Yeşil Işık!'
            : `Kör ${targetSecLabel} sn`}
        </h2>
        <p className="text-on-paper-card-muted text-sm leading-relaxed">
          {state.instruction}
        </p>
        <div className="text-xs font-bold bg-crimson-soft text-on-crimson-soft border-2 border-crimson rounded-lg py-2 px-3">
          Tur {state.round} / {state.totalRounds} — Parmağını hazır tut!
        </div>
      </div>
    );
  }

  // REVEAL
  if (state.phase === 'reveal') {
    const delta = myReveal?.points ?? state.roundDeltas[playerId] ?? 0;
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 bg-paper-card text-on-paper-card sketch-pill px-3 py-1 font-label text-xs font-bold">
            <span className="material-symbols-outlined text-[15px] text-pine-stage" aria-hidden="true">
              {state.mode === 'green-light' ? 'bolt' : 'timer'}
            </span>
            {state.mode === 'green-light' ? 'Yeşil Işık' : 'Kör Kronometre'}
          </span>
          <span className="font-mono tabular-nums text-xs font-bold bg-pine-deep text-on-pine-deep border-2 border-on-paper-card rounded-lg px-2.5 py-1">
            {state.round} / {state.totalRounds}
          </span>
        </div>

        <div
          className={[
            'sketch-card p-5 text-center space-y-2',
            myReveal?.falseStart
              ? 'bg-crimson-soft text-on-crimson-soft border-crimson'
              : myReveal && myReveal.rank === 1
                ? 'bg-pine-stage text-on-pine-stage'
                : 'bg-paper-card text-on-paper-card',
          ].join(' ')}
        >
          {myReveal ? (
            myReveal.falseStart ? (
              <>
                <span className="material-symbols-outlined text-[42px] text-crimson" aria-hidden="true">
                  warning
                </span>
                <div className="font-headline text-2xl font-bold">
                  Erken Bastın!
                </div>
                <p className="text-xs sm:text-sm">
                  Yeşil ışık yanmadan bastığın için bu tur 0 puan.
                </p>
              </>
            ) : (
              <>
                <div className="font-mono text-2xl font-bold">
                  {getMedal(myReveal.rank)} Sıra
                </div>
                <div className="font-mono tabular-nums text-4xl font-bold">
                  {state.mode === 'green-light'
                    ? `${myReveal.valueMs} ms`
                    : `${(myReveal.valueMs / 1000).toFixed(2)} sn`}
                </div>
                {state.mode === 'blind-stopwatch' && (
                  <div className="text-xs font-mono tabular-nums">
                    Hedefe fark:{' '}
                    <strong>{(myReveal.deltaMs / 1000).toFixed(2)} sn</strong>
                  </div>
                )}
                <div
                  className={[
                    'inline-flex items-center sketch-pill font-mono tabular-nums font-bold text-sm px-4 py-1 mt-1',
                    myReveal.rank === 1
                      ? 'bg-paper-card text-pine-deep'
                      : 'bg-pine-stage text-on-pine-stage',
                  ].join(' ')}
                >
                  +{delta} puan
                </div>
              </>
            )
          ) : (
            <>
              <span className="material-symbols-outlined text-[42px] text-outline" aria-hidden="true">
                schedule
              </span>
              <div className="font-headline font-bold text-lg">
                Bu turda süre kaydedilemedi
              </div>
              <p className="text-xs text-outline">Bir sonraki turda hazır ol!</p>
            </>
          )}
        </div>

        {state.results.length > 0 && (
          <div className="bg-paper-card text-on-paper-card sketch-card-alt p-3.5 space-y-2">
            <div className="text-[11px] font-label font-bold uppercase text-outline px-1">
              Tur Sıralaması
            </div>
            <div className="space-y-1.5">
              {state.results.slice(0, 5).map((r) => {
                const isMe = r.playerId === playerId;
                return (
                  <div
                    key={r.playerId}
                    className={[
                      'flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm border-2',
                      isMe
                        ? 'bg-pine-badge text-on-pine-badge border-success'
                        : 'bg-paper-card-muted text-on-paper-card border-paper-border',
                    ].join(' ')}
                  >
                    <span className="w-7 text-center font-mono font-bold text-xs shrink-0">
                      {r.falseStart ? '✕' : getMedal(r.rank)}
                    </span>
                    <span className="text-lg shrink-0">{r.avatar}</span>
                    <span className="font-title font-bold truncate flex-1">
                      {r.playerName}
                    </span>
                    <span className="font-mono tabular-nums text-xs font-bold shrink-0">
                      {r.falseStart
                        ? 'Erken'
                        : state.mode === 'green-light'
                          ? `${r.valueMs} ms`
                          : `${(r.valueMs / 1000).toFixed(2)} sn`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // PLAYING — GREEN LIGHT MODE
  if (state.mode === 'green-light') {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 bg-paper-card text-on-paper-card sketch-pill px-3 py-1 font-label text-xs font-bold">
            <span className="material-symbols-outlined text-[15px] text-pine-stage" aria-hidden="true">
              bolt
            </span>
            Yeşil Işık
          </span>
          <span className="font-mono tabular-nums text-xs font-bold bg-pine-deep text-on-pine-deep border-2 border-on-paper-card rounded-lg px-2.5 py-1">
            {state.round} / {state.totalRounds}
          </span>
        </div>

        {hasSubmitted ? (
          <div
            className={[
              'min-h-[300px] p-6 flex flex-col items-center justify-center text-center gap-3 select-none sketch-card',
              submittedResult?.falseStart
                ? 'bg-crimson-soft text-on-crimson-soft border-crimson'
                : 'bg-paper-card text-on-paper-card',
            ].join(' ')}
          >
            {submittedResult?.falseStart ? (
              <>
                <span className="material-symbols-outlined text-[56px] text-crimson" aria-hidden="true">
                  warning
                </span>
                <div className="font-headline text-3xl font-bold">
                  Erken Bastın!
                </div>
                <p className="text-sm max-w-xs">
                  Işık yeşile dönmeden bastın. Diğer oyuncuların bitirmesi bekleniyor...
                </p>
              </>
            ) : submittedResult ? (
              <>
                <span className="material-symbols-outlined text-[52px] text-pine-stage" aria-hidden="true">
                  bolt
                </span>
                <div className="font-mono tabular-nums text-5xl font-bold text-pine-deep">
                  {submittedResult.valueMs} ms
                </div>
                <div className="text-sm font-bold flex items-center gap-2 text-on-paper-card-muted">
                  <span className="material-symbols-outlined text-[18px] animate-pulse" aria-hidden="true">
                    hourglass_top
                  </span>
                  Süren kaydedildi!
                </div>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[48px] text-pine-stage animate-pulse" aria-hidden="true">
                  hourglass_top
                </span>
                <div className="font-headline text-xl font-bold">
                  Cevabın kaydedildi!
                </div>
                <p className="text-sm text-outline">
                  Sonuçlar açıklanmak üzere...
                </p>
              </>
            )}
          </div>
        ) : (
          <button
            type="button"
            onPointerDown={handleGreenLightPointerDown}
            className={[
              'w-full min-h-[320px] p-6 flex flex-col items-center justify-center text-center gap-3 select-none touch-none transition-colors duration-75 cursor-pointer sketch-card',
              signal === 'go'
                ? 'bg-pine-stage text-on-pine-stage'
                : 'bg-crimson-deep text-on-crimson-deep',
            ].join(' ')}
          >
            <span
              className="material-symbols-outlined text-[64px]"
              aria-hidden="true"
            >
              {signal === 'go' ? 'bolt' : 'pan_tool'}
            </span>
            <div className="font-headline text-4xl sm:text-5xl font-bold tracking-tight">
              {signal === 'go' ? 'BAS!' : 'BEKLE...'}
            </div>
            <p className="text-sm font-bold max-w-[240px] opacity-95">
              {signal === 'go'
                ? 'Hemen şimdi dokun!'
                : 'Ekran YEŞİL olana kadar dokunma!'}
            </p>
          </button>
        )}
      </div>
    );
  }

  // PLAYING — BLIND STOPWATCH MODE
  const isHidden = stopwatchElapsedMs >= hideAfterMs;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 bg-paper-card text-on-paper-card sketch-pill px-3 py-1 font-label text-xs font-bold">
          <span className="material-symbols-outlined text-[15px] text-crimson" aria-hidden="true">
            timer
          </span>
          Kör Kronometre
        </span>
        <span className="font-mono tabular-nums text-xs font-bold bg-pine-deep text-on-pine-deep border-2 border-on-paper-card rounded-lg px-2.5 py-1">
          {state.round} / {state.totalRounds}
        </span>
      </div>

      {/* Timer Display Card */}
      <div className="bg-paper-card text-on-paper-card sketch-card p-6 text-center space-y-2.5">
        <p className="text-xs font-label font-bold uppercase text-outline">
          Hedef: Tam{' '}
          <span className="text-pine-deep font-mono tabular-nums">
            {targetSecLabel} sn
          </span>
        </p>

        <div className="py-4 flex items-center justify-center">
          {hasSubmitted ? (
            <div className="space-y-2">
              <div className="font-mono tabular-nums text-5xl font-bold text-pine-deep">
                {submittedResult ? '??.?? sn' : 'Durduruldu!'}
              </div>
              <div className="text-sm font-bold text-success flex items-center justify-center gap-2">
                <span className="material-symbols-outlined text-[18px] animate-pulse" aria-hidden="true">
                  hourglass_top
                </span>
                Süren kilitlendi! Sonuç açıklanıyor...
              </div>
            </div>
          ) : isHidden ? (
            <div className="space-y-2">
              <div className="font-mono tabular-nums text-5xl font-bold text-on-paper-card select-none">
                ??.?? sn
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-sm bg-crimson-soft text-on-crimson-soft border-2 border-crimson px-3 py-1 font-label text-xs font-bold animate-pulse">
                İçinden Say!
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="font-mono tabular-nums text-5xl font-bold text-crimson-deep select-none">
                {(stopwatchElapsedMs / 1000).toFixed(2)} sn
              </div>
              <div className="text-xs text-outline">
                Birazdan gizlenecek, ritmi yakala!
              </div>
            </div>
          )}
        </div>
      </div>

      {!hasSubmitted && (
        <button
          type="button"
          onPointerDown={handleStopwatchStop}
          className="w-full min-h-[140px] bg-pine-stage text-on-pine-stage hover:bg-pine-deep sketch-btn flex flex-col items-center justify-center gap-1.5 px-4 select-none touch-none cursor-pointer"
        >
          <span className="font-headline text-2xl sm:text-3xl font-bold tracking-tight">
            TAM {targetSecLabel}&apos;DA DURDUR!
          </span>
          <span className="text-xs font-label uppercase opacity-90">
            Dokunduğun anda kilitlenir
          </span>
        </button>
      )}
    </div>
  );
}

export default PlayerReflex;
