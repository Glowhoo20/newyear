import { useEffect, useRef, useState } from 'react';
import type { EmojiGuessGameState, GameActionPayload } from '@shared/types';
import { playDing, playPop, playWrong } from '@/lib/sound';
import { PlayerCountdownBar } from './PlayerCountdownBar';
import { triggerHaptic } from './session';

interface PlayerEmojiProps {
  state: EmojiGuessGameState;
  playerId: string;
  onSubmit: (action: GameActionPayload) => void;
}

export function PlayerEmoji({ state, playerId, onSubmit }: PlayerEmojiProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const soundPlayedRoundRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedIndex(null);
  }, [state.round]);

  const hasAnswered =
    selectedIndex !== null || state.answeredPlayerIds.includes(playerId);
  const delta = state.roundDeltas[playerId] ?? 0;

  const isCorrect =
    state.phase === 'reveal' &&
    (selectedIndex !== null && state.correctIndex !== null
      ? selectedIndex === state.correctIndex
      : delta > 0);

  useEffect(() => {
    if (state.phase === 'reveal' && soundPlayedRoundRef.current !== state.round) {
      soundPlayedRoundRef.current = state.round;
      if (isCorrect) {
        playDing();
        triggerHaptic([25, 40, 25]);
      } else {
        playWrong();
        triggerHaptic(60);
      }
    }
  }, [state.phase, state.round, isCorrect]);

  const handleSelect = (idx: number) => {
    if (state.phase !== 'playing' || hasAnswered) return;
    setSelectedIndex(idx);
    playPop();
    triggerHaptic(18);
    onSubmit({ gameId: 'emoji-guess', optionIndex: idx });
  };

  if (state.phase === 'intro') {
    return (
      <div className="bg-paper-card text-on-paper-card sketch-card p-6 text-center space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-pine-badge text-on-pine-badge border border-success px-3 py-1 font-label text-xs font-bold uppercase">
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            mood
          </span>
          Emoji Bilmece
        </span>
        <div className="text-5xl py-1">🎬🧩</div>
        <h2 className="font-headline text-3xl font-bold text-on-paper-card">
          Bilmece {state.round} / {state.totalRounds}
        </h2>
        <p className="text-on-paper-card-muted text-sm">
          Kategori:{' '}
          <span className="font-bold text-pine-deep">{state.category}</span>
        </p>
        <p className="text-xs text-outline">
          Tur ortasında ipucu açılacak — ama hızlı bilen daha çok puan alır!
        </p>
      </div>
    );
  }

  const totalVotes = Object.values(state.counts).reduce((a, b) => a + b, 0);

  return (
    <div className="flex flex-col gap-3">
      {/* Meta */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 bg-paper-card text-on-paper-card sketch-pill px-3 py-1 font-label text-xs font-bold truncate">
          {state.category}
        </span>
        <span className="font-mono tabular-nums text-xs font-bold bg-pine-deep text-on-pine-deep border-2 border-on-paper-card rounded-lg px-2.5 py-1 shrink-0">
          {state.round} / {state.totalRounds}
        </span>
      </div>

      {state.phase === 'playing' && (
        <PlayerCountdownBar
          phaseEndsAt={state.phaseEndsAt}
          roundKey={`emoji-${state.round}`}
        />
      )}

      {/* Giant Emoji Puzzle Card */}
      <div className="bg-paper-card text-on-paper-card sketch-card px-4 py-6 text-center space-y-3">
        <div
          className="text-5xl sm:text-6xl leading-relaxed tracking-wider select-none break-words"
          aria-label="Emoji bilmece"
        >
          {state.emojis}
        </div>

        {/* Mid-round Hint Banner */}
        {state.hint && (
          <div className="inline-flex items-center gap-2 rounded-lg bg-crimson-soft text-on-crimson-soft border-2 border-crimson px-3.5 py-2 text-xs sm:text-sm font-bold text-left">
            <span
              className="material-symbols-outlined text-[18px] shrink-0 text-crimson"
              aria-hidden="true"
            >
              lightbulb
            </span>
            <span>İpucu: {state.hint}</span>
          </div>
        )}
      </div>

      {/* Reveal Banner */}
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
                  Bildin! Harika Tahmin
                </div>
                <div className="text-sm font-mono tabular-nums font-bold text-pine-deep">
                  +{delta} puan kazandın!
                </div>
              </>
            ) : (
              <>
                <div className="font-headline font-bold text-base">
                  Bu sefer olmadı!
                </div>
                {state.correctIndex !== null && (
                  <div className="text-xs mt-0.5">
                    Doğru cevap:{' '}
                    <strong className="text-on-paper-card">
                      {state.options[state.correctIndex]}
                    </strong>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Locked in */}
      {state.phase === 'playing' && hasAnswered && (
        <div className="bg-pine-stage text-on-pine-stage sketch-pill px-4 py-2.5 flex items-center gap-2">
          <span
            className="material-symbols-outlined text-[20px] animate-pulse"
            aria-hidden="true"
          >
            hourglass_top
          </span>
          <span className="text-xs sm:text-sm font-bold">
            Tahminin kilitlendi! Sonuç bekleniyor...
          </span>
        </div>
      )}

      {/* Option Buttons */}
      <div className="grid grid-cols-1 gap-2.5">
        {state.options.map((opt, idx) => {
          const isPicked = selectedIndex === idx;
          const isCorrectOption =
            state.phase === 'reveal' && state.correctIndex === idx;
          const isWrongPick =
            state.phase === 'reveal' && isPicked && !isCorrectOption;
          const count = state.counts[idx] ?? 0;
          const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;

          let classes =
            'bg-paper-card text-on-paper-card hover:bg-paper-card-muted';
          if (state.phase === 'playing' && hasAnswered) {
            classes = isPicked
              ? 'bg-pine-stage text-on-pine-stage'
              : 'bg-paper-card-muted text-outline opacity-60';
          } else if (state.phase === 'reveal') {
            if (isCorrectOption) {
              classes = 'bg-pine-badge text-on-pine-badge border-success';
            } else if (isWrongPick) {
              classes = 'bg-crimson-soft text-on-crimson-soft border-crimson';
            } else {
              classes = 'bg-paper-card-muted text-outline opacity-70';
            }
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={state.phase !== 'playing' || hasAnswered}
              onClick={() => handleSelect(idx)}
              className={[
                'relative w-full min-h-[60px] px-4 py-3 text-left flex items-center justify-between gap-3 overflow-hidden touch-manipulation select-none sketch-option',
                state.phase === 'playing' && !hasAnswered
                  ? 'active:translate-x-[2px] active:translate-y-[2px] cursor-pointer'
                  : 'cursor-default',
                classes,
              ].join(' ')}
            >
              {state.phase === 'reveal' && totalVotes > 0 && (
                <div
                  className={[
                    'absolute inset-y-0 left-0 pointer-events-none transition-all duration-500',
                    isCorrectOption ? 'bg-pine-stage/15' : 'bg-on-paper-card/8',
                  ].join(' ')}
                  style={{ width: `${pct}%` }}
                />
              )}

              <span className="relative z-10 font-title font-bold text-sm sm:text-base leading-snug break-words">
                {opt}
              </span>

              {state.phase === 'reveal' && (
                <span className="relative z-10 font-mono tabular-nums text-xs font-bold px-2 py-0.5 rounded-sm bg-paper-card border border-on-paper-card text-on-paper-card shrink-0">
                  {count}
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

export default PlayerEmoji;
