import { useEffect, useRef, useState } from 'react';
import type { DilemmaGameState, GameActionPayload } from '@shared/types';
import { playDing, playPop } from '@/lib/sound';
import { PlayerCountdownBar } from './PlayerCountdownBar';
import { triggerHaptic } from './session';

interface PlayerDilemmaProps {
  state: DilemmaGameState;
  playerId: string;
  onSubmit: (action: GameActionPayload) => void;
}

export function PlayerDilemma({
  state,
  playerId,
  onSubmit,
}: PlayerDilemmaProps) {
  const [picked, setPicked] = useState<'A' | 'B' | null>(null);
  const soundPlayedRoundRef = useRef<number | null>(null);

  useEffect(() => {
    setPicked(null);
  }, [state.round]);

  const serverChoice =
    state.phase === 'reveal' ? state.playerChoices[playerId] ?? null : null;
  const effectiveChoice = picked ?? serverChoice;
  const hasChosen =
    effectiveChoice !== null || state.answeredPlayerIds.includes(playerId);

  const totalVotes = state.countsA + state.countsB;
  const pctA =
    totalVotes > 0 ? Math.round((state.countsA / totalVotes) * 100) : 0;
  const pctB = totalVotes > 0 ? 100 - pctA : 0;

  const isTie = state.phase === 'reveal' && state.majorityChoice === 'tie';
  const matchedMajority =
    state.phase === 'reveal' &&
    effectiveChoice !== null &&
    (state.majorityChoice === effectiveChoice || isTie);
  const delta = state.roundDeltas[playerId] ?? 0;

  useEffect(() => {
    if (state.phase === 'reveal' && soundPlayedRoundRef.current !== state.round) {
      soundPlayedRoundRef.current = state.round;
      if (matchedMajority) {
        playDing();
        triggerHaptic([20, 35, 20]);
      } else {
        playPop();
      }
    }
  }, [state.phase, state.round, matchedMajority]);

  const handleChoose = (choice: 'A' | 'B') => {
    if (state.phase !== 'playing' || hasChosen) return;
    setPicked(choice);
    playPop();
    triggerHaptic(20);
    onSubmit({ gameId: 'dilemma', choice });
  };

  if (state.phase === 'intro') {
    return (
      <div className="bg-paper-card text-on-paper-card sketch-card p-6 text-center space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-pine-badge text-on-pine-badge border border-success px-3 py-1 font-label text-xs font-bold uppercase">
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            balance
          </span>
          İki Seçenek (Çoğunluğa Uyum)
        </span>
        <div className="w-16 h-16 mx-auto rounded-lg bg-crimson-soft text-crimson border-2 border-on-paper-card flex items-center justify-center">
          <span className="material-symbols-outlined text-[36px]" aria-hidden="true">
            balance
          </span>
        </div>
        <h2 className="font-headline text-3xl font-bold text-on-paper-card">
          Tur {state.round} / {state.totalRounds}
        </h2>
        <p className="text-on-paper-card-muted text-sm">
          Doğru cevap yok — odadaki çoğunluğun seçeceği şıkkı tahmin et!
        </p>
      </div>
    );
  }

  const renderCard = (
    choice: 'A' | 'B',
    label: string,
    count: number,
    pct: number
  ) => {
    const isA = choice === 'A';
    const isPicked = effectiveChoice === choice;
    const isWinner =
      state.phase === 'reveal' &&
      (state.majorityChoice === choice || state.majorityChoice === 'tie');

    let classes = isA
      ? 'bg-paper-card text-on-paper-card hover:bg-pine-badge'
      : 'bg-paper-card text-on-paper-card hover:bg-crimson-soft';

    if (state.phase === 'playing' && hasChosen) {
      classes = isPicked
        ? isA
          ? 'bg-pine-stage text-on-pine-stage'
          : 'bg-crimson-deep text-on-crimson-deep'
        : 'bg-paper-card-muted text-outline opacity-55';
    } else if (state.phase === 'reveal') {
      classes = isWinner
        ? isA
          ? 'bg-pine-badge text-on-pine-badge border-success'
          : 'bg-crimson-soft text-on-crimson-soft border-crimson'
        : 'bg-paper-card-muted text-outline opacity-75';
    }

    return (
      <button
        type="button"
        disabled={state.phase !== 'playing' || hasChosen}
        onClick={() => handleChoose(choice)}
        className={[
          'relative w-full min-h-[112px] p-4 sm:p-5 text-left flex flex-col justify-between gap-2 overflow-hidden touch-manipulation select-none sketch-option',
          state.phase === 'playing' && !hasChosen
            ? 'active:translate-x-[2px] active:translate-y-[2px] cursor-pointer'
            : 'cursor-default',
          classes,
        ].join(' ')}
      >
        {state.phase === 'reveal' && totalVotes > 0 && (
          <div
            className={[
              'absolute inset-y-0 left-0 pointer-events-none transition-all duration-700',
              isA ? 'bg-pine-stage/18' : 'bg-crimson/18',
            ].join(' ')}
            style={{ width: `${pct}%` }}
          />
        )}

        <div className="relative z-10 flex items-center justify-between gap-2">
          <span
            className={[
              'px-2.5 py-0.5 rounded-sm border border-on-paper-card text-[11px] font-label font-bold uppercase',
              isA
                ? 'bg-pine-stage text-on-pine-stage'
                : 'bg-crimson text-on-crimson',
            ].join(' ')}
          >
            SEÇENEK {choice}
          </span>

          {state.phase === 'reveal' && (
            <span className="font-mono tabular-nums text-lg font-bold">
              %{pct}
            </span>
          )}

          {state.phase === 'playing' && isPicked && (
            <span
              className="material-symbols-outlined text-[24px]"
              aria-hidden="true"
            >
              check_circle
            </span>
          )}
        </div>

        <div className="relative z-10 font-headline text-lg sm:text-xl font-bold leading-snug break-words">
          {label}
        </div>

        {state.phase === 'reveal' && (
          <div className="relative z-10 flex items-center justify-between text-xs font-bold">
            <span className="font-mono tabular-nums">{count} oy</span>
            <span className="flex items-center gap-1.5">
              {isPicked && (
                <span className="px-2 py-0.5 rounded-sm bg-paper-card border border-on-paper-card text-on-paper-card text-[10px]">
                  Senin seçimin
                </span>
              )}
              {isWinner && !isTie && (
                <span className="px-2 py-0.5 rounded-sm bg-pine-stage text-on-pine-stage text-[10px]">
                  Çoğunluk
                </span>
              )}
            </span>
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 bg-paper-card text-on-paper-card sketch-pill px-3 py-1 font-label text-xs font-bold">
          <span className="material-symbols-outlined text-[15px] text-pine-stage" aria-hidden="true">
            balance
          </span>
          İki Seçenek
        </span>
        <span className="font-mono tabular-nums text-xs font-bold bg-pine-deep text-on-pine-deep border-2 border-on-paper-card rounded-lg px-2.5 py-1">
          {state.round} / {state.totalRounds}
        </span>
      </div>

      {state.phase === 'playing' && (
        <PlayerCountdownBar
          phaseEndsAt={state.phaseEndsAt}
          roundKey={`dilemma-${state.round}`}
        />
      )}

      {/* Question */}
      <div className="bg-paper-card text-on-paper-card sketch-card-alt sketch-tilt-left p-4 text-center">
        <h2 className="font-headline text-lg sm:text-xl font-bold text-on-paper-card leading-snug">
          {state.question}
        </h2>
      </div>

      {/* Reveal banner */}
      {state.phase === 'reveal' && (
        <div
          className={[
            'sketch-card-alt p-3.5 text-center space-y-1',
            isTie
              ? 'bg-paper-card text-on-paper-card'
              : matchedMajority
                ? 'bg-pine-badge text-on-pine-badge border-success'
                : 'bg-crimson-soft text-on-crimson-soft border-crimson',
          ].join(' ')}
        >
          <div className="font-headline font-bold text-base">
            {isTie
              ? 'Berabere! Oda İkiye Bölündü'
              : matchedMajority
                ? 'Çoğunluğa Uydun!'
                : 'Azınlıkta Kaldın!'}
          </div>
          {delta > 0 && (
            <div className="font-mono tabular-nums text-sm font-bold text-pine-deep">
              +{delta} puan kazandın!
            </div>
          )}
        </div>
      )}

      {/* Locked in */}
      {state.phase === 'playing' && hasChosen && (
        <div className="bg-pine-stage text-on-pine-stage sketch-pill px-4 py-2.5 flex items-center gap-2">
          <span
            className="material-symbols-outlined text-[20px] animate-pulse"
            aria-hidden="true"
          >
            hourglass_top
          </span>
          <span className="text-xs sm:text-sm font-bold">
            Seçimin kilitlendi! Oda oyları bekleniyor...
          </span>
        </div>
      )}

      {/* Stacked A vs B Cards */}
      <div className="flex flex-col gap-2">
        {renderCard('A', state.optionA, state.countsA, pctA)}

        <div className="flex items-center justify-center -my-1 z-20 pointer-events-none">
          <span className="w-10 h-10 rounded-full bg-paper-card border-2 border-on-paper-card text-crimson font-mono font-bold text-xs flex items-center justify-center shadow-[2px_2px_0px_#161D19]">
            VS
          </span>
        </div>

        {renderCard('B', state.optionB, state.countsB, pctB)}
      </div>
    </div>
  );
}

export default PlayerDilemma;
