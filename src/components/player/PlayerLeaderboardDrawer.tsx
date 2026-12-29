import { useEffect } from 'react';
import type { ActiveGameState, Player } from '@shared/types';

interface PlayerLeaderboardDrawerProps {
  open: boolean;
  onClose: () => void;
  players: Player[];
  currentPlayerId: string;
  roomCode: string;
  activeGame?: ActiveGameState | null;
}

export function PlayerLeaderboardDrawer({
  open,
  onClose,
  players,
  currentPlayerId,
  roomCode,
  activeGame = null,
}: PlayerLeaderboardDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.name.localeCompare(b.name, 'tr');
  });

  const ranked = sorted.map((player, index) => {
    let rank = index + 1;
    if (index > 0 && player.score === sorted[index - 1].score) {
      let i = index - 1;
      while (i > 0 && sorted[i - 1].score === player.score) i--;
      rank = i + 1;
    }
    return { player, rank };
  });

  const tombala = activeGame?.gameId === 'tombala' ? activeGame : null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Skor Tablosu"
    >
      {/* Solid dimmed overlay (no backdrop-blur) */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Kapat"
        className="absolute inset-0 bg-on-paper-card/60"
      />

      {/* Ivory Sketch Bottom Sheet */}
      <div className="relative z-10 w-full max-w-md mx-auto bg-paper-card text-on-paper-card sketch-card rounded-b-none border-b-0 max-h-[82dvh] flex flex-col overflow-hidden pb-[max(1rem,env(safe-area-inset-bottom))]">
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-12 h-1.5 rounded-full bg-paper-border" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-paper-border gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-crimson-soft text-crimson border-2 border-on-paper-card flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                leaderboard
              </span>
            </div>
            <div className="min-w-0">
              <h2 className="font-headline text-xl font-bold text-on-paper-card leading-tight truncate">
                Skor Tablosu
              </h2>
              <p className="text-xs text-outline">
                ODA{' '}
                <span className="font-mono font-bold text-pine-deep">{roomCode}</span>{' '}
                • {players.length} misafir
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 bg-paper-card-muted text-on-paper-card sketch-btn flex items-center justify-center shrink-0 touch-manipulation cursor-pointer"
            aria-label="Sıralamayı kapat"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* List */}
        <div className="overflow-y-auto px-4 py-3 space-y-2.5">
          {ranked.length === 0 ? (
            <div className="text-center py-8 text-outline text-sm">
              Henüz odada misafir yok.
            </div>
          ) : (
            ranked.map(({ player, rank }) => {
              const isMe = player.id === currentPlayerId;
              const markedCount = tombala
                ? (tombala.markedNumbers[player.id]?.length ?? 0)
                : null;
              const hasCinko1 = tombala?.cinko1WinnerId === player.id;
              const hasCinko2 = tombala?.cinko2WinnerId === player.id;
              const hasTombala = tombala?.tombalaWinnerId === player.id;

              return (
                <div
                  key={player.id}
                  className={[
                    'flex items-center gap-2.5 rounded-lg px-3 py-2.5 border-2 transition',
                    isMe
                      ? 'bg-pine-badge border-success text-on-pine-badge'
                      : 'bg-paper-card-muted border-paper-border text-on-paper-card',
                  ].join(' ')}
                >
                  {/* Rank badge */}
                  <span className="w-7 h-7 rounded-sm bg-pine-stage text-on-pine-stage border border-on-paper-card font-mono tabular-nums font-bold text-xs flex items-center justify-center shrink-0">
                    {rank}
                  </span>

                  {/* Avatar */}
                  <span
                    className="relative w-10 h-10 rounded-full flex items-center justify-center text-lg shrink-0 bg-paper-card border-2 border-on-paper-card"
                    style={{ boxShadow: `inset 0 0 0 2px ${player.color}` }}
                  >
                    {player.avatar}
                    <span
                      className={[
                        'absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border border-on-paper-card',
                        player.connected ? 'bg-success' : 'bg-outline',
                      ].join(' ')}
                      title={player.connected ? 'Bağlı' : 'Çevrimdışı'}
                    />
                  </span>

                  {/* Name & badges */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-title text-sm font-bold text-on-paper-card truncate">
                        {player.name}
                      </span>
                      {isMe && (
                        <span className="text-[10px] font-label font-bold uppercase px-1.5 py-0.5 rounded-sm bg-crimson text-on-crimson shrink-0">
                          Sen
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px]">
                      {player.streak >= 2 && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-sm bg-crimson-soft text-on-crimson-soft font-bold">
                          <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                            local_fire_department
                          </span>
                          {player.streak}
                        </span>
                      )}
                      {player.lastDelta > 0 && (
                        <span className="font-mono tabular-nums px-1.5 py-0.5 rounded-sm bg-crimson-soft text-on-crimson-soft font-bold">
                          +{player.lastDelta}
                        </span>
                      )}
                      {markedCount !== null && (
                        <span className="font-mono tabular-nums text-outline font-bold">
                          {markedCount}/15
                        </span>
                      )}
                      {hasCinko1 && (
                        <span className="px-1.5 py-0.5 rounded-sm bg-pine-stage text-on-pine-stage font-bold text-[10px]">
                          1. Çinko
                        </span>
                      )}
                      {hasCinko2 && (
                        <span className="px-1.5 py-0.5 rounded-sm bg-pine-stage text-on-pine-stage font-bold text-[10px]">
                          2. Çinko
                        </span>
                      )}
                      {hasTombala && (
                        <span className="px-1.5 py-0.5 rounded-sm bg-crimson text-on-crimson font-bold text-[10px]">
                          Tombala
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Score */}
                  <div className="text-right shrink-0">
                    <div className="font-mono tabular-nums font-bold text-base text-pine-deep">
                      {player.score.toLocaleString('tr-TR')}
                    </div>
                    <div className="text-[10px] font-label uppercase text-outline">
                      puan
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export default PlayerLeaderboardDrawer;
