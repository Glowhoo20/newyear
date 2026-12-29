import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  PARTY_REACTIONS,
  type ActiveGameState,
  type GameActionPayload,
  type Player,
  type RoomState,
} from '@shared/types';
import { socket } from '@/lib/socket';
import {
  isMuted,
  playFireworks,
  playPop,
  toggleMuted,
} from '@/lib/sound';
import {
  clearPlayerSession,
  loadPlayerSession,
  normalizeRoomCode,
  savePlayerSession,
  triggerHaptic,
  type PlayerSession,
} from '@/components/player/session';
import { PlayerSnowflakes } from '@/components/player/PlayerSnowflakes';
import { PlayerMiniCountdown } from '@/components/player/PlayerMiniCountdown';
import { PlayerLeaderboardDrawer } from '@/components/player/PlayerLeaderboardDrawer';
import { PlayerTombala } from '@/components/player/PlayerTombala';
import { PlayerTrivia } from '@/components/player/PlayerTrivia';
import { PlayerMostLikely } from '@/components/player/PlayerMostLikely';
import { PlayerReflex } from '@/components/player/PlayerReflex';
import { PlayerDilemma } from '@/components/player/PlayerDilemma';
import { PlayerEmoji } from '@/components/player/PlayerEmoji';

const GAME_TITLES: Record<ActiveGameState['gameId'], string> = {
  tombala: 'Tombala',
  trivia: 'Yılbaşı Bilgi Yarışması',
  'most-likely': 'Kim Daha Çok...?',
  reflex: 'Hızlı Refleks',
  dilemma: 'İki Seçenek',
  'emoji-guess': 'Emoji Bilmece',
};

function computeRank(players: Player[], playerId: string): number {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const idx = sorted.findIndex((p) => p.id === playerId);
  if (idx === -1) return players.length || 1;
  const myScore = sorted[idx].score;
  let firstIdx = idx;
  while (firstIdx > 0 && sorted[firstIdx - 1].score === myScore) {
    firstIdx--;
  }
  return firstIdx + 1;
}

export function PlayerPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [session, setSession] = useState<PlayerSession | null>(() =>
    loadPlayerSession()
  );
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [connected, setConnected] = useState<boolean>(socket.connected);
  const [kickedReason, setKickedReason] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [muted, setMutedState] = useState<boolean>(() => isMuted());
  const [isMidnight, setIsMidnight] = useState(false);
  const [lastPopEmoji, setLastPopEmoji] = useState<{
    id: number;
    emoji: string;
  } | null>(null);
  const [reactionCooldown, setReactionCooldown] = useState(false);

  const confettiFiredRef = useRef(false);
  const joiningRef = useRef(false);
  const kickedRef = useRef(false);
  const popIdRef = useRef(0);

  // Guard missing session or mismatched ?room= query parameter
  useEffect(() => {
    const queryRoom = normalizeRoomCode(searchParams.get('room') ?? '');
    const stored = loadPlayerSession();

    if (!stored) {
      navigate(queryRoom ? `/join?room=${queryRoom}` : '/join', {
        replace: true,
      });
      return;
    }

    if (queryRoom && queryRoom !== stored.roomCode) {
      navigate(`/join?room=${queryRoom}`, { replace: true });
      return;
    }

    setSession(stored);
  }, [navigate, searchParams]);

  // Auto-join / auto-rejoin on connect & reconnect
  const attemptRejoin = useCallback((activeSession: PlayerSession) => {
    if (joiningRef.current || kickedRef.current) return;
    joiningRef.current = true;
    setJoinError(null);

    socket.emit(
      'player:join-room',
      {
        roomCode: activeSession.roomCode,
        playerId: activeSession.playerId,
        name: activeSession.name,
        avatar: activeSession.avatar,
        color: activeSession.color,
      },
      (res) => {
        joiningRef.current = false;
        if (!res.ok) {
          setJoinError(
            res.error || 'Odaya yeniden bağlanılamadı. Lütfen tekrar katıl.'
          );
          return;
        }
        if (res.playerId && res.roomCode) {
          const updated: PlayerSession = {
            ...activeSession,
            playerId: res.playerId,
            roomCode: res.roomCode,
          };
          savePlayerSession(updated);
          setSession(updated);
        }
      }
    );
  }, []);

  useEffect(() => {
    if (!session) return;

    const onConnect = () => {
      setConnected(true);
      attemptRejoin(session);
    };
    const onDisconnect = () => {
      setConnected(false);
    };
    const onRoomState = (next: RoomState) => {
      if (next.roomCode !== session.roomCode) return;
      setRoomState(next);
      setJoinError(null);
    };
    const onKicked = (reason: string) => {
      kickedRef.current = true;
      clearPlayerSession();
      setKickedReason(reason || 'Host tarafından odadan çıkarıldın.');
    };
    const onError = (msg: string) => {
      setJoinError(msg);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onRoomState);
    socket.on('room:kicked', onKicked);
    socket.on('room:error', onError);

    if (!socket.connected) {
      socket.connect();
    } else {
      setConnected(true);
      attemptRejoin(session);
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onRoomState);
      socket.off('room:kicked', onKicked);
      socket.off('room:error', onError);
    };
  }, [session?.playerId, session?.roomCode, attemptRejoin]);

  // Fire midnight confetti once when countdown hits 00:00:00
  const handleCountdownZero = useCallback((zero: boolean) => {
    setIsMidnight(zero);
    if (zero && !confettiFiredRef.current) {
      confettiFiredRef.current = true;
      playFireworks();
      triggerHaptic([50, 80, 50, 80, 120]);
      try {
        void confetti({
          particleCount: 95,
          spread: 75,
          origin: { y: 0.6 },
          colors: ['#D4423E', '#00873E', '#FAF7F2', '#A82E2A', '#005C2A'],
        });
      } catch {
        // Ignore confetti errors
      }
    } else if (!zero) {
      confettiFiredRef.current = false;
    }
  }, []);

  const handleSubmitAction = useCallback(
    (
      action: GameActionPayload,
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      socket.emit('player:submit-action', action, (res) => {
        if (callback) {
          callback(res ?? { ok: true });
          return;
        }
        if (res && !res.ok && res.error) {
          setJoinError(res.error);
        }
      });
    },
    []
  );

  const handleSendReaction = useCallback(
    (emoji: string) => {
      if (reactionCooldown) return;
      socket.emit('player:send-reaction', { emoji });
      playPop();
      triggerHaptic(15);

      const nextId = ++popIdRef.current;
      setLastPopEmoji({ id: nextId, emoji });
      setReactionCooldown(true);

      window.setTimeout(() => setReactionCooldown(false), 400);
      window.setTimeout(() => {
        setLastPopEmoji((prev) => (prev?.id === nextId ? null : prev));
      }, 900);
    },
    [reactionCooldown]
  );

  const handleToggleMute = () => {
    const next = toggleMuted();
    setMutedState(next);
  };

  const me = useMemo(
    () => roomState?.players.find((p) => p.id === session?.playerId) ?? null,
    [roomState?.players, session?.playerId]
  );

  const myRank = useMemo(
    () =>
      roomState && session ? computeRank(roomState.players, session.playerId) : 1,
    [roomState, session]
  );

  const topThree = useMemo(() => {
    if (!roomState) return [];
    return [...roomState.players]
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [roomState]);

  // Kicked view
  if (kickedReason) {
    return (
      <div className="min-h-[100dvh] w-full overflow-x-hidden bg-crimson text-on-crimson relative flex items-center justify-center p-5">
        <PlayerSnowflakes />
        <div className="relative z-10 bg-paper-card text-on-paper-card sketch-card p-7 max-w-sm w-full text-center space-y-4">
          <span
            className="material-symbols-outlined text-[48px] text-crimson"
            aria-hidden="true"
          >
            waving_hand
          </span>
          <h1 className="font-headline text-2xl font-bold text-on-paper-card">
            Odadan Ayrıldın
          </h1>
          <p className="text-sm text-on-paper-card-muted">{kickedReason}</p>
          <button
            type="button"
            onClick={() => navigate('/join', { replace: true })}
            className="w-full min-h-[54px] bg-pine-stage text-on-pine-stage hover:bg-pine-deep font-label font-bold text-base sketch-btn touch-manipulation cursor-pointer"
          >
            Tekrar Katıl
          </button>
        </div>
      </div>
    );
  }

  if (!session) return null;

  const activeGame = roomState?.activeGame ?? null;

  const renderReactionDock = (compact = false) => (
    <div
      className={[
        'bg-paper-card text-on-paper-card sketch-card-alt relative overflow-hidden',
        compact ? 'p-2.5' : 'p-4 space-y-2.5',
      ].join(' ')}
    >
      {!compact && (
        <div className="flex items-center justify-between px-0.5">
          <span className="font-label text-xs font-bold uppercase text-on-paper-card">
            Tepki Gönder
          </span>
          <span className="text-[11px] text-outline">
            Büyük ekranda uçuşsun!
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        {PARTY_REACTIONS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => handleSendReaction(emoji)}
            className={[
              'flex-1 min-w-0 bg-paper-card-muted hover:bg-pine-badge sketch-btn flex items-center justify-center touch-manipulation select-none cursor-pointer',
              compact ? 'min-h-[48px] text-xl' : 'min-h-[54px] text-2xl',
              reactionCooldown ? 'opacity-80' : '',
            ].join(' ')}
            aria-label={`Tepki gönder ${emoji}`}
          >
            {emoji}
          </button>
        ))}
      </div>

      {lastPopEmoji && (
        <div
          key={lastPopEmoji.id}
          className="pointer-events-none absolute right-3 top-2 text-2xl animate-bounce"
        >
          {lastPopEmoji.emoji}
        </div>
      )}
    </div>
  );

  const renderActiveGame = (game: ActiveGameState) => {
    if (game.phase === 'finished') {
      const tombalaAnnouncement =
        game.gameId === 'tombala' ? game.lastAnnouncement : null;

      return (
        <div className="flex flex-col gap-3.5">
          <div className="bg-paper-card text-on-paper-card sketch-card p-5 text-center space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-sm bg-pine-badge text-on-pine-badge border border-success px-3 py-1 font-label text-xs font-bold uppercase">
              <span
                className="material-symbols-outlined text-[15px]"
                aria-hidden="true"
              >
                emoji_events
              </span>
              Oyun Tamamlandı!
            </span>
            <h2 className="font-headline text-2xl font-bold text-on-paper-card">
              {GAME_TITLES[game.gameId]}
            </h2>

            {tombalaAnnouncement && (
              <div className="rounded-lg bg-crimson-soft text-on-crimson-soft border-2 border-crimson px-3 py-2 text-xs sm:text-sm font-bold">
                {tombalaAnnouncement}
              </div>
            )}

            <div className="py-1 space-y-1">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-pine-stage text-on-pine-stage border-2 border-on-paper-card font-mono font-bold text-2xl">
                #{myRank}
              </div>
              <div className="text-xs font-label text-outline uppercase">
                Güncel Sıran
              </div>
              <div className="font-mono tabular-nums text-3xl font-bold text-pine-deep">
                {(me?.score ?? 0).toLocaleString('tr-TR')} puan
              </div>
            </div>

            {topThree.length > 0 && (
              <div className="rounded-lg bg-paper-card-muted border border-paper-border p-3 space-y-1.5 text-left">
                <div className="text-[11px] font-label font-bold uppercase text-outline px-0.5">
                  İlk 3
                </div>
                {topThree.map((p, i) => (
                  <div
                    key={p.id}
                    className={[
                      'flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm border-2',
                      p.id === session.playerId
                        ? 'bg-pine-badge text-on-pine-badge border-success'
                        : 'bg-paper-card text-on-paper-card border-paper-border',
                    ].join(' ')}
                  >
                    <span className="w-6 h-6 rounded-sm bg-pine-stage text-on-pine-stage font-mono font-bold text-xs flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span className="text-lg shrink-0">{p.avatar}</span>
                    <span className="font-title font-bold truncate flex-1">
                      {p.name}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-pine-deep shrink-0">
                      {p.score.toLocaleString('tr-TR')}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="w-full min-h-[50px] bg-pine-stage text-on-pine-stage hover:bg-pine-deep font-label font-bold text-sm flex items-center justify-center gap-2 sketch-btn touch-manipulation cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-[18px]"
                aria-hidden="true"
              >
                leaderboard
              </span>
              Tüm Sıralamayı Gör
            </button>
          </div>

          {renderReactionDock()}
        </div>
      );
    }

    switch (game.gameId) {
      case 'tombala':
        return (
          <PlayerTombala
            state={game}
            players={roomState?.players ?? []}
            playerId={session.playerId}
            onSubmit={handleSubmitAction}
          />
        );
      case 'trivia':
        return (
          <PlayerTrivia
            state={game}
            playerId={session.playerId}
            onSubmit={handleSubmitAction}
          />
        );
      case 'most-likely':
        return (
          <PlayerMostLikely
            state={game}
            players={roomState?.players ?? []}
            playerId={session.playerId}
            onSubmit={handleSubmitAction}
          />
        );
      case 'reflex':
        return (
          <PlayerReflex
            state={game}
            playerId={session.playerId}
            onSubmit={handleSubmitAction}
          />
        );
      case 'dilemma':
        return (
          <PlayerDilemma
            state={game}
            playerId={session.playerId}
            onSubmit={handleSubmitAction}
          />
        );
      case 'emoji-guess':
        return (
          <PlayerEmoji
            state={game}
            playerId={session.playerId}
            onSubmit={handleSubmitAction}
          />
        );
    }
  };

  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden bg-crimson text-on-crimson relative flex flex-col">
      <PlayerSnowflakes />

      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-crimson border-b-2 border-crimson-deep pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 px-3">
        <div className="w-full max-w-md mx-auto flex items-center justify-between gap-2">
          {/* Left: Mini countdown */}
          <PlayerMiniCountdown
            countdown={roomState?.countdown ?? { mode: 'new-year' }}
            onZeroChange={handleCountdownZero}
          />

          {/* Right: Mute button + Ivory Rank/Score pill */}
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={handleToggleMute}
              className="w-9 h-9 bg-paper-card text-on-paper-card sketch-btn flex items-center justify-center shrink-0 touch-manipulation cursor-pointer"
              aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
            >
              <span
                className="material-symbols-outlined text-[18px]"
                aria-hidden="true"
              >
                {muted ? 'volume_off' : 'volume_up'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex items-center gap-1.5 bg-paper-card text-on-paper-card sketch-pill pl-1 pr-2 py-1 min-w-0 max-w-[180px] touch-manipulation cursor-pointer active:translate-x-[1px] active:translate-y-[1px]"
              aria-label="Skor Tablosunu Aç"
            >
              <span
                className="w-7 h-7 rounded-full bg-paper-card-muted flex items-center justify-center text-sm shrink-0 border-2 border-on-paper-card"
                style={{
                  boxShadow: `inset 0 0 0 2px ${me?.color ?? session.color}`,
                }}
              >
                {me?.avatar ?? session.avatar}
              </span>
              <div className="min-w-0 text-left leading-tight">
                <div className="text-[11px] font-title font-bold text-on-paper-card truncate">
                  {me?.name ?? session.name}
                </div>
                <div className="flex items-center gap-1 font-mono tabular-nums text-[10px] font-bold text-pine-deep">
                  <span>#{myRank}</span>
                  <span className="text-outline">•</span>
                  <span>{(me?.score ?? 0).toLocaleString('tr-TR')}</span>
                </div>
              </div>
              <span
                className="material-symbols-outlined text-[16px] text-crimson shrink-0"
                aria-hidden="true"
              >
                leaderboard
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 w-full max-w-md mx-auto px-3.5 pt-3.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-3.5">
        {/* Midnight Celebration Banner */}
        {isMidnight && (
          <div className="bg-paper-card text-on-paper-card sketch-card px-4 py-3.5 text-center space-y-1">
            <div className="font-headline text-2xl font-bold text-crimson-deep">
              Mutlu Yıllar 2027!
            </div>
            <p className="text-xs text-on-paper-card-muted font-body">
              Yeni yılınız sağlık, mutluluk ve kahkahalarla dolsun!
            </p>
          </div>
        )}

        {/* Disconnect Banner */}
        {!connected && (
          <div className="bg-crimson-deep text-on-crimson-deep sketch-pill px-3.5 py-2 flex items-center gap-2 text-xs font-bold">
            <span
              className="material-symbols-outlined text-[16px] animate-pulse shrink-0"
              aria-hidden="true"
            >
              wifi_off
            </span>
            <span>Bağlantı koptu, yeniden bağlanılıyor...</span>
          </div>
        )}

        {/* Rejoin Error */}
        {joinError && (
          <div className="bg-crimson-soft text-on-crimson-soft border-2 border-crimson sketch-card-alt px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-start gap-2 min-w-0">
              <span
                className="material-symbols-outlined text-[18px] text-crimson shrink-0"
                aria-hidden="true"
              >
                error
              </span>
              <span className="break-words">{joinError}</span>
            </div>
            {!roomState && (
              <button
                type="button"
                onClick={() => {
                  clearPlayerSession();
                  navigate('/join', { replace: true });
                }}
                className="shrink-0 bg-pine-stage text-on-pine-stage font-label font-bold px-3 py-1.5 text-xs sketch-btn touch-manipulation cursor-pointer"
              >
                Odaya Gir
              </button>
            )}
          </div>
        )}

        {/* Connecting State */}
        {!roomState ? (
          <div className="bg-paper-card text-on-paper-card sketch-card p-7 text-center space-y-3 my-auto">
            <span
              className="material-symbols-outlined text-[40px] text-pine-stage animate-spin"
              aria-hidden="true"
            >
              progress_activity
            </span>
            <h2 className="font-headline text-xl font-bold text-on-paper-card">
              Odaya bağlanılıyor...
            </h2>
            <p className="text-xs text-outline">
              ODA:{' '}
              <span className="font-mono font-bold text-pine-deep">
                {session.roomCode}
              </span>
            </p>
          </div>
        ) : activeGame ? (
          <>
            {renderActiveGame(activeGame)}
            {activeGame.phase === 'reveal' && renderReactionDock(true)}
          </>
        ) : (
          /* Lobby View */
          <div className="flex flex-col gap-3.5 flex-1 justify-between">
            <div className="flex flex-col gap-3.5">
              {/* Welcome Card */}
              <div className="bg-paper-card text-on-paper-card sketch-card p-5 text-center space-y-3">
                <div
                  className="w-18 h-18 rounded-full mx-auto flex items-center justify-center text-4xl bg-paper-card-muted border-2 border-on-paper-card"
                  style={{
                    boxShadow: `inset 0 0 0 3px ${me?.color ?? session.color}`,
                  }}
                >
                  {me?.avatar ?? session.avatar}
                </div>

                <div className="space-y-1">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-sm bg-pine-badge text-on-pine-badge font-mono text-[11px] font-bold uppercase">
                    ODA {roomState.roomCode}
                  </span>
                  <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-paper-card">
                    Hazırsın, {me?.name ?? session.name}!
                  </h1>
                  <p className="text-sm text-on-paper-card-muted leading-relaxed">
                    Host oyunu başlattığında burada açılacak!
                  </p>
                </div>

                <div className="inline-flex items-center gap-2 rounded-sm bg-crimson-soft text-on-crimson-soft border border-crimson px-3 py-1 text-xs font-bold">
                  <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
                  <span>Gözün TV ekranında olsun</span>
                </div>
              </div>

              {/* Room Players Card */}
              <div className="bg-paper-card text-on-paper-card sketch-card-alt sketch-tilt-left p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-label text-xs font-bold uppercase text-on-paper-card">
                    <span
                      className="material-symbols-outlined text-[18px] text-pine-stage"
                      aria-hidden="true"
                    >
                      groups
                    </span>
                    Masadaki Misafirler
                  </div>
                  <span className="font-mono tabular-nums text-xs font-bold bg-pine-badge text-on-pine-badge px-2 py-0.5 rounded-sm">
                    {roomState.players.length} kişi
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {roomState.players.map((p) => {
                    const isMe = p.id === session.playerId;
                    return (
                      <div
                        key={p.id}
                        className={[
                          'inline-flex items-center gap-1.5 rounded-full pl-1 pr-2.5 py-1 border-2 text-xs font-title font-bold',
                          isMe
                            ? 'bg-pine-badge text-on-pine-badge border-success'
                            : 'bg-paper-card-muted text-on-paper-card border-paper-border',
                          !p.connected ? 'opacity-55' : '',
                        ].join(' ')}
                      >
                        <span
                          className="w-6 h-6 rounded-full bg-paper-card flex items-center justify-center text-sm shrink-0 border border-on-paper-card"
                          style={{ boxShadow: `inset 0 0 0 2px ${p.color}` }}
                        >
                          {p.avatar}
                        </span>
                        <span className="truncate max-w-[110px]">{p.name}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Interactive Party Reaction Dock */}
            {renderReactionDock()}
          </div>
        )}
      </main>

      {/* Leaderboard Drawer */}
      <PlayerLeaderboardDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        players={roomState?.players ?? []}
        currentPlayerId={session.playerId}
        roomCode={roomState?.roomCode ?? session.roomCode}
        activeGame={activeGame}
      />
    </div>
  );
}

export default PlayerPage;
