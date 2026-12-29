import { useEffect, useRef, useState } from 'react';
import type {
  GameActionPayload,
  MostLikelyGameState,
  Player,
} from '@shared/types';
import { playDing, playFanfare, playPop } from '@/lib/sound';
import { PlayerCountdownBar } from './PlayerCountdownBar';
import { triggerHaptic } from './session';

interface PlayerMostLikelyProps {
  state: MostLikelyGameState;
  players: Player[];
  playerId: string;
  onSubmit: (action: GameActionPayload) => void;
}

export function PlayerMostLikely({
  state,
  players,
  playerId,
  onSubmit,
}: PlayerMostLikelyProps) {
  const [pickedTargetId, setPickedTargetId] = useState<string | null>(null);
  const soundPlayedRoundRef = useRef<number | null>(null);

  useEffect(() => {
    setPickedTargetId(null);
  }, [state.round]);

  const serverVote =
    state.phase === 'reveal' ? state.votes[playerId] ?? null : null;
  const effectiveTargetId = pickedTargetId ?? serverVote;
  const hasVoted =
    effectiveTargetId !== null || state.answeredPlayerIds.includes(playerId);

  const isWinner =
    state.phase === 'reveal' && state.winners.includes(playerId);
  const matchedMajority =
    state.phase === 'reveal' &&
    effectiveTargetId !== null &&
    state.winners.includes(effectiveTargetId);
  const delta = state.roundDeltas[playerId] ?? 0;

  useEffect(() => {
    if (state.phase === 'reveal' && soundPlayedRoundRef.current !== state.round) {
      soundPlayedRoundRef.current = state.round;
      if (isWinner) {
        playFanfare();
        triggerHaptic([35, 50, 35, 50, 35]);
      } else if (matchedMajority) {
        playDing();
        triggerHaptic([20, 35, 20]);
      } else {
        playPop();
      }
    }
  }, [state.phase, state.round, isWinner, matchedMajority]);

  const handleVote = (targetId: string) => {
    if (state.phase !== 'playing' || hasVoted) return;
    setPickedTargetId(targetId);
    playPop();
    triggerHaptic(18);
    onSubmit({ gameId: 'most-likely', targetPlayerId: targetId });
  };

  if (state.phase === 'intro') {
    return (
      <div className="bg-paper-card text-on-paper-card sketch-card p-6 text-center space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-crimson-soft text-on-crimson-soft border border-crimson px-3 py-1 font-label text-xs font-bold uppercase">
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            groups
          </span>
          Kim Daha Çok...?
        </span>
        <div className="w-16 h-16 mx-auto rounded-lg bg-pine-badge text-pine-deep border-2 border-on-paper-card flex items-center justify-center">
          <span className="material-symbols-outlined text-[36px]" aria-hidden="true">
            how_to_vote
          </span>
        </div>
        <h2 className="font-headline text-3xl font-bold text-on-paper-card">
          Tur {state.round} / {state.totalRounds}
        </h2>
        <p className="text-on-paper-card-muted text-sm">
          Odadan en uygun arkadaşını seç! Çoğunluğa uyarsan büyük puan kaparsın.
        </p>
      </div>
    );
  }

  const orderedPlayers =
    state.phase === 'reveal'
      ? [...players].sort(
          (a, b) =>
            (state.voteCounts[b.id] ?? 0) - (state.voteCounts[a.id] ?? 0)
        )
      : players;

  const pickedPlayer = players.find((p) => p.id === effectiveTargetId);

  return (
    <div className="flex flex-col gap-3">
      {/* Meta */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 bg-paper-card text-on-paper-card sketch-pill px-3 py-1 font-label text-xs font-bold">
          <span className="material-symbols-outlined text-[15px] text-crimson" aria-hidden="true">
            groups
          </span>
          Kim Daha Çok...?
        </span>
        <span className="font-mono tabular-nums text-xs font-bold bg-pine-deep text-on-pine-deep border-2 border-on-paper-card rounded-lg px-2.5 py-1 shrink-0">
          {state.round} / {state.totalRounds}
        </span>
      </div>

      {state.phase === 'playing' && (
        <PlayerCountdownBar
          phaseEndsAt={state.phaseEndsAt}
          roundKey={`ml-${state.round}`}
        />
      )}

      {/* Prompt Card */}
      <div className="bg-paper-card text-on-paper-card sketch-card-alt sketch-tilt-right p-4 sm:p-5 text-center">
        <p className="font-headline text-lg sm:text-xl font-bold text-on-paper-card leading-snug">
          {state.prompt}
        </p>
      </div>

      {/* Reveal banners */}
      {state.phase === 'reveal' && (
        <div className="space-y-2">
          {isWinner ? (
            <div className="bg-pine-stage text-on-pine-stage sketch-card-alt p-4 flex items-center gap-3">
              <span
                className="material-symbols-outlined text-[34px] shrink-0"
                aria-hidden="true"
              >
                workspace_premium
              </span>
              <div className="min-w-0">
                <div className="font-headline font-bold text-base">
                  Oda Seni #1 Seçti!
                </div>
                <div className="text-xs mt-0.5">
                  Bu sorunun yıldızı sensin!{' '}
                  {delta > 0 && (
                    <span className="font-mono tabular-nums font-bold">
                      +{delta} puan
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div
              className={[
                'sketch-card-alt p-4 flex items-center gap-3',
                matchedMajority
                  ? 'bg-pine-badge text-on-pine-badge border-success'
                  : 'bg-paper-card text-on-paper-card',
              ].join(' ')}
            >
              <span
                className="material-symbols-outlined text-[28px] shrink-0"
                aria-hidden="true"
              >
                {matchedMajority ? 'task_alt' : 'how_to_vote'}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-headline font-bold text-sm sm:text-base">
                  {matchedMajority
                    ? 'Çoğunlukla Aynı Kişiyi Seçtin!'
                    : 'Oylama Sonuçlandı!'}
                </div>
                {delta > 0 && (
                  <div className="text-xs font-mono tabular-nums font-bold text-pine-deep mt-0.5">
                    +{delta} puan kazandın!
                  </div>
                )}
              </div>
            </div>
          )}

          {isWinner && matchedMajority && (
            <div className="text-center text-xs font-bold bg-paper-card text-pine-deep sketch-pill py-1.5 px-3">
              Kendine oy vererek çoğunluğu da tutturdun!
            </div>
          )}
        </div>
      )}

      {/* Voted confirmation */}
      {state.phase === 'playing' && hasVoted && (
        <div className="bg-pine-stage text-on-pine-stage sketch-pill px-4 py-2.5 flex items-center gap-2.5">
          <span
            className="material-symbols-outlined text-[20px] shrink-0 animate-pulse"
            aria-hidden="true"
          >
            hourglass_top
          </span>
          <div className="text-xs sm:text-sm font-bold truncate">
            Oyun kilitlendi!{' '}
            {pickedPlayer && (
              <span className="font-normal">
                {pickedPlayer.avatar} {pickedPlayer.name}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Player grid */}
      <div className="grid grid-cols-2 gap-2.5 pb-1">
        {orderedPlayers.map((p) => {
          const isPicked = effectiveTargetId === p.id;
          const isTopVoted =
            state.phase === 'reveal' && state.winners.includes(p.id);
          const votes = state.voteCounts[p.id] ?? 0;
          const isSelf = p.id === playerId;

          let cardClass =
            'bg-paper-card text-on-paper-card hover:bg-paper-card-muted';
          if (state.phase === 'playing' && hasVoted) {
            cardClass = isPicked
              ? 'bg-pine-stage text-on-pine-stage'
              : 'bg-paper-card-muted text-outline opacity-60';
          } else if (state.phase === 'reveal') {
            if (isTopVoted) {
              cardClass = 'bg-pine-badge text-on-pine-badge border-success';
            } else if (isPicked) {
              cardClass = 'bg-crimson-soft text-on-crimson-soft border-crimson';
            } else {
              cardClass = 'bg-paper-card-muted text-outline opacity-75';
            }
          }

          return (
            <button
              key={p.id}
              type="button"
              disabled={state.phase !== 'playing' || hasVoted}
              onClick={() => handleVote(p.id)}
              className={[
                'relative min-h-[104px] p-3 flex flex-col items-center justify-center gap-1.5 text-center touch-manipulation select-none sketch-option',
                state.phase === 'playing' && !hasVoted
                  ? 'active:translate-x-[2px] active:translate-y-[2px] cursor-pointer'
                  : 'cursor-default',
                cardClass,
              ].join(' ')}
            >
              {isTopVoted && (
                <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-pine-stage text-on-pine-stage border border-on-paper-card flex items-center justify-center">
                  <span
                    className="material-symbols-outlined text-[14px]"
                    aria-hidden="true"
                  >
                    workspace_premium
                  </span>
                </span>
              )}

              {state.phase === 'playing' && isPicked && (
                <span
                  className="material-symbols-outlined text-[20px] absolute top-1.5 right-1.5"
                  aria-hidden="true"
                >
                  check_circle
                </span>
              )}

              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-2xl bg-paper-card border-2 border-on-paper-card"
                style={{ boxShadow: `inset 0 0 0 2px ${p.color}` }}
              >
                {p.avatar}
              </div>

              <span className="font-title font-bold text-sm truncate max-w-full">
                {p.name}
              </span>

              {isSelf && state.phase === 'playing' && (
                <span className="text-[10px] font-label uppercase opacity-75">
                  (Sen)
                </span>
              )}

              {state.phase === 'reveal' && (
                <span
                  className={[
                    'font-mono tabular-nums text-xs font-bold px-2 py-0.5 rounded-sm border border-on-paper-card',
                    isTopVoted
                      ? 'bg-pine-stage text-on-pine-stage'
                      : 'bg-paper-card text-on-paper-card',
                  ].join(' ')}
                >
                  {votes} oy
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default PlayerMostLikely;
