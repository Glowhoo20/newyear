import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import type {
  ActiveGameState,
  DilemmaGameState,
  EmojiGuessGameState,
  GameId,
  MostLikelyGameState,
  Player,
  ReflexGameState,
  TombalaGameState,
  TriviaGameState,
} from '@shared/types';
import { playFanfare, playPop } from '@/lib/sound';

const GAME_META_UI: Record<
  GameId,
  { title: string; badge: string; icon: string; introHint: string }
> = {
  tombala: {
    title: 'Tombala',
    badge: 'YILBAŞI TORBASI',
    icon: 'grid_on',
    introHint: '1–90 arası sayılar çekilirken kendi 3×9 kartını takip et!',
  },
  trivia: {
    title: 'Yılbaşı Bilgi Yarışması',
    badge: 'YILBAŞI BİLGİ YARIŞMASI',
    icon: 'quiz',
    introHint: 'Doğru şıkkı ne kadar hızlı seçersen o kadar çok puan kazanırsın!',
  },
  'most-likely': {
    title: 'Kim Daha Çok...?',
    badge: 'KİM DAHA ÇOK...?',
    icon: 'groups',
    introHint: 'Herkes telefonundan bir arkadaşını seçiyor. Çoğunluğa uyanlar +500 puan!',
  },
  reflex: {
    title: 'Hızlı Refleks & Geri Sayım',
    badge: 'HIZLI REFLEKS',
    icon: 'bolt',
    introHint: 'Telefonun hazır olsun! Erken basarsan diskalifiye olursun.',
  },
  dilemma: {
    title: 'İki Seçenek',
    badge: 'ÇOĞUNLUĞA UYUM',
    icon: 'balance',
    introHint: 'A mı B mi? Odadaki çoğunlukla aynı tarafı seçmeye çalış!',
  },
  'emoji-guess': {
    title: 'Emoji Bilmece',
    badge: 'EMOJİ BİLMECE',
    icon: 'sentiment_satisfied',
    introHint: 'Emojilere dikkatli bak! Tur ortasında ipucu açılacak.',
  },
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

interface HostGameStageProps {
  game: ActiveGameState;
  players: Player[];
  onNextPhase: () => void;
  onEndGame: () => void;
  onPlayAgain: (gameId: GameId) => void;
  onTombalaReset?: () => void;
  onTombalaAuto?: (enabled: boolean, intervalMs?: number) => void;
}

export function HostGameStage({
  game,
  players,
  onNextPhase,
  onEndGame,
  onPlayAgain,
  onTombalaReset,
  onTombalaAuto,
}: HostGameStageProps) {
  const meta = GAME_META_UI[game.gameId];
  const [nowMs, setNowMs] = useState(() => Date.now());
  const phaseDurationRef = useRef<{ key: string; durationMs: number }>({
    key: '',
    durationMs: 20000,
  });
  const finishedCelebratedRef = useRef(false);
  const lastTombalaClaimsCountRef = useRef(0);
  const lastTombalaDrawnRef = useRef<number | null>(null);

  const phaseKey = `${game.gameId}:${game.round}:${game.phase}:${game.phaseEndsAt ?? 'none'}`;
  if (phaseDurationRef.current.key !== phaseKey && game.phaseEndsAt) {
    phaseDurationRef.current = {
      key: phaseKey,
      durationMs: Math.max(1000, game.phaseEndsAt - Date.now()),
    };
  }

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 80);
    return () => window.clearInterval(interval);
  }, []);

  // Celebrate when reaching finished phase
  useEffect(() => {
    if (game.phase === 'finished' && !finishedCelebratedRef.current) {
      finishedCelebratedRef.current = true;
      playFanfare();
      try {
        const colors = ['#D4423E', '#00873E', '#FAF7F2', '#A82E2A', '#005C2A'];
        confetti({
          particleCount: 95,
          spread: 80,
          origin: { x: 0.35, y: 0.5 },
          colors,
          zIndex: 80,
        });
        window.setTimeout(() => {
          confetti({
            particleCount: 85,
            spread: 85,
            origin: { x: 0.65, y: 0.45 },
            colors,
            zIndex: 80,
          });
        }, 320);
      } catch {
        // Ignore confetti errors
      }
    }
    if (game.phase !== 'finished') {
      finishedCelebratedRef.current = false;
    }
  }, [game.phase]);

  // Confetti burst on new Tombala claim (Çinko 1 / 2 / Tombala)
  useEffect(() => {
    if (game.gameId !== 'tombala') {
      lastTombalaClaimsCountRef.current = 0;
      return;
    }
    const count = game.claims.length;
    if (count > lastTombalaClaimsCountRef.current) {
      playFanfare();
      try {
        confetti({
          particleCount: 75,
          spread: 80,
          origin: { x: 0.4, y: 0.42 },
          colors: ['#D4423E', '#00873E', '#FAF7F2'],
          zIndex: 80,
        });
      } catch {
        // Ignore confetti errors
      }
    }
    lastTombalaClaimsCountRef.current = count;
  }, [game]);

  const remainingMs = game.phaseEndsAt
    ? Math.max(0, game.phaseEndsAt - nowMs)
    : null;
  const remainingSec =
    remainingMs !== null ? Math.ceil(remainingMs / 1000) : null;
  const progressPct =
    remainingMs !== null && phaseDurationRef.current.durationMs > 0
      ? Math.max(
          0,
          Math.min(100, (remainingMs / phaseDurationRef.current.durationMs) * 100)
        )
      : 0;

  const connectedPlayers = useMemo(
    () => players.filter((p) => p.connected),
    [players]
  );
  const playerMap = useMemo(() => {
    const m = new Map<string, Player>();
    for (const p of players) m.set(p.id, p);
    return m;
  }, [players]);

  // Subtle pop sound whenever a new Tombala ball is drawn (manual or auto)
  useEffect(() => {
    if (game.gameId !== 'tombala') {
      lastTombalaDrawnRef.current = null;
      return;
    }
    if (game.lastDrawn !== null && game.lastDrawn !== lastTombalaDrawnRef.current) {
      playPop();
    }
    lastTombalaDrawnRef.current = game.lastDrawn;
  }, [game]);

  // Dedicated Stitch Screen 2 Tombala TV Host layout!
  if (game.gameId === 'tombala') {
    return (
      <TombalaHostStage
        game={game}
        players={players}
        nowMs={nowMs}
        onDraw={onNextPhase}
        onResetBag={onTombalaReset ?? (() => onPlayAgain('tombala'))}
        onAutoDraw={onTombalaAuto}
        onEndGame={onEndGame}
        onPlayAgain={() => onPlayAgain('tombala')}
      />
    );
  }

  const isLastRound = game.round >= game.totalRounds;
  const answeredCount = game.answeredPlayerIds.length;
  const totalExpected = Math.max(
    connectedPlayers.length,
    answeredCount,
    players.length
  );

  const primaryActionLabel =
    game.phase === 'intro'
      ? 'Şimdi Başlat'
      : game.phase === 'playing'
        ? 'Cevapları Aç'
        : game.phase === 'reveal'
          ? isLastRound
            ? 'Bitir & Podyum'
            : 'Sonraki Soru'
          : null;

  return (
    <div className="flex flex-col gap-3">
      {/* Slim Round Bar above Stacked Card Deck */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-pine-deep border border-pine-border text-on-pine-deep">
            <span className="font-label text-[11px] uppercase">TUR</span>
            <span className="font-mono text-sm font-bold text-paper-card tabular-nums">
              {game.round} / {game.totalRounds}
            </span>
          </div>

          {remainingSec !== null && (
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border font-mono text-sm font-bold tabular-nums ${
                remainingSec <= 5
                  ? 'bg-crimson-deep border-paper-card text-paper-card'
                  : 'bg-pine-stage border-pine-border text-on-pine-stage'
              }`}
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                timer
              </span>
              {remainingSec} sn
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEndGame}
            className="sketch-btn inline-flex items-center gap-1.5 bg-paper-card text-on-paper-card hover:bg-paper-card-muted px-3.5 py-1.5 font-label text-xs cursor-pointer"
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              arrow_back
            </span>
            Lobiye Dön
          </button>
        </div>
      </div>

      {/* Physical Stacked Card Deck Wrapper (Stitch Screen 1) */}
      <div className="relative pb-2">
        <div
          aria-hidden="true"
          className="mx-6 h-3 rounded-t-md bg-paper-card-muted border-x-2 border-t-2 border-on-paper-card"
        />
        <div
          aria-hidden="true"
          className="mx-2 h-2 rounded-t-md bg-paper-card-muted border-x-2 border-t-2 border-on-paper-card"
        />

        <article className="bg-paper-card text-on-paper-card rounded-md p-6 lg:p-8 flex flex-col gap-6 sketch-card min-h-[440px]">
          {/* Countdown progress strip inside top of card */}
          {game.phaseEndsAt && (
            <div className="w-full h-2.5 rounded-full bg-paper-card-muted border border-paper-border overflow-hidden">
              <div
                className={`h-full transition-[width] duration-100 ease-linear ${
                  remainingSec !== null && remainingSec <= 5
                    ? 'bg-crimson'
                    : 'bg-pine-stage'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          {/* Main Game Content */}
          <div className="flex-1 flex flex-col justify-center">
            {game.phase === 'intro' ? (
              <IntroView
                meta={meta}
                round={game.round}
                totalRounds={game.totalRounds}
                remainingSec={remainingSec}
              />
            ) : game.phase === 'finished' ? (
              <FinishedPodiumView
                players={players}
                gameId={game.gameId}
                gameTitle={meta.title}
                onEndGame={onEndGame}
                onPlayAgain={onPlayAgain}
              />
            ) : (
              <>
                {game.gameId === 'trivia' && (
                  <TriviaStage game={game} isReveal={game.phase === 'reveal'} />
                )}
                {game.gameId === 'most-likely' && (
                  <MostLikelyStage
                    game={game}
                    players={players}
                    playerMap={playerMap}
                    isReveal={game.phase === 'reveal'}
                  />
                )}
                {game.gameId === 'reflex' && (
                  <ReflexStage
                    game={game}
                    nowMs={nowMs}
                    isReveal={game.phase === 'reveal'}
                  />
                )}
                {game.gameId === 'dilemma' && (
                  <DilemmaStage game={game} isReveal={game.phase === 'reveal'} />
                )}
                {game.gameId === 'emoji-guess' && (
                  <EmojiGuessStage
                    game={game}
                    isReveal={game.phase === 'reveal'}
                  />
                )}
              </>
            )}
          </div>

          {/* Host Action Footer (matching Stitch Screen 1) */}
          {game.phase !== 'finished' && (
            <footer className="pt-4 border-t border-paper-border flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-block w-2.5 h-2.5 rounded-full ${
                    game.phase === 'reveal' ? 'bg-success' : 'bg-crimson'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-label text-xs text-outline tabular-nums">
                  {game.phase === 'playing'
                    ? `${answeredCount}/${totalExpected} misafir yanıtını kilitledi`
                    : game.phase === 'reveal'
                      ? 'Sonuçlar açıklandı'
                      : 'Tur hazırlanıyor...'}
                </span>
              </div>

              {primaryActionLabel && (
                <button
                  type="button"
                  onClick={onNextPhase}
                  className="sketch-btn inline-flex items-center justify-center gap-2 bg-pine-stage text-on-pine-stage hover:bg-pine-deep px-6 py-3 font-label text-sm cursor-pointer"
                >
                  <span>{primaryActionLabel}</span>
                  <span className="material-symbols-outlined text-lg" aria-hidden="true">
                    {game.phase === 'playing' ? 'visibility' : 'arrow_forward'}
                  </span>
                </button>
              )}
            </footer>
          )}
        </article>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                       TOMBALA TV HOST (Stitch Screen 2)                    */
/* -------------------------------------------------------------------------- */
const AUTO_DRAW_SPEEDS = [
  { label: '3sn', ms: 3000 },
  { label: '4sn', ms: 4000 },
  { label: '6sn', ms: 6000 },
] as const;

function TombalaHostStage({
  game,
  players,
  nowMs,
  onDraw,
  onResetBag,
  onAutoDraw,
  onEndGame,
  onPlayAgain,
}: {
  game: TombalaGameState;
  players: Player[];
  nowMs: number;
  onDraw: () => void;
  onResetBag: () => void;
  onAutoDraw?: (enabled: boolean, intervalMs?: number) => void;
  onEndGame: () => void;
  onPlayAgain: () => void;
}) {
  const drawnSet = useMemo(
    () => new Set(game.drawnNumbers),
    [game.drawnNumbers]
  );
  const recentNumbers = useMemo(() => {
    return game.drawnNumbers.slice(-5, -1).reverse();
  }, [game.drawnNumbers]);

  const isIntro = game.phase === 'intro';
  const isFinished = game.phase === 'finished' || game.drawnNumbers.length >= 90;
  const tombalaWinner = game.tombalaWinnerId
    ? players.find((p) => p.id === game.tombalaWinnerId)
    : null;

  const readyCount = useMemo(
    () => players.filter((p) => Boolean(game.cards[p.id])).length,
    [players, game.cards]
  );

  const CARD_COLOR_HEX: Record<string, string> = {
    kizil: '#D4423E',
    cam: '#00873E',
    fildisi: '#FAF7F2',
  };

  const CARD_COLOR_LABEL: Record<string, string> = {
    kizil: 'Kızıl',
    cam: 'Çam',
    fildisi: 'Fildişi',
  };

  if (isIntro) {
    return (
      <div className="flex flex-col gap-5">
        {/* Top Green Card Selection Banner */}
        <section
          aria-label="Tombala Kart Seçimi"
          className="bg-pine-stage text-on-pine-stage rounded-md p-5 sm:p-6 flex flex-col gap-4 sketch-card-alt sketch-tilt-left"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-sm bg-pine-deep text-on-pine-deep font-label text-[11px] uppercase tracking-wider">
                  KART SEÇİMİ
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-paper-card text-on-paper-card border border-on-paper-card font-mono text-xs font-bold tabular-nums">
                  {readyCount} / {players.length} Hazır
                </span>
              </div>
              <h2 className="font-headline text-2xl sm:text-3xl font-bold text-on-pine-stage leading-tight">
                Misafirler 5 Karttan Seçiyor!
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onDraw}
                className="sketch-btn inline-flex items-center gap-1.5 bg-paper-card text-on-paper-card hover:bg-paper-card-muted px-4 py-2 font-label text-xs sm:text-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">
                  play_arrow
                </span>
                Seçimi Bitir &amp; Başlat
              </button>
              <button
                type="button"
                onClick={onEndGame}
                className="sketch-btn inline-flex items-center gap-1.5 bg-paper-card-muted text-on-paper-card hover:bg-crimson-soft px-3.5 py-2 font-label text-xs sm:text-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  arrow_back
                </span>
                Lobiye Dön
              </button>
            </div>
          </div>

          {game.lastAnnouncement && (
            <div className="rounded bg-paper-card text-on-paper-card border-2 border-on-paper-card px-4 py-2.5 flex items-center gap-2 font-title text-sm">
              <span className="material-symbols-outlined text-xl text-crimson" aria-hidden="true">
                campaign
              </span>
              <span>{game.lastAnnouncement}</span>
            </div>
          )}
        </section>

        {/* Main Ivory Roster Panel */}
        <article className="bg-paper-card text-on-paper-card rounded-md p-5 sm:p-6 flex flex-col gap-5 sketch-card">
          <header className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-paper-border">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-2xl text-crimson" aria-hidden="true">
                style
              </span>
              <h3 className="font-headline text-xl sm:text-2xl font-bold text-on-paper-card">
                Masa Kart Durumu
              </h3>
            </div>
            <span className="font-label text-xs text-outline tabular-nums">
              {readyCount} / {players.length} kart kilitlendi
            </span>
          </header>

          {players.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded border-2 border-dashed border-paper-border bg-paper-card-muted py-12 px-4 text-center">
              <span className="material-symbols-outlined text-5xl text-crimson mb-2" aria-hidden="true">
                groups
              </span>
              <p className="font-title text-base text-on-paper-card">
                Henüz masada misafir yok
              </p>
              <p className="mt-1 font-body text-xs text-outline max-w-sm">
                Misafirler QR kodu okutarak katıldığında 5 farklı Tombala kartı arasından kendi şanslı kartını seçebilecek!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {players.map((p) => {
                const chosenCard = game.cards[p.id];
                const isReady = Boolean(chosenCard);
                const cardHex = chosenCard
                  ? CARD_COLOR_HEX[chosenCard.color] ?? '#FAF7F2'
                  : undefined;
                const cardColorLabel = chosenCard
                  ? CARD_COLOR_LABEL[chosenCard.color] ?? ''
                  : '';

                return (
                  <div
                    key={p.id}
                    className={`rounded border-2 p-3.5 flex flex-col gap-2.5 transition-colors ${
                      isReady
                        ? 'bg-pine-badge text-on-pine-badge border-success'
                        : 'bg-crimson-soft text-on-crimson-soft border-crimson'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-10 h-10 rounded-full border-2 border-on-paper-card flex items-center justify-center text-xl shrink-0"
                        style={{ backgroundColor: p.color || '#FAF7F2' }}
                      >
                        {p.avatar}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-title text-sm sm:text-base font-bold text-on-paper-card truncate">
                            {p.name}
                          </span>
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              p.connected ? 'bg-success' : 'bg-outline/40'
                            }`}
                          />
                        </div>
                        {isReady && chosenCard ? (
                          <div className="flex items-center gap-1.5 mt-0.5 font-label text-[11px] text-pine-deep">
                            <span
                              className="inline-block w-2.5 h-2.5 rounded-full border border-on-paper-card shrink-0"
                              style={{ backgroundColor: cardHex }}
                              title={cardColorLabel}
                            />
                            <span className="truncate">{cardColorLabel} Kart</span>
                          </div>
                        ) : (
                          <span className="block font-body text-[11px] text-crimson-deep/85 truncate">
                            Şanslı kartını arıyor...
                          </span>
                        )}
                      </div>
                    </div>

                    {isReady && chosenCard ? (
                      <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-sm bg-paper-card text-on-pine-badge border-2 border-success px-2.5 py-1.5 font-label text-xs font-bold whitespace-nowrap tabular-nums">
                        <span className="material-symbols-outlined text-sm text-success" aria-hidden="true">
                          check_circle
                        </span>
                        Kart #{String(chosenCard.cardNumber).padStart(2, '0')} Hazır
                      </span>
                    ) : (
                      <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-sm bg-paper-card text-crimson-deep border-2 border-crimson px-2.5 py-1.5 font-label text-xs whitespace-nowrap">
                        <span className="material-symbols-outlined text-sm" aria-hidden="true">
                          hourglass_top
                        </span>
                        5 karttan seçiyor...
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <footer className="pt-3 border-t border-paper-border flex flex-wrap items-center justify-between gap-2 text-xs text-outline">
            <span className="font-body">
              Herkes kartını seçtiğinde oyun otomatik başlar!
            </span>
            <span className="font-label text-on-paper-card-muted">
              1–90 arası şanslı torba hazır
            </span>
          </footer>
        </article>
      </div>
    );
  }

  const isAutoRunning = game.autoDraw && game.nextDrawAt !== null && !isFinished;
  const autoRemainingMs = isAutoRunning
    ? Math.max(0, (game.nextDrawAt ?? 0) - nowMs)
    : 0;
  const autoRemainingSec = Math.ceil(autoRemainingMs / 1000);
  const autoProgressPct =
    isAutoRunning && game.autoDrawIntervalMs > 0
      ? Math.max(0, Math.min(100, (autoRemainingMs / game.autoDrawIntervalMs) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Top Green SON ÇEKİLEN SAYI Panel */}
      <section
        aria-label="Son Çekilen Sayı"
        className="bg-pine-stage text-on-pine-stage rounded-md p-5 sm:p-6 flex flex-col gap-4 sketch-card-alt sketch-tilt-left"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-label text-xs uppercase tracking-wider text-on-pine-stage">
              SON ÇEKİLEN SAYI
            </span>
            {isAutoRunning ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-crimson text-on-crimson border border-paper-card/40 font-mono text-[11px] font-bold tabular-nums">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-paper-card animate-pulse" />
                OTOMATİK • {autoRemainingSec} sn
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-sm bg-pine-deep text-on-pine-deep font-label text-[11px]">
                {isFinished ? 'TUR TAMAMLANDI' : 'AKTİF TUR'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Speed selector group */}
            <div
              role="group"
              aria-label="Otomatik çekim hızı"
              className="inline-flex items-center gap-0.5 rounded bg-pine-deep border border-pine-border p-0.5"
            >
              {AUTO_DRAW_SPEEDS.map((spd) => {
                const isActiveSpeed = game.autoDrawIntervalMs === spd.ms;
                return (
                  <button
                    key={spd.ms}
                    type="button"
                    disabled={isFinished}
                    onClick={() => onAutoDraw?.(game.autoDraw, spd.ms)}
                    className={`px-2 py-1 rounded-sm font-mono text-[11px] font-bold tabular-nums transition-colors cursor-pointer disabled:opacity-50 ${
                      isActiveSpeed
                        ? 'bg-paper-card text-on-paper-card'
                        : 'text-on-pine-deep hover:bg-pine-stage'
                    }`}
                  >
                    {spd.label}
                  </button>
                );
              })}
            </div>

            {/* Auto-draw / Stop toggle */}
            {game.autoDraw && !isFinished ? (
              <button
                type="button"
                onClick={() => onAutoDraw?.(false)}
                className="sketch-btn inline-flex items-center gap-1.5 bg-crimson text-on-crimson hover:bg-crimson-deep px-4 py-2 font-label text-xs sm:text-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">
                  stop_circle
                </span>
                Durdur
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onAutoDraw?.(true, game.autoDrawIntervalMs)}
                disabled={isFinished}
                className="sketch-btn inline-flex items-center gap-1.5 bg-paper-card text-on-paper-card hover:bg-pine-badge disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 font-label text-xs sm:text-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg text-pine-stage" aria-hidden="true">
                  play_arrow
                </span>
                Otomatik Çek
              </button>
            )}

            <button
              type="button"
              onClick={onDraw}
              disabled={isFinished}
              className="sketch-btn inline-flex items-center gap-1.5 bg-paper-card text-on-paper-card hover:bg-paper-card-muted disabled:opacity-50 disabled:cursor-not-allowed px-3.5 py-2 font-label text-xs sm:text-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                casino
              </span>
              Yeni Sayı Çek
            </button>
            <button
              type="button"
              onClick={onResetBag}
              className="sketch-btn inline-flex items-center gap-1.5 bg-paper-card-muted text-on-paper-card hover:bg-crimson-soft px-3 py-2 font-label text-xs sm:text-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                refresh
              </span>
              Torbayı Sıfırla
            </button>
          </div>
        </div>

        {/* Live next-ball countdown bar during auto-draw */}
        {isAutoRunning && (
          <div className="w-full h-2 rounded-full bg-pine-deep border border-pine-border overflow-hidden">
            <div
              className="h-full bg-paper-card transition-[width] duration-100 ease-linear"
              style={{ width: `${autoProgressPct}%` }}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-5 py-1">
          <div className="flex items-center gap-5">
            <div className="w-24 h-24 rounded-md bg-paper-card text-crimson-deep border-2 border-on-paper-card flex items-center justify-center shrink-0">
              <span className="font-mono text-[44px] font-bold text-crimson-deep tabular-nums leading-none">
                {game.lastDrawn !== null
                  ? String(game.lastDrawn).padStart(2, '0')
                  : '--'}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-label text-xs uppercase text-on-pine-stage">
                Önceki Sayılar
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {recentNumbers.length === 0 ? (
                  <span className="font-body text-xs text-paper-card/75">
                    Henüz başka sayı çekilmedi
                  </span>
                ) : (
                  recentNumbers.map((num) => (
                    <span
                      key={num}
                      className="inline-flex items-center justify-center w-10 h-10 rounded bg-pine-deep border border-pine-border text-on-pine-deep font-mono text-base font-bold tabular-nums"
                    >
                      {String(num).padStart(2, '0')}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Winner / Milestone Summary pills */}
          {game.claims.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {game.claims.map((claim, idx) => (
                <span
                  key={`${claim.milestone}-${claim.playerId}-${idx}`}
                  className="sketch-pill inline-flex items-center gap-1 bg-paper-card text-on-paper-card px-2.5 py-1 font-label text-xs"
                >
                  <span className="material-symbols-outlined text-sm text-crimson" aria-hidden="true">
                    emoji_events
                  </span>
                  {claim.milestone === 'cinko1'
                    ? '1. Çinko'
                    : claim.milestone === 'cinko2'
                      ? '2. Çinko'
                      : 'Tombala'}
                  : {claim.playerName}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Live Announcement Banner (Çinko / Tombala / Reset) */}
        {game.lastAnnouncement && (
          <div className="rounded bg-paper-card text-on-paper-card border-2 border-on-paper-card px-4 py-2.5 flex items-center gap-2 font-title text-sm">
            <span className="material-symbols-outlined text-xl text-crimson" aria-hidden="true">
              campaign
            </span>
            <span>{game.lastAnnouncement}</span>
          </div>
        )}

        {tombalaWinner && (
          <div className="rounded bg-crimson-soft text-on-crimson-soft border-2 border-on-paper-card px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-headline text-lg font-bold">
              <span className="material-symbols-outlined text-2xl text-crimson" aria-hidden="true">
                emoji_events
              </span>
              Kazanan: {tombalaWinner.name}! (+1000 puan)
            </div>
            <button
              type="button"
              onClick={onPlayAgain}
              className="sketch-btn bg-pine-stage text-on-pine-stage px-4 py-1.5 font-label text-xs cursor-pointer"
            >
              Yeni Tombala Başlat
            </button>
          </div>
        )}
      </section>

      {/* Main Ivory 1–90 Torba Takip Tahtası */}
      <article className="bg-paper-card text-on-paper-card rounded-md p-5 sm:p-6 flex flex-col gap-5 sketch-card">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-paper-border">
          <div className="flex flex-col gap-1">
            <span className="inline-flex items-center self-start px-2.5 py-0.5 rounded-sm bg-pine-badge text-on-pine-badge font-label text-[11px] uppercase">
              TORBA TAKİP TAHTASI (1–90)
            </span>
            <h2 className="font-headline text-2xl sm:text-3xl font-bold text-on-paper-card">
              Çekilen Sayılar
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-label text-xs text-outline">
              Toplam Çekilen:
            </span>
            <span className="inline-flex items-center justify-center min-w-[72px] h-8 px-2.5 rounded-sm bg-pine-badge text-on-pine-badge border border-paper-border font-mono text-sm font-bold tabular-nums">
              {game.drawnNumbers.length} / 90
            </span>
          </div>
        </header>

        {/* 1-90 Grid */}
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
          {Array.from({ length: 90 }, (_, i) => i + 1).map((n) => {
            const isLast = n === game.lastDrawn;
            const isDrawn = drawnSet.has(n);
            return (
              <div
                key={n}
                className={`h-10 rounded-sm border flex items-center justify-center font-mono text-sm font-bold tabular-nums transition-colors ${
                  isLast
                    ? 'bg-crimson text-on-crimson border-crimson-deep scale-[1.04]'
                    : isDrawn
                      ? 'bg-pine-badge text-on-pine-badge border-success'
                      : 'bg-paper-card-muted text-outline border-paper-border'
                }`}
              >
                {String(n).padStart(2, '0')}
              </div>
            );
          })}
        </div>

        {/* Legend & Action Footer */}
        <footer className="pt-4 border-t border-paper-border flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-sm bg-crimson" aria-hidden="true" />
              <span className="font-label text-xs text-on-paper-card-muted">
                Son çekilen
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-sm bg-pine-badge border border-success" aria-hidden="true" />
              <span className="font-label text-xs text-on-paper-card-muted">
                Çekildi
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-sm bg-paper-card-muted border border-paper-border" aria-hidden="true" />
              <span className="font-label text-xs text-outline">Torbada</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onEndGame}
              className="sketch-btn inline-flex items-center gap-1.5 bg-paper-card-muted text-on-paper-card hover:bg-paper-border/50 px-4 py-2.5 font-label text-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                arrow_back
              </span>
              Lobiye Dön
            </button>
            <button
              type="button"
              onClick={onDraw}
              disabled={isFinished}
              className="sketch-btn inline-flex items-center gap-2 bg-pine-stage text-on-pine-stage hover:bg-pine-deep disabled:opacity-50 disabled:cursor-not-allowed px-5 py-2.5 font-label text-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                casino
              </span>
              Yeni Sayı Çek
            </button>
          </div>
        </footer>
      </article>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 INTRO VIEW                                 */
/* -------------------------------------------------------------------------- */
function IntroView({
  meta,
  round,
  totalRounds,
  remainingSec,
}: {
  meta: { title: string; badge: string; icon: string; introHint: string };
  round: number;
  totalRounds: number;
  remainingSec: number | null;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-8">
      <div className="w-24 h-24 rounded-md bg-pine-stage text-on-pine-stage border-2 border-on-paper-card flex items-center justify-center">
        <span className="material-symbols-outlined text-5xl" aria-hidden="true">
          {meta.icon}
        </span>
      </div>
      <span className="mt-5 inline-flex items-center px-3.5 py-1 rounded-sm bg-crimson-soft text-on-crimson-soft border border-paper-border font-label text-xs uppercase tracking-widest">
        {round === 1 ? 'OYUN BAŞLIYOR' : `TUR ${round} / ${totalRounds}`}
      </span>
      <h3 className="mt-3 font-headline text-3xl sm:text-5xl font-bold text-on-paper-card leading-tight">
        {meta.title}
      </h3>
      <p className="mt-3 max-w-xl font-body text-base sm:text-lg text-on-paper-card-muted leading-relaxed">
        {meta.introHint}
      </p>
      {remainingSec !== null && (
        <div className="mt-7 w-20 h-20 rounded-md bg-pine-stage text-on-pine-stage border-2 border-on-paper-card flex items-center justify-center font-mono text-4xl font-bold tabular-nums">
          {remainingSec}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                TRIVIA STAGE                                */
/* -------------------------------------------------------------------------- */
function TriviaStage({
  game,
  isReveal,
}: {
  game: TriviaGameState;
  isReveal: boolean;
}) {
  const totalVotes = useMemo(
    () => Object.values(game.counts || {}).reduce((a, b) => a + b, 0),
    [game.counts]
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-paper-border pb-4">
        <div className="flex flex-col gap-1.5">
          <span className="inline-flex items-center self-start px-2.5 py-0.5 rounded-sm bg-pine-badge text-on-pine-badge font-label text-xs uppercase">
            {game.category}
          </span>
          <h3 className="font-headline text-2xl sm:text-3xl lg:text-4xl font-bold text-on-paper-card leading-snug">
            {game.question}
          </h3>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-sm bg-crimson-soft text-on-crimson-soft font-label text-xs shrink-0">
          +500–1000 PUAN
        </span>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {game.options.map((opt, idx) => {
          const isCorrect = isReveal && game.correctIndex === idx;
          const isDimmed = isReveal && game.correctIndex !== idx;
          const count = isReveal ? (game.counts?.[idx] ?? 0) : 0;
          const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;

          return (
            <div
              key={`${idx}-${opt}`}
              className={`sketch-option relative overflow-hidden p-5 flex flex-col justify-between gap-2 ${
                isCorrect
                  ? 'bg-pine-badge text-on-pine-badge border-success'
                  : 'bg-paper-card-muted text-on-paper-card-muted'
              } ${isDimmed ? 'opacity-55' : ''}`}
            >
              {isReveal && (
                <div
                  className={`pointer-events-none absolute inset-y-0 left-0 opacity-20 transition-all duration-700 ${
                    isCorrect ? 'bg-pine-stage' : 'bg-crimson'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              )}
              <div className="relative flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-base font-bold ${
                    isCorrect ? 'text-pine-deep' : 'text-crimson-deep'
                  }`}
                >
                  {isCorrect ? '✓ ' : ''}
                  {OPTION_LETTERS[idx % 4]}
                </span>
                {isReveal && (
                  <span className="font-label text-xs text-outline tabular-nums">
                    {count} oy (%{pct})
                  </span>
                )}
              </div>
              <p className="relative font-body text-base sm:text-lg text-on-paper-card leading-snug">
                {opt}
              </p>
            </div>
          );
        })}
      </div>

      {isReveal && game.correctIndex !== null && (
        <div className="rounded bg-pine-badge text-on-pine-badge border border-paper-border p-4 flex items-center gap-2.5">
          <span className="material-symbols-outlined text-2xl text-success" aria-hidden="true">
            check_circle
          </span>
          <p className="font-body text-sm sm:text-base">
            Doğru yanıt <strong>{OPTION_LETTERS[game.correctIndex]}</strong>:{' '}
            {game.options[game.correctIndex]}
          </p>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                             MOST LIKELY STAGE                              */
/* -------------------------------------------------------------------------- */
function MostLikelyStage({
  game,
  players,
  playerMap,
  isReveal,
}: {
  game: MostLikelyGameState;
  players: Player[];
  playerMap: Map<string, Player>;
  isReveal: boolean;
}) {
  const voteEntries = useMemo(() => {
    const entries = Object.entries(game.voteCounts || {}).map(
      ([pid, count]) => ({
        playerId: pid,
        player: playerMap.get(pid),
        count,
      })
    );
    entries.sort((a, b) => b.count - a.count);
    return entries;
  }, [game.voteCounts, playerMap]);

  const totalVotes = voteEntries.reduce((sum, e) => sum + e.count, 0);
  const winners = (game.winners || [])
    .map((id) => playerMap.get(id))
    .filter((p): p is Player => Boolean(p));

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="text-center max-w-3xl">
        <span className="inline-flex items-center px-3 py-0.5 rounded-sm bg-crimson-soft text-on-crimson-soft font-label text-xs uppercase border border-paper-border">
          KİM DAHA ÇOK...?
        </span>
        <h3 className="mt-3 font-headline text-3xl sm:text-4xl font-bold text-on-paper-card leading-snug">
          {game.prompt}
        </h3>
      </div>

      {!isReveal ? (
        <div className="flex flex-col items-center gap-4 py-2">
          <div className="w-28 h-28 rounded-full bg-paper-card-muted border-2 border-dashed border-crimson flex items-center justify-center font-headline text-5xl font-bold text-crimson-deep">
            ?
          </div>
          <p className="font-body text-sm text-outline">
            Misafirler telefonlarından oy veriyor...
          </p>
          {players.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 max-w-xl">
              {players.map((p) => {
                const voted = game.answeredPlayerIds.includes(p.id);
                return (
                  <span
                    key={p.id}
                    className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-label text-xs ${
                      voted
                        ? 'bg-pine-badge text-on-pine-badge border-success'
                        : 'bg-paper-card-muted text-outline border-paper-border'
                    }`}
                  >
                    <span>{p.avatar}</span>
                    <span>{p.name}</span>
                    {voted && <span>✓</span>}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="w-full max-w-2xl space-y-4">
          {winners.length > 0 && (
            <div className="rounded-md bg-pine-stage text-on-pine-stage border-2 border-on-paper-card p-5 text-center sketch-card-alt">
              <div className="inline-flex items-center gap-1 font-label text-xs uppercase tracking-wider mb-2">
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  emoji_events
                </span>
                {winners.length > 1 ? 'ZİRVE ORTAKLARI!' : 'ODANIN SEÇİMİ!'}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-4">
                {winners.map((w) => (
                  <div key={w.id} className="flex items-center gap-2.5">
                    <span
                      className="w-14 h-14 rounded-full border-2 border-on-paper-card flex items-center justify-center text-3xl"
                      style={{ backgroundColor: w.color || '#FAF7F2' }}
                    >
                      {w.avatar}
                    </span>
                    <div className="text-left">
                      <div className="font-headline text-2xl font-bold">
                        {w.name}
                      </div>
                      <div className="font-label text-xs">+400 puan</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            {voteEntries.length === 0 ? (
              <p className="text-center font-body text-sm text-outline">
                Bu turda hiç oy kullanılmadı.
              </p>
            ) : (
              voteEntries.map(({ playerId, player, count }) => {
                const pct =
                  totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                const isWinner = game.winners.includes(playerId);
                return (
                  <div
                    key={playerId}
                    className={`relative overflow-hidden rounded border px-4 py-2.5 ${
                      isWinner
                        ? 'bg-pine-badge border-success'
                        : 'bg-paper-card-muted border-paper-border'
                    }`}
                  >
                    <div
                      className={`pointer-events-none absolute inset-y-0 left-0 opacity-20 ${
                        isWinner ? 'bg-pine-stage' : 'bg-crimson'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                    <div className="relative flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xl">{player?.avatar ?? '🎉'}</span>
                        <span className="font-title text-sm text-on-paper-card truncate">
                          {player?.name ?? 'Misafir'}
                        </span>
                      </div>
                      <span className="font-mono text-xs font-bold text-on-paper-card tabular-nums">
                        {count} oy (%{pct})
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                REFLEX STAGE                                */
/* -------------------------------------------------------------------------- */
function ReflexStage({
  game,
  nowMs,
  isReveal,
}: {
  game: ReflexGameState;
  nowMs: number;
  isReveal: boolean;
}) {
  const isGreenLight = game.mode === 'green-light';
  const isGo = isGreenLight && game.goAt !== null && nowMs >= game.goAt;

  const hideAfterMs = game.hideAfterMs ?? 1500;
  const targetMs = game.targetMs ?? 5000;
  const stopwatchStart = game.goAt ?? nowMs;
  const elapsedMs = Math.max(0, nowMs - stopwatchStart);
  const stopwatchHidden =
    !isGreenLight && game.goAt !== null && elapsedMs >= hideAfterMs;

  if (isReveal) {
    return (
      <div className="flex flex-col items-center gap-5 w-full max-w-2xl mx-auto">
        <div className="text-center">
          <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-sm bg-pine-badge text-on-pine-badge font-label text-xs uppercase border border-paper-border">
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              bolt
            </span>
            {isGreenLight ? 'YEŞİL IŞIK SONUÇLARI' : 'KÖR KRONOMETRE SONUÇLARI'}
          </span>
          <h3 className="mt-2 font-headline text-3xl font-bold text-on-paper-card">
            {isGreenLight
              ? 'En Hızlı Refleksler!'
              : `Hedef: ${(targetMs / 1000).toFixed(2)} saniye`}
          </h3>
        </div>

        <div className="w-full space-y-2">
          {game.results.length === 0 ? (
            <div className="rounded border-2 border-dashed border-paper-border py-8 text-center font-body text-outline">
              Bu turda sonuç gönderen olmadı.
            </div>
          ) : (
            game.results.map((res) => {
              const isWinner = !res.falseStart && res.rank === 1;
              return (
                <div
                  key={res.playerId}
                  className={`flex items-center justify-between gap-3 rounded border-2 px-4 py-3 ${
                    res.falseStart
                      ? 'bg-crimson-soft text-on-crimson-soft border-crimson'
                      : isWinner
                        ? 'bg-pine-badge text-on-pine-badge border-success'
                        : 'bg-paper-card-muted text-on-paper-card border-paper-border'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-sm font-bold w-8 text-center">
                      {res.falseStart ? '!' : `#${res.rank}`}
                    </span>
                    <span className="text-xl">{res.avatar}</span>
                    <span className="font-title text-sm sm:text-base truncate">
                      {res.playerName}
                    </span>
                    {res.falseStart && (
                      <span className="rounded-sm bg-crimson text-on-crimson px-2 py-0.5 font-label text-[10px]">
                        ERKEN BASTI
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                    <div className="text-right">
                      <div className="text-sm font-bold">
                        {res.falseStart
                          ? '—'
                          : isGreenLight
                            ? `${Math.round(res.valueMs)} ms`
                            : `${(res.valueMs / 1000).toFixed(2)} sn`}
                      </div>
                      {!res.falseStart && !isGreenLight && (
                        <div className="text-[11px] text-outline">
                          fark: {(res.deltaMs / 1000).toFixed(2)} sn
                        </div>
                      )}
                    </div>
                    <span className="rounded-sm bg-paper-card border border-paper-border px-2 py-0.5 text-xs font-bold text-on-paper-card">
                      +{res.points}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  if (isGreenLight) {
    return (
      <div
        className={`rounded-md border-2 border-on-paper-card p-10 text-center flex flex-col items-center justify-center min-h-[280px] transition-colors ${
          isGo
            ? 'bg-pine-stage text-on-pine-stage'
            : 'bg-crimson text-on-crimson'
        }`}
      >
        <span className="material-symbols-outlined text-6xl mb-4" aria-hidden="true">
          {isGo ? 'bolt' : 'pan_tool'}
        </span>
        <h3 className="font-headline text-5xl sm:text-6xl font-bold leading-none">
          {isGo ? 'ŞİMDİ BAS!' : 'BEKLE...'}
        </h3>
        <p className="mt-3 font-body text-base">
          {isGo
            ? 'Telefonundaki yeşil düğmeye dokun!'
            : 'Yeşil ışık yanana kadar sakın basma!'}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center text-center py-6">
      <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-sm bg-pine-badge text-on-pine-badge border border-paper-border font-label text-xs uppercase">
        <span className="material-symbols-outlined text-sm" aria-hidden="true">
          timer
        </span>
        KÖR KRONOMETRE
      </span>
      <h3 className="mt-3 font-headline text-3xl sm:text-4xl font-bold text-on-paper-card">
        Tam <span className="text-crimson-deep">{(targetMs / 1000).toFixed(2)} sn</span> yakala!
      </h3>
      <div className="mt-6 w-72 sm:w-96 h-40 rounded-md bg-paper-card-muted border-2 border-on-paper-card flex flex-col items-center justify-center">
        {stopwatchHidden ? (
          <>
            <span className="font-mono text-6xl font-bold text-crimson-deep tabular-nums">
              ?.??
            </span>
            <span className="mt-1 font-label text-xs uppercase text-outline">
              İçinden saymaya devam et!
            </span>
          </>
        ) : (
          <>
            <span className="font-mono text-6xl font-bold text-pine-stage tabular-nums">
              {(elapsedMs / 1000).toFixed(2)}
            </span>
            <span className="mt-1 font-label text-xs uppercase text-outline">
              Birazdan gizlenecek...
            </span>
          </>
        )}
      </div>
      <p className="mt-4 font-body text-sm text-outline">
        {game.instruction || 'Tam 5.00 saniye dolduğunda telefonundaki düğmeye bas!'}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               DILEMMA STAGE                                */
/* -------------------------------------------------------------------------- */
function DilemmaStage({
  game,
  isReveal,
}: {
  game: DilemmaGameState;
  isReveal: boolean;
}) {
  const countsA = isReveal ? game.countsA : 0;
  const countsB = isReveal ? game.countsB : 0;
  const total = countsA + countsB;
  const pctA = total > 0 ? Math.round((countsA / total) * 100) : 50;
  const pctB = total > 0 ? 100 - pctA : 50;
  const aWins = isReveal && game.majorityChoice === 'A';
  const bWins = isReveal && game.majorityChoice === 'B';
  const isTie = isReveal && game.majorityChoice === 'tie';

  return (
    <div className="flex flex-col gap-6">
      <div className="text-center">
        <span className="inline-flex items-center px-3 py-0.5 rounded-sm bg-pine-badge text-on-pine-badge border border-paper-border font-label text-xs uppercase">
          ÇOĞUNLUĞA UYUM
        </span>
        <h3 className="mt-3 font-headline text-2xl sm:text-4xl font-bold text-on-paper-card leading-snug">
          {game.question}
        </h3>
      </div>

      <div className="relative grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        <div
          className={`sketch-option p-6 text-center flex flex-col items-center justify-center gap-2 ${
            aWins
              ? 'bg-crimson text-on-crimson'
              : 'bg-paper-card-muted text-on-paper-card'
          } ${bWins ? 'opacity-60' : ''}`}
        >
          {aWins && (
            <span className="rounded-sm bg-paper-card text-crimson-deep px-2.5 py-0.5 font-label text-[11px] uppercase border border-on-paper-card">
              ÇOĞUNLUK!
            </span>
          )}
          <span
            className={`w-10 h-10 rounded-sm flex items-center justify-center font-mono text-lg font-bold border border-on-paper-card ${
              aWins
                ? 'bg-paper-card text-crimson-deep'
                : 'bg-crimson text-on-crimson'
            }`}
          >
            A
          </span>
          <p className="font-headline text-xl sm:text-2xl font-bold leading-snug">
            {game.optionA}
          </p>
          {isReveal && (
            <div className="font-mono text-2xl font-bold tabular-nums">
              %{pctA}{' '}
              <span className="text-sm font-normal">({countsA} kişi)</span>
            </div>
          )}
        </div>

        <div
          className={`sketch-option p-6 text-center flex flex-col items-center justify-center gap-2 ${
            bWins
              ? 'bg-pine-stage text-on-pine-stage'
              : 'bg-paper-card-muted text-on-paper-card'
          } ${aWins ? 'opacity-60' : ''}`}
        >
          {bWins && (
            <span className="rounded-sm bg-paper-card text-pine-deep px-2.5 py-0.5 font-label text-[11px] uppercase border border-on-paper-card">
              ÇOĞUNLUK!
            </span>
          )}
          <span
            className={`w-10 h-10 rounded-sm flex items-center justify-center font-mono text-lg font-bold border border-on-paper-card ${
              bWins
                ? 'bg-paper-card text-pine-deep'
                : 'bg-pine-stage text-on-pine-stage'
            }`}
          >
            B
          </span>
          <p className="font-headline text-xl sm:text-2xl font-bold leading-snug">
            {game.optionB}
          </p>
          {isReveal && (
            <div className="font-mono text-2xl font-bold tabular-nums">
              %{pctB}{' '}
              <span className="text-sm font-normal">({countsB} kişi)</span>
            </div>
          )}
        </div>
      </div>

      {isReveal && (
        <div className="space-y-2">
          <div className="flex h-7 w-full overflow-hidden rounded-full border-2 border-on-paper-card bg-paper-card-muted">
            <div
              className="flex h-full items-center justify-start bg-crimson text-on-crimson pl-3 font-mono text-xs font-bold transition-all duration-700"
              style={{ width: `${pctA}%` }}
            >
              {pctA >= 14 ? `A %${pctA}` : ''}
            </div>
            <div
              className="flex h-full items-center justify-end bg-pine-stage text-on-pine-stage pr-3 font-mono text-xs font-bold transition-all duration-700"
              style={{ width: `${pctB}%` }}
            >
              {pctB >= 14 ? `%${pctB} B` : ''}
            </div>
          </div>
          {isTie && (
            <p className="text-center font-title text-sm text-crimson-deep">
              Tam eşitlik! Herkese +400 puan!
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              EMOJI GUESS STAGE                             */
/* -------------------------------------------------------------------------- */
function EmojiGuessStage({
  game,
  isReveal,
}: {
  game: EmojiGuessGameState;
  isReveal: boolean;
}) {
  const totalVotes = useMemo(
    () => Object.values(game.counts || {}).reduce((a, b) => a + b, 0),
    [game.counts]
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center text-center">
        <span className="inline-flex items-center px-3 py-0.5 rounded-sm bg-pine-badge text-on-pine-badge border border-paper-border font-label text-xs uppercase">
          {game.category}
        </span>

        <div className="mt-4 rounded-md bg-paper-card-muted border-2 border-on-paper-card px-8 py-5">
          <div className="text-6xl sm:text-7xl tracking-[0.14em] leading-none select-none">
            {game.emojis}
          </div>
        </div>

        {game.hint && (
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-sm bg-crimson-soft text-on-crimson-soft border border-paper-border px-3.5 py-1.5 font-label text-xs sm:text-sm">
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              lightbulb
            </span>
            <span>İpucu: {game.hint}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {game.options.map((opt, idx) => {
          const isCorrect = isReveal && game.correctIndex === idx;
          const isDimmed = isReveal && game.correctIndex !== idx;
          const count = isReveal ? (game.counts?.[idx] ?? 0) : 0;
          const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;

          return (
            <div
              key={`${idx}-${opt}`}
              className={`sketch-option relative overflow-hidden p-4 ${
                isCorrect
                  ? 'bg-pine-badge text-on-pine-badge border-success'
                  : 'bg-paper-card-muted text-on-paper-card'
              } ${isDimmed ? 'opacity-55' : ''}`}
            >
              {isReveal && (
                <div
                  className={`pointer-events-none absolute inset-y-0 left-0 opacity-20 ${
                    isCorrect ? 'bg-pine-stage' : 'bg-crimson'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              )}
              <div className="relative flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`font-mono text-sm font-bold ${
                      isCorrect ? 'text-pine-deep' : 'text-crimson-deep'
                    }`}
                  >
                    {isCorrect ? '✓' : OPTION_LETTERS[idx % 4]}
                  </span>
                  <span className="font-body text-base font-bold text-on-paper-card">
                    {opt}
                  </span>
                </div>
                {isReveal && (
                  <span className="font-mono text-xs font-bold text-outline tabular-nums shrink-0">
                    %{pct} ({count})
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            FINISHED PODIUM VIEW                            */
/* -------------------------------------------------------------------------- */
function FinishedPodiumView({
  players,
  gameId,
  gameTitle,
  onEndGame,
  onPlayAgain,
}: {
  players: Player[];
  gameId: GameId;
  gameTitle: string;
  onEndGame: () => void;
  onPlayAgain: (gameId: GameId) => void;
}) {
  const sorted = useMemo(() => {
    return [...players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.name.localeCompare(b.name, 'tr');
    });
  }, [players]);

  const first = sorted[0];
  const second = sorted[1];
  const third = sorted[2];

  const slots = [
    {
      player: second,
      rank: 2,
      height: 'h-28 sm:h-32',
      bg: 'bg-paper-card-muted text-on-paper-card',
    },
    {
      player: first,
      rank: 1,
      height: 'h-40 sm:h-44',
      bg: 'bg-pine-stage text-on-pine-stage',
    },
    {
      player: third,
      rank: 3,
      height: 'h-24 sm:h-28',
      bg: 'bg-crimson-soft text-on-crimson-soft',
    },
  ];

  return (
    <div className="flex flex-col items-center justify-center text-center py-4">
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-sm bg-pine-badge text-on-pine-badge border border-paper-border font-label text-xs uppercase">
        <span className="material-symbols-outlined text-base" aria-hidden="true">
          emoji_events
        </span>
        {gameTitle} Bitti!
      </span>
      <h3 className="mt-3 font-headline text-3xl sm:text-5xl font-bold text-crimson-deep">
        Podyum Zamanı!
      </h3>

      {sorted.length > 0 && (
        <div className="mt-7 flex items-end justify-center gap-3 sm:gap-5 w-full max-w-xl">
          {slots.map((slot) => {
            if (!slot.player) return <div key={slot.rank} className="w-28" />;
            const p = slot.player;
            return (
              <div
                key={p.id}
                className="flex flex-col items-center w-28 sm:w-36"
              >
                <span
                  className={`rounded-full border-2 border-on-paper-card flex items-center justify-center mb-1.5 ${
                    slot.rank === 1 ? 'w-16 h-16 text-4xl' : 'w-12 h-12 text-2xl'
                  }`}
                  style={{ backgroundColor: p.color || '#FAF7F2' }}
                >
                  {p.avatar}
                </span>
                <span className="font-title text-sm text-on-paper-card truncate max-w-full">
                  {p.name}
                </span>
                <span className="font-mono text-xs font-bold text-pine-deep tabular-nums mb-2">
                  {p.score.toLocaleString('tr-TR')} p
                </span>
                <div
                  className={`w-full rounded-t-md border-2 border-b-0 border-on-paper-card flex items-start justify-center pt-3 font-mono text-3xl font-bold ${slot.height} ${slot.bg}`}
                >
                  {slot.rank}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => onPlayAgain(gameId)}
          className="sketch-btn inline-flex items-center gap-2 bg-pine-stage text-on-pine-stage hover:bg-pine-deep px-6 py-3 font-label text-sm cursor-pointer"
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">
            refresh
          </span>
          Tekrar Oyna
        </button>
        <button
          type="button"
          onClick={onEndGame}
          className="sketch-btn inline-flex items-center gap-2 bg-paper-card-muted text-on-paper-card hover:bg-paper-border/50 px-6 py-3 font-label text-sm cursor-pointer"
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">
            arrow_back
          </span>
          Lobiye Dön
        </button>
      </div>
    </div>
  );
}

export default HostGameStage;
