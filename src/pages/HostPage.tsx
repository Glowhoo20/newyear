import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { GameId, ReactionEvent, RoomState } from '@shared/types';
import { socket } from '@/lib/socket';
import { isMuted, playDing, playPop, toggleMuted } from '@/lib/sound';
import { SnowfallBackground } from '@/components/host/SnowfallBackground';
import { ReactionOverlay } from '@/components/host/ReactionOverlay';
import { NewYearCountdown } from '@/components/host/NewYearCountdown';
import { LiveLeaderboard } from '@/components/host/LiveLeaderboard';
import {
  FullScreenQrModal,
  QrInviteCard,
  useJoinUrl,
} from '@/components/host/QrInviteCard';
import { GameSelector } from '@/components/host/GameSelector';
import { HostGameStage } from '@/components/host/HostGameStage';
import { HostYoutubeStage } from '@/components/host/HostYoutubeStage';

const HOST_SESSION_KEY = 'yilbasi-2027-host-session';

interface HostSession {
  roomCode: string;
  hostToken: string;
}

function readHostSession(): HostSession | null {
  try {
    const raw = window.sessionStorage.getItem(HOST_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<HostSession>;
    if (
      typeof parsed.roomCode === 'string' &&
      typeof parsed.hostToken === 'string' &&
      parsed.roomCode &&
      parsed.hostToken
    ) {
      return { roomCode: parsed.roomCode, hostToken: parsed.hostToken };
    }
    return null;
  } catch {
    return null;
  }
}

function saveHostSession(session: HostSession): void {
  try {
    window.sessionStorage.setItem(HOST_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage issues
  }
}

function clearHostSession(): void {
  try {
    window.sessionStorage.removeItem(HOST_SESSION_KEY);
  } catch {
    // Ignore storage issues
  }
}

const QUICK_TABS: Array<{ id: GameId; label: string; icon: string }> = [
  { id: 'tombala', label: 'Tombala', icon: 'grid_on' },
  { id: 'trivia', label: 'Bilgi', icon: 'quiz' },
  { id: 'emoji-guess', label: 'Emoji', icon: 'sentiment_satisfied' },
];

export function HostPage() {
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [connected, setConnected] = useState(socket.connected);
  const [initializing, setInitializing] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [muted, setMutedState] = useState(() => isMuted());
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [youtubeOpen, setYoutubeOpen] = useState(false);
  const [reactions, setReactions] = useState<ReactionEvent[]>([]);

  const prevPlayerIdsRef = useRef<Set<string>>(new Set());
  const hasReceivedStateRef = useRef<boolean>(false);
  const prevPhaseRef = useRef<string | null>(null);
  const lastReactionPopRef = useRef<number>(0);
  const errorTimerRef = useRef<number | null>(null);

  const showError = useCallback((message: string) => {
    setErrorMsg(message);
    if (errorTimerRef.current) {
      window.clearTimeout(errorTimerRef.current);
    }
    errorTimerRef.current = window.setTimeout(() => {
      setErrorMsg(null);
    }, 4500);
  }, []);

  const createNewRoom = useCallback(() => {
    setInitializing(true);
    clearHostSession();
    prevPlayerIdsRef.current = new Set();
    hasReceivedStateRef.current = false;
    prevPhaseRef.current = null;
    socket.emit('host:create-room', (res) => {
      saveHostSession({ roomCode: res.roomCode, hostToken: res.hostToken });
      setInitializing(false);
    });
  }, []);

  const bootstrapRoom = useCallback(() => {
    const saved = readHostSession();
    if (!saved) {
      createNewRoom();
      return;
    }

    setInitializing(true);
    socket.emit(
      'host:rejoin-room',
      { roomCode: saved.roomCode, hostToken: saved.hostToken },
      (res) => {
        if (!res.ok) {
          createNewRoom();
        } else {
          setInitializing(false);
        }
      }
    );
  }, [createNewRoom]);

  useEffect(() => {
    const handleConnect = () => {
      setConnected(true);
      bootstrapRoom();
    };
    const handleDisconnect = () => {
      setConnected(false);
    };
    const handleRoomState = (next: RoomState) => {
      if (hasReceivedStateRef.current) {
        const prevIds = prevPlayerIdsRef.current;
        const hasNewPlayer = next.players.some((p) => !prevIds.has(p.id));
        if (hasNewPlayer) {
          playPop();
        }
      }
      hasReceivedStateRef.current = true;
      prevPlayerIdsRef.current = new Set(next.players.map((p) => p.id));

      const phaseKey = next.activeGame
        ? `${next.activeGame.gameId}:${next.activeGame.round}:${next.activeGame.phase}`
        : null;
      if (phaseKey && phaseKey !== prevPhaseRef.current) {
        if (next.activeGame?.phase === 'reveal') {
          playDing();
        } else if (next.activeGame?.phase === 'intro') {
          playPop();
        }
      }
      prevPhaseRef.current = phaseKey;

      setRoomState(next);
      setInitializing(false);
    };
    const handleReaction = (reaction: ReactionEvent) => {
      setReactions((prev) => [...prev.slice(-24), reaction]);
      const now = Date.now();
      if (now - lastReactionPopRef.current > 1200) {
        lastReactionPopRef.current = now;
        playPop();
      }
    };
    const handleRoomError = (msg: string) => {
      showError(msg);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('room:state', handleRoomState);
    socket.on('room:reaction', handleReaction);
    socket.on('room:error', handleRoomError);

    if (socket.connected) {
      bootstrapRoom();
    } else {
      socket.connect();
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('room:state', handleRoomState);
      socket.off('room:reaction', handleReaction);
      socket.off('room:error', handleRoomError);
      if (errorTimerRef.current) {
        window.clearTimeout(errorTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const roomCode = roomState?.roomCode ?? '';
  const joinUrlState = useJoinUrl(roomCode);

  const handleToggleMute = () => {
    const nextMuted = toggleMuted();
    setMutedState(nextMuted);
    if (!nextMuted) {
      playPop();
    }
  };

  const handleStartGame = (gameId: GameId, rounds?: number) => {
    playPop();
    socket.emit('host:start-game', { gameId, rounds });
  };

  const handleNextPhase = () => {
    socket.emit('host:next-phase');
  };

  const handleEndGame = () => {
    socket.emit('host:end-game');
  };

  const handleTombalaReset = () => {
    socket.emit('host:tombala-reset');
  };

  const handleTombalaAuto = (enabled: boolean, intervalMs?: number) => {
    socket.emit('host:tombala-auto', { enabled, intervalMs });
  };

  const handleAdjustScore = (playerId: string, delta: number) => {
    socket.emit('host:adjust-score', { playerId, delta });
  };

  const handleKickPlayer = (playerId: string) => {
    socket.emit('host:kick-player', { playerId });
  };

  const isDemoCountdown = roomState?.countdown.mode === 'demo';

  const handleStartDemoCountdown = () => {
    socket.emit('host:set-countdown', {
      mode: 'demo',
      targetEpochMs: Date.now() + 10_000,
    });
  };

  const handleResetCountdown = () => {
    socket.emit('host:set-countdown', { mode: 'new-year' });
  };

  const players = roomState?.players ?? [];
  const activeGame = roomState?.activeGame ?? null;
  const isTombalaActive = activeGame?.gameId === 'tombala';

  return (
    <div className="relative min-h-screen w-full bg-crimson text-on-crimson overflow-x-hidden">
      <SnowfallBackground density="normal" />
      <ReactionOverlay reactions={reactions} />

      {/* Error Toast */}
      {errorMsg && (
        <div className="sketch-pill fixed left-1/2 top-5 z-[95] -translate-x-1/2 flex items-center gap-2 bg-paper-card text-crimson-deep px-5 py-3 text-sm font-label">
          <span className="material-symbols-outlined text-lg text-error" aria-hidden="true">
            error
          </span>
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Stitch 1440px Host Container */}
      <div className="relative z-10 min-h-screen w-full max-w-[1440px] mx-auto px-4 py-5 lg:px-8 lg:py-6 flex flex-col gap-6">
        {/* Top Host Bar (matching Stitch Screen 1 & 2) */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-crimson-deep">
          <Link
            to="/"
            className="flex items-center gap-3 text-on-crimson hover:opacity-90 transition-opacity shrink-0"
            title="Ana Sayfaya Dön"
          >
            <div className="w-11 h-11 rounded bg-pine-stage text-on-pine-stage border border-pine-border flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-2xl" aria-hidden="true">
                {isTombalaActive ? 'grid_on' : 'celebration'}
              </span>
            </div>
            <div className="flex flex-col leading-tight">
              <h1 className="font-headline text-2xl lg:text-3xl font-bold text-on-crimson leading-none">
                {isTombalaActive ? 'Kış Gecesi — Tombala' : 'Kış Gecesi'}
              </h1>
              <p className="font-body text-xs sm:text-sm text-on-crimson/90 mt-0.5">
                {isTombalaActive
                  ? 'Yılbaşı TV Torba & Çinko Sahnesi'
                  : 'Yılbaşı TV Parti Sahnesi'}
              </p>
            </div>
          </Link>

          {/* Header Pills & Sketch Controls */}
          <div className="flex flex-wrap items-center gap-2 lg:gap-3">
            {/* Room Code Pill */}
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded bg-pine-deep border border-pine-border text-on-pine-deep hover:bg-pine-stage transition-colors cursor-pointer"
              title="QR Kodu Büyüt"
            >
              <span className="font-label text-[11px] uppercase">ODA KODU</span>
              <span className="font-mono text-sm font-bold text-paper-card tabular-nums tracking-wider">
                {roomCode || '----'}
              </span>
            </button>

            {/* Connected Guest Count Pill */}
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded bg-pine-deep border border-pine-border">
              <span
                role="status"
                aria-label={connected ? 'Oda aktif' : 'Bağlantı kesildi'}
                className={`inline-block w-2.5 h-2.5 rounded-full ${
                  connected ? 'bg-paper-card' : 'bg-crimson-soft/60'
                }`}
              />
              <span className="font-label text-xs sm:text-sm text-on-pine-stage tabular-nums">
                {players.length} {isTombalaActive ? 'Misafir Oyunda' : 'Misafir Bağlı'}
              </span>
            </div>

            {/* Quick QR Modal Button */}
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              aria-label="Tam Ekran QR"
              title="Tam Ekran QR"
              className="sketch-btn inline-flex items-center justify-center w-10 h-10 bg-paper-card text-on-paper-card hover:bg-paper-card-muted cursor-pointer"
            >
              <span className="material-symbols-outlined text-xl" aria-hidden="true">
                qr_code_2
              </span>
            </button>

            {/* Sound Toggle */}
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
              aria-pressed={muted}
              title={muted ? 'Sesi Aç' : 'Sesi Kapat'}
              className="sketch-btn inline-flex items-center justify-center w-10 h-10 bg-paper-card text-on-paper-card hover:bg-paper-card-muted cursor-pointer"
            >
              <span className="material-symbols-outlined text-xl" aria-hidden="true">
                {muted ? 'volume_off' : 'volume_up'}
              </span>
            </button>

            {/* 10s Midnight Test / Reset */}
            {isDemoCountdown ? (
              <button
                type="button"
                onClick={handleResetCountdown}
                className="sketch-btn inline-flex items-center gap-1.5 px-3 py-2 bg-pine-stage text-on-pine-stage hover:bg-pine-deep font-label text-xs cursor-pointer"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  restart_alt
                </span>
                <span>Gerçek Saate Dön</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartDemoCountdown}
                className="sketch-btn inline-flex items-center gap-1.5 px-3 py-2 bg-paper-card text-on-paper-card hover:bg-paper-card-muted font-label text-xs cursor-pointer"
              >
                <span className="material-symbols-outlined text-base text-crimson" aria-hidden="true">
                  alarm
                </span>
                <span className="hidden xl:inline">10 sn Gece Yarısı Testi</span>
                <span className="xl:hidden">10 sn Test</span>
              </button>
            )}

            {/* New Room */}
            <button
              type="button"
              onClick={createNewRoom}
              className="sketch-btn inline-flex items-center gap-1.5 px-3 py-2 bg-paper-card text-on-paper-card hover:bg-paper-card-muted font-label text-xs cursor-pointer"
              title="Yeni Oda Oluştur"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                refresh
              </span>
              <span className="hidden md:inline">Yeni Oda</span>
            </button>
          </div>
        </header>

        {/* Main 12-Column Asymmetric Stage */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start flex-1">
          {/* LEFT 8 COLS: Tabs Switcher + Lobby or Active Game Stage */}
          <section className="lg:col-span-8 flex flex-col gap-5 min-w-0">
            {/* Stitch tabs-with-icon switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Hızlı sahne geçişi"
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded bg-pine-deep border border-pine-border"
              >
                <button
                  role="tab"
                  type="button"
                  aria-selected={!youtubeOpen && !activeGame}
                  onClick={() => {
                    setYoutubeOpen(false);
                    handleEndGame();
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm font-label text-xs sm:text-sm transition-colors cursor-pointer ${
                    !youtubeOpen && !activeGame
                      ? 'bg-paper-card text-on-paper-card'
                      : 'text-on-pine-deep hover:bg-pine-stage'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-base ${
                      !youtubeOpen && !activeGame ? 'text-crimson' : ''
                    }`}
                    aria-hidden="true"
                  >
                    qr_code_2
                  </span>
                  <span>Lobi &amp; QR</span>
                </button>

                {QUICK_TABS.map((tab) => {
                  const selected = !youtubeOpen && activeGame?.gameId === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={selected}
                      onClick={() => {
                        setYoutubeOpen(false);
                        if (activeGame?.gameId !== tab.id) handleStartGame(tab.id);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm font-label text-xs sm:text-sm transition-colors cursor-pointer ${
                        selected
                          ? 'bg-paper-card text-on-paper-card'
                          : 'text-on-pine-deep hover:bg-pine-stage'
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-base ${
                          selected ? 'text-crimson' : ''
                        }`}
                        aria-hidden="true"
                      >
                        {tab.icon}
                      </span>
                      <span>{tab.label}</span>
                    </button>
                  );
                })}

                <button
                  role="tab"
                  type="button"
                  aria-selected={youtubeOpen}
                  onClick={() => setYoutubeOpen(true)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm font-label text-xs sm:text-sm transition-colors cursor-pointer ${
                    youtubeOpen
                      ? 'bg-paper-card text-on-paper-card'
                      : 'text-on-pine-deep hover:bg-pine-stage'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-base ${
                      youtubeOpen ? 'text-crimson' : ''
                    }`}
                    aria-hidden="true"
                  >
                    smart_display
                  </span>
                  <span>YouTube TV</span>
                </button>
              </div>
            </div>

            {/* Persistent YouTube TV stage / mini-player (keeps iframe alive across tab switches!) */}
            <HostYoutubeStage
              isExpanded={youtubeOpen}
              onExpand={() => setYoutubeOpen(true)}
              onCollapse={() => setYoutubeOpen(false)}
            />

            {!youtubeOpen &&
              (initializing && !roomState ? (
                <div className="bg-paper-card text-on-paper-card rounded-md py-24 px-6 flex flex-col items-center justify-center text-center sketch-card">
                  <span
                    className="material-symbols-outlined text-5xl text-pine-stage animate-spin"
                    aria-hidden="true"
                  >
                    progress_activity
                  </span>
                  <p className="mt-4 font-headline text-2xl font-bold text-on-paper-card">
                    Parti Odası Hazırlanıyor...
                  </p>
                  <p className="mt-1 font-body text-sm text-outline">
                    Sunucuya bağlanılıyor, lütfen bekleyin.
                  </p>
                </div>
              ) : activeGame ? (
                <HostGameStage
                  game={activeGame}
                  players={players}
                  onNextPhase={handleNextPhase}
                  onEndGame={handleEndGame}
                  onPlayAgain={(gameId) => handleStartGame(gameId)}
                  onTombalaReset={handleTombalaReset}
                  onTombalaAuto={handleTombalaAuto}
                />
              ) : (
                <div className="flex flex-col gap-5">
                  <QrInviteCard
                    roomCode={roomCode}
                    joinUrl={joinUrlState.joinUrl}
                    shortDisplayUrl={joinUrlState.shortDisplayUrl}
                    detectedOptions={joinUrlState.detectedOptions}
                    selectedBaseUrl={joinUrlState.selectedBaseUrl}
                    onSelectBaseUrl={joinUrlState.setSelectedBaseUrl}
                    customBaseUrl={joinUrlState.customBaseUrl}
                    onChangeCustomBaseUrl={joinUrlState.setCustomBaseUrl}
                    useCustom={joinUrlState.useCustom}
                    onToggleCustom={joinUrlState.setUseCustom}
                    onOpenFullScreen={() => setQrModalOpen(true)}
                  />

                  {/* Connected guest chips */}
                  <section className="bg-paper-card text-on-paper-card rounded-md px-5 py-3.5 sketch-card-alt">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-label text-xs uppercase text-outline mr-1">
                        <span className="material-symbols-outlined text-base text-crimson" aria-hidden="true">
                          groups
                        </span>
                        Lobidekiler ({players.length}):
                      </span>

                      {players.length === 0 ? (
                        <span className="font-body text-xs text-outline italic">
                          Misafirler katıldığında burada görünecekler...
                        </span>
                      ) : (
                        players.map((p) => (
                          <span
                            key={p.id}
                            className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-label text-xs ${
                              p.connected
                                ? 'bg-pine-badge text-on-pine-badge border-paper-border'
                                : 'bg-paper-card-muted text-outline border-paper-border opacity-60'
                            }`}
                          >
                            <span className="text-sm leading-none">{p.avatar}</span>
                            <span>{p.name}</span>
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                p.connected ? 'bg-success' : 'bg-outline/50'
                              }`}
                            />
                          </span>
                        ))
                      )}
                    </div>
                  </section>

                  <GameSelector
                    playerCount={players.length}
                    onStartGame={handleStartGame}
                  />
                </div>
              ))}
          </section>

          {/* RIGHT 4 COLS (sticky): TOP-RIGHT Countdown + LiveLeaderboard directly below */}
          <aside className="lg:col-span-4 flex flex-col gap-5 lg:sticky lg:top-5">
            <NewYearCountdown
              countdown={roomState?.countdown ?? { mode: 'new-year' }}
              onResetCountdown={handleResetCountdown}
            />
            <LiveLeaderboard
              players={players}
              activeGame={activeGame}
              onAdjustScore={handleAdjustScore}
              onKickPlayer={handleKickPlayer}
            />
          </aside>
        </main>
      </div>

      {/* Full-Screen QR Modal */}
      <FullScreenQrModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        roomCode={roomCode}
        joinUrl={joinUrlState.joinUrl}
        shortDisplayUrl={joinUrlState.shortDisplayUrl}
        playerCount={players.length}
      />
    </div>
  );
}

export default HostPage;
