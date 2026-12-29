import { useMemo, useState } from 'react';
import type { ActiveGameState, Player } from '@shared/types';

interface LiveLeaderboardProps {
  players: Player[];
  activeGame?: ActiveGameState | null;
  onAdjustScore: (playerId: string, delta: number) => void;
  onKickPlayer: (playerId: string) => void;
  className?: string;
}

export function LiveLeaderboard({
  players,
  activeGame = null,
  onAdjustScore,
  onKickPlayer,
  className = '',
}: LiveLeaderboardProps) {
  const [editMode, setEditMode] = useState(false);

  const isTombala = activeGame?.gameId === 'tombala';
  const isTombalaIntro = isTombala && activeGame.phase === 'intro';

  const sortedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      if (isTombala && activeGame?.gameId === 'tombala') {
        if (activeGame.phase === 'intro') {
          const aReady = activeGame.cards[a.id] ? 1 : 0;
          const bReady = activeGame.cards[b.id] ? 1 : 0;
          if (bReady !== aReady) return bReady - aReady;
        } else {
          const aMarked = activeGame.markedNumbers[a.id]?.length ?? 0;
          const bMarked = activeGame.markedNumbers[b.id]?.length ?? 0;
          if (bMarked !== aMarked) return bMarked - aMarked;
        }
      }
      if (b.score !== a.score) return b.score - a.score;
      return a.name.localeCompare(b.name, 'tr');
    });
  }, [players, isTombala, activeGame]);

  const getTombalaBadge = (playerId: string): { label: string; isHigh: boolean } | null => {
    if (!activeGame || activeGame.gameId !== 'tombala') return null;
    if (activeGame.tombalaWinnerId === playerId) {
      return { label: 'Tombala', isHigh: true };
    }
    if (activeGame.cinko2WinnerId === playerId) {
      return { label: '2. Çinko', isHigh: true };
    }
    if (activeGame.cinko1WinnerId === playerId) {
      return { label: '1. Çinko', isHigh: false };
    }
    return null;
  };

  return (
    <article
      className={`bg-paper-card text-on-paper-card rounded-md p-5 sm:p-6 flex flex-col gap-4 sketch-card-alt sketch-tilt-right overflow-hidden ${className}`}
    >
      {/* Header matching Stitch Screen 1 & 2 */}
      <header className="flex items-center justify-between gap-2 pb-3 border-b border-paper-border">
        <div className="min-w-0">
          <h2 className="font-title text-lg font-bold text-on-paper-card leading-tight truncate">
            {isTombala ? 'Çinko & Tombala Durumu' : 'Skor Tablosu'}
          </h2>
          <p className="font-body text-xs text-on-paper-card-muted">
            {isTombalaIntro
              ? 'Kart seçimi bekleniyor'
              : isTombala
                ? 'Misafir kartı ilerlemesi'
                : 'Canlı salon sıralaması'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setEditMode((prev) => !prev)}
            title={editMode ? 'Düzenlemeyi Kapat' : 'Puanları & Oyuncuları Yönet'}
            aria-label="Oyuncuları yönet"
            aria-pressed={editMode}
            className={`sketch-btn inline-flex items-center justify-center w-8 h-8 cursor-pointer ${
              editMode
                ? 'bg-crimson text-on-crimson'
                : 'bg-paper-card-muted text-on-paper-card hover:bg-pine-badge'
            }`}
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              tune
            </span>
          </button>
          <span
            className="material-symbols-outlined text-3xl text-crimson"
            aria-hidden="true"
          >
            {isTombala ? 'emoji_events' : 'leaderboard'}
          </span>
        </div>
      </header>

      {/* Player List */}
      <ul className="flex-1 overflow-y-auto flex flex-col gap-2 pr-0.5 max-h-[520px] lg:max-h-none">
        {sortedPlayers.length === 0 ? (
          <li className="flex flex-col items-center justify-center rounded border-2 border-dashed border-paper-border bg-paper-card-muted px-4 py-8 text-center">
            <span
              className="material-symbols-outlined text-4xl text-crimson mb-2"
              aria-hidden="true"
            >
              qr_code_scanner
            </span>
            <p className="font-title text-sm text-on-paper-card">
              Henüz kimse katılmadı
            </p>
            <p className="mt-1 font-body text-xs text-outline leading-relaxed max-w-[220px]">
              Misafirler soldaki QR kodu telefon kamerasıyla okutarak anında
              masaya katılabilir!
            </p>
          </li>
        ) : (
          sortedPlayers.map((player, index) => {
            const hasDelta = player.lastDelta !== 0;
            const tombalaMarked =
              activeGame?.gameId === 'tombala'
                ? (activeGame.markedNumbers[player.id]?.length ?? 0)
                : null;
            const tombalaBadge = getTombalaBadge(player.id);

            return (
              <li
                key={player.id}
                className={`rounded bg-paper-card-muted border border-paper-border p-2.5 transition-opacity ${
                  !player.connected ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {/* Numeric rank badge */}
                    <span className="inline-flex items-center justify-center min-w-[28px] h-7 px-1.5 rounded-sm bg-pine-badge text-on-pine-badge border border-paper-border font-mono text-sm font-bold tabular-nums shrink-0">
                      {index + 1}
                    </span>

                    {/* Avatar */}
                    <span
                      className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-on-paper-card/40 text-base shrink-0"
                      style={{ backgroundColor: player.color || '#FAF7F2' }}
                    >
                      {player.avatar}
                    </span>

                    {/* Name & status */}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-title text-sm text-on-paper-card truncate">
                          {player.name}
                        </span>
                        <span
                          role="status"
                          aria-label={
                            player.connected ? 'Çevrimiçi' : 'Bağlantı kesildi'
                          }
                          className={`inline-block w-2 h-2 rounded-full shrink-0 ${
                            player.connected ? 'bg-success' : 'bg-outline/40'
                          }`}
                        />
                      </div>
                      {player.streak >= 2 && !isTombala && (
                        <span className="font-label text-[10px] text-warning">
                          {player.streak} seri
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Score / Tombala Progress */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isTombalaIntro || (isTombala && activeGame?.gameId === 'tombala' && !activeGame.cards[player.id]) ? (
                      activeGame?.gameId === 'tombala' && activeGame.cards[player.id] ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-pine-badge text-on-pine-badge border border-paper-border font-label text-[11px] whitespace-nowrap">
                          Hazır
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-crimson-soft text-on-crimson-soft border border-paper-border font-label text-[11px] whitespace-nowrap">
                          Seçiyor...
                        </span>
                      )
                    ) : (
                      <>
                        {isTombala && tombalaBadge && (
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-sm font-label text-[10px] whitespace-nowrap ${
                              tombalaBadge.isHigh
                                ? 'bg-crimson-soft text-on-crimson-soft'
                                : 'bg-pine-badge text-on-pine-badge'
                            }`}
                          >
                            {tombalaBadge.label}
                          </span>
                        )}

                        {!isTombala && hasDelta && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-sm bg-crimson-soft text-on-crimson-soft font-label text-[11px] tabular-nums">
                            {player.lastDelta > 0 ? '+' : ''}
                            {player.lastDelta}
                          </span>
                        )}

                        {isTombala && tombalaMarked !== null ? (
                          activeGame?.gameId === 'tombala' && !activeGame.cards[player.id] ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-crimson-soft text-on-crimson-soft border border-paper-border font-label text-[11px] whitespace-nowrap">
                              Seçiyor...
                            </span>
                          ) : (
                            <span className="font-mono text-sm font-bold text-on-paper-card tabular-nums">
                              {tombalaMarked}/15
                            </span>
                          )
                        ) : (
                          <span className="font-mono text-sm font-bold text-on-paper-card tabular-nums">
                            {player.score.toLocaleString('tr-TR')}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Discreet Host edit controls */}
                {editMode && (
                  <div className="mt-2 pt-2 border-t border-paper-border flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onAdjustScore(player.id, -100)}
                        className="rounded-sm border border-paper-border bg-crimson-soft text-on-crimson-soft px-2 py-0.5 font-mono text-[11px] font-bold hover:bg-crimson hover:text-on-crimson cursor-pointer"
                      >
                        -100
                      </button>
                      <button
                        type="button"
                        onClick={() => onAdjustScore(player.id, 100)}
                        className="rounded-sm border border-paper-border bg-pine-badge text-on-pine-badge px-2 py-0.5 font-mono text-[11px] font-bold hover:bg-pine-stage hover:text-on-pine-stage cursor-pointer"
                      >
                        +100
                      </button>
                      <button
                        type="button"
                        onClick={() => onAdjustScore(player.id, 500)}
                        className="rounded-sm border border-paper-border bg-pine-badge text-on-pine-badge px-2 py-0.5 font-mono text-[11px] font-bold hover:bg-pine-stage hover:text-on-pine-stage cursor-pointer"
                      >
                        +500
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onKickPlayer(player.id)}
                      title={`${player.name} adlı oyuncuyu çıkar`}
                      aria-label={`${player.name} çıkar`}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-sm border border-paper-border bg-crimson text-on-crimson hover:bg-crimson-deep cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-sm" aria-hidden="true">
                        close
                      </span>
                    </button>
                  </div>
                )}
              </li>
            );
          })
        )}
      </ul>

      {editMode && sortedPlayers.length > 0 && (
        <div className="rounded-sm bg-pine-badge text-on-pine-badge border border-paper-border px-3 py-1.5 text-[11px] font-label text-center">
          Yönetim modu açık — bonus puan ver veya misafir çıkar
        </div>
      )}
    </article>
  );
}

export default LiveLeaderboard;
