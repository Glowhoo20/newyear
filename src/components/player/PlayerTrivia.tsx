import { useEffect, useRef, useState } from 'react';
import type { GameActionPayload, TriviaGameState } from '@shared/types';
import { playDing, playPop, playWrong } from '@/lib/sound';
import { PlayerCountdownBar } from './PlayerCountdownBar';
import { triggerHaptic } from './session';

interface PlayerTriviaProps {
  state: TriviaGameState;
  playerId: string;
  onSubmit: (action: GameActionPayload) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function PlayerTrivia({ state, playerId, onSubmit }: PlayerTriviaProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const soundPlayedRoundRef = useRef<number | null>(null);

  const roundKey = `trivia-${state.round}`;

  useEffect(() => {
    setSelectedIndex(null);
  }, [state.round]);

  const serverPick =
    state.phase === 'reveal' ? state.playerAnswers[playerId] ?? null : null;
  const effectivePick = selectedIndex ?? serverPick;
  const hasLockedIn =
    effectivePick !== null || state.answeredPlayerIds.includes(playerId);

  const isCorrect =
    state.phase === 'reveal' &&
    state.correctIndex !== null &&
    effectivePick === state.correctIndex;
  const delta = state.roundDeltas[playerId] ?? 0;

  useEffect(() => {
    if (state.phase === 'reveal' && soundPlayedRoundRef.current !== state.round) {
      soundPlayedRoundRef.current = state.round;
      if (isCorrect) {
        playDing();
        triggerHaptic([25, 40, 25]);
      } else {
        playWrong();
        triggerHaptic(70);
      }
    }
  }, [state.phase, state.round, isCorrect]);

  const handleSelect = (idx: number) => {
    if (state.phase !== 'playing' || hasLockedIn) return;
    setSelectedIndex(idx);
    playPop();
    triggerHaptic(18);
    onSubmit({ gameId: 'trivia', optionIndex: idx });
  };

  if (state.phase === 'intro') {
    return (
      <div className="bg-paper-card text-on-paper-card sketch-card p-6 text-center space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-pine-badge text-on-pine-badge border border-success px-3 py-1 font-label text-xs font-bold uppercase">
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            quiz
          </span>
          Yılbaşı Bilgi Yarışması
        </span>
        <div className="w-16 h-16 mx-auto rounded-lg bg-crimson-soft text-crimson border-2 border-on-paper-card flex items-center justify-center">
          <span className="material-symbols-outlined text-[36px]" aria-hidden="true">
            psychology
          </span>
        </div>
        <h2 className="font-headline text-3xl font-bold text-on-paper-card">
          Soru {state.round} / {state.totalRounds}
        </h2>
        <p className="text-on-paper-card-muted text-sm">
          Kategori:{' '}
          <span className="font-bold text-pine-deep">{state.category}</span>
        </p>
        <p className="text-xs text-outline">
          Hızlı doğru cevap ekstra puan ve seri bonusu kazandırır!
        </p>
      </div>
    );
  }

  const totalVotes = Object.values(state.counts).reduce((a, b) => a + b, 0);

  return (
    <div className="flex flex-col gap-3">
      {/* Header meta */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 bg-paper-card text-on-paper-card sketch-pill px-3 py-1 font-label text-xs font-bold truncate">
          {state.category}
        </span>
        <span className="font-mono tabular-nums text-xs font-bold bg-pine-deep text-on-pine-deep border-2 border-on-paper-card rounded-lg px-2.5 py-1 shrink-0">
          {state.round} / {state.totalRounds}
        </span>
      </div>

      {state.phase === 'playing' && (
        <PlayerCountdownBar phaseEndsAt={state.phaseEndsAt} roundKey={roundKey} />
      )}

      {/* Question Card */}
      <div className="bg-paper-card text-on-paper-card sketch-card-alt sketch-tilt-left p-4 sm:p-5">
        <h2 className="font-headline text-lg sm:text-xl font-bold text-on-paper-card leading-snug">
          {state.question}
        </h2>
      </div>

      {/* Reveal Result Banner */}
      {state.phase === 'reveal' && (
        <div
          className={[
            'sketch-card-alt p-4 flex items-center gap-3',
            isCorrect
              ? 'bg-pine-badge text-on-pine-badge border-success'
              : 'bg-crimson-soft text-on-crimson-soft border-crimson',
          ].join(' ')}
        >
          <span
            className="material-symbols-outlined text-[32px] shrink-0"
            aria-hidden="true"
          >
            {isCorrect ? 'check_circle' : 'cancel'}
          </span>
          <div className="min-w-0 flex-1">
            {isCorrect ? (
              <>
                <div className="font-headline font-bold text-base">
                  Harika! Doğru Cevap
                </div>
                <div className="text-sm font-mono tabular-nums font-bold text-pine-deep">
                  +{delta} puan kazandın!
                </div>
              </>
            ) : effectivePick === null ? (
              <>
                <div className="font-headline font-bold text-base">
                  Süre Doldu!
                </div>
                <div className="text-xs mt-0.5">
                  Doğru şık:{' '}
                  <strong className="text-on-paper-card">
                    {state.correctIndex !== null
                      ? `${OPTION_LETTERS[state.correctIndex]} — ${state.options[state.correctIndex]}`
                      : ''}
                  </strong>
                </div>
              </>
            ) : (
              <>
                <div className="font-headline font-bold text-base">
                  Yanlış Şık
                </div>
                <div className="text-xs mt-0.5">
                  Doğru şık:{' '}
                  <strong className="text-on-paper-card">
                    {state.correctIndex !== null
                      ? `${OPTION_LETTERS[state.correctIndex]} — ${state.options[state.correctIndex]}`
                      : ''}
                  </strong>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Locked-in Banner */}
      {state.phase === 'playing' && hasLockedIn && (
        <div className="bg-pine-stage text-on-pine-stage sketch-pill px-4 py-2.5 flex items-center gap-2.5">
          <span
            className="material-symbols-outlined text-[20px] shrink-0 animate-pulse"
            aria-hidden="true"
          >
            hourglass_top
          </span>
          <div className="text-xs sm:text-sm font-bold">
            Cevabın kilitlendi!{' '}
            <span className="font-normal opacity-90">
              Diğer oyuncular bekleniyor...
            </span>
          </div>
        </div>
      )}

      {/* Options */}
      <div className="grid grid-cols-1 gap-2.5">
        {state.options.map((option, idx) => {
          const letter = OPTION_LETTERS[idx] ?? 'A';
          const isPicked = effectivePick === idx;
          const isCorrectOption =
            state.phase === 'reveal' && state.correctIndex === idx;
          const isWrongPick =
            state.phase === 'reveal' && isPicked && !isCorrectOption;
          const voteCount = state.counts[idx] ?? 0;
          const votePct =
            totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;

          let cardClasses =
            'bg-paper-card text-on-paper-card hover:bg-paper-card-muted';
          let badgeClasses =
            idx % 2 === 0
              ? 'bg-crimson text-on-crimson'
              : 'bg-pine-stage text-on-pine-stage';

          if (state.phase === 'playing' && hasLockedIn) {
            if (isPicked) {
              cardClasses = 'bg-pine-stage text-on-pine-stage';
              badgeClasses = 'bg-paper-card text-pine-deep';
            } else {
              cardClasses = 'bg-paper-card-muted text-outline opacity-65';
              badgeClasses = 'bg-paper-border text-on-paper-card-muted';
            }
          } else if (state.phase === 'reveal') {
            if (isCorrectOption) {
              cardClasses = 'bg-pine-badge text-on-pine-badge border-success';
              badgeClasses = 'bg-pine-stage text-on-pine-stage';
            } else if (isWrongPick) {
              cardClasses = 'bg-crimson-soft text-on-crimson-soft border-crimson';
              badgeClasses = 'bg-crimson text-on-crimson';
            } else {
              cardClasses = 'bg-paper-card-muted text-outline opacity-70';
              badgeClasses = 'bg-paper-border text-on-paper-card-muted';
            }
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={state.phase !== 'playing' || hasLockedIn}
              onClick={() => handleSelect(idx)}
              className={[
                'relative w-full min-h-[64px] px-3.5 py-3 text-left flex items-center gap-3 overflow-hidden touch-manipulation select-none sketch-option',
                state.phase === 'playing' && !hasLockedIn
                  ? 'active:translate-x-[2px] active:translate-y-[2px] cursor-pointer'
                  : 'cursor-default',
                cardClasses,
              ].join(' ')}
            >
              {state.phase === 'reveal' && totalVotes > 0 && (
                <div
                  className={[
                    'absolute inset-y-0 left-0 pointer-events-none transition-all duration-500',
                    isCorrectOption ? 'bg-pine-stage/15' : 'bg-on-paper-card/8',
                  ].join(' ')}
                  style={{ width: `${votePct}%` }}
                />
              )}

              <span
                className={[
                  'relative z-10 w-9 h-9 rounded-lg border-2 border-on-paper-card font-mono font-bold text-sm flex items-center justify-center shrink-0',
                  badgeClasses,
                ].join(' ')}
              >
                {letter}
              </span>

              <span className="relative z-10 flex-1 font-title font-bold text-sm sm:text-base leading-snug break-words">
                {option}
              </span>

              {state.phase === 'reveal' && (
                <span className="relative z-10 font-mono tabular-nums text-xs font-bold px-2 py-0.5 rounded-sm bg-paper-card border border-on-paper-card text-on-paper-card shrink-0">
                  {voteCount}
                </span>
              )}

              {state.phase === 'playing' && isPicked && (
                <span
                  className="relative z-10 material-symbols-outlined text-[22px] shrink-0"
                  aria-hidden="true"
                >
                  check_circle
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default PlayerTrivia;
