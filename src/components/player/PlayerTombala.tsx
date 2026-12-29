import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import type {
  GameActionPayload,
  Player,
  TombalaCardColor,
  TombalaGameState,
  TombalaMilestone,
} from '@shared/types';
import { playDing, playFanfare, playPop, playWrong } from '@/lib/sound';
import { triggerHaptic } from './session';

type SubmitCallback = (res: { ok: boolean; error?: string }) => void;

interface PlayerTombalaProps {
  state: TombalaGameState;
  players: Player[];
  playerId: string;
  onSubmit: (action: GameActionPayload, callback?: SubmitCallback) => void;
}

const CARD_COLOR_BADGE: Record<
  TombalaCardColor,
  { label: string; dotHex: string; badgeClass: string; borderClass: string }
> = {
  kizil: {
    label: 'KIZIL KART',
    dotHex: '#D4423E',
    badgeClass: 'bg-crimson-soft text-on-crimson-soft border-crimson',
    borderClass: 'border-crimson',
  },
  cam: {
    label: 'ÇAM KART',
    dotHex: '#00873E',
    badgeClass: 'bg-pine-badge text-on-pine-badge border-success',
    borderClass: 'border-success',
  },
  fildisi: {
    label: 'FİLDİŞİ KART',
    dotHex: '#FAF7F2',
    badgeClass: 'bg-paper-card-muted text-on-paper-card border-paper-border',
    borderClass: 'border-paper-border',
  },
};

export function PlayerTombala({
  state,
  players,
  playerId,
  onSubmit,
}: PlayerTombalaProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selecting, setSelecting] = useState(false);
  const [selectError, setSelectError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [busyNumber, setBusyNumber] = useState<number | null>(null);
  const lastClaimCountRef = useRef<number>(state.claims.length);

  const card = state.cards[playerId] ?? null;
  const choices = state.cardChoices?.[playerId] ?? [];
  const choicesSignature = useMemo(
    () => choices.map((c) => c.rows.flat().join(',')).join('|'),
    [choices]
  );

  const markedList = state.markedNumbers[playerId] ?? [];
  const markedSet = useMemo(() => new Set(markedList), [markedList]);
  const drawnSet = useMemo(
    () => new Set(state.drawnNumbers),
    [state.drawnNumbers]
  );

  // Reset picker index & stale errors when new choices arrive (e.g. bag reset)
  useEffect(() => {
    setSelectedIndex(0);
    setSelecting(false);
    setSelectError(null);
  }, [choicesSignature]);

  // Celebrate when someone wins a milestone
  useEffect(() => {
    if (state.claims.length > lastClaimCountRef.current) {
      const latest = state.claims[state.claims.length - 1];
      if (latest.milestone === 'tombala') {
        playFanfare();
        triggerHaptic([50, 60, 50, 60, 100]);
      } else {
        playDing();
        triggerHaptic([30, 40, 30]);
      }
    }
    lastClaimCountRef.current = state.claims.length;
  }, [state.claims]);

  // Clear stale feedback when bag resets
  useEffect(() => {
    if (state.drawnNumbers.length === 0) {
      setFeedback(null);
    }
  }, [state.drawnNumbers.length]);

  const handleSelectCard = (index: number) => {
    if (selecting || choices.length === 0) return;
    setSelecting(true);
    setSelectError(null);

    onSubmit({ gameId: 'tombala', op: 'select-card', cardIndex: index }, (res) => {
      setSelecting(false);
      if (res.ok) {
        playDing();
        triggerHaptic(30);
      } else {
        playWrong();
        triggerHaptic([40, 30, 40]);
        setSelectError(res.error || 'Kart seçilemedi, lütfen tekrar dene.');
      }
    });
  };

  const handleToggleNumber = (num: number) => {
    if (state.phase !== 'playing') return;
    if (busyNumber === num) return;

    setBusyNumber(num);
    onSubmit({ gameId: 'tombala', op: 'toggle-mark', number: num }, (res) => {
      setBusyNumber(null);
      if (res.ok) {
        playPop();
        triggerHaptic(16);
        setFeedback((prev) => (prev?.type === 'error' ? null : prev));
      } else {
        playWrong();
        triggerHaptic([40, 30, 40]);
        setFeedback({
          type: 'error',
          text: res.error || `${num} henüz torbadan çekilmedi!`,
        });
      }
    });
  };

  const handleClaim = (milestone: TombalaMilestone) => {
    if (state.phase !== 'playing') return;

    onSubmit({ gameId: 'tombala', op: 'claim', milestone }, (res) => {
      if (res.ok) {
        const label =
          milestone === 'cinko1'
            ? '1. Çinko (+300 puan)!'
            : milestone === 'cinko2'
              ? '2. Çinko (+500 puan)!'
              : 'TOMBALA (+1000 puan)!';
        setFeedback({
          type: 'success',
          text: `Tebrikler! ${label} TV ekranına gönderildi.`,
        });
        if (milestone === 'tombala') {
          playFanfare();
          triggerHaptic([60, 70, 60, 70, 120]);
        } else {
          playDing();
          triggerHaptic([35, 50, 35]);
        }
      } else {
        playWrong();
        triggerHaptic(60);
        setFeedback({
          type: 'error',
          text: res.error || 'Bu ödül henüz geçerli değil.',
        });
      }
    });
  };

  const getWinnerName = (winnerId: string | null): string | null => {
    if (!winnerId) return null;
    const fromClaims = state.claims.find((c) => c.playerId === winnerId);
    if (fromClaims) return fromClaims.playerName;
    return players.find((p) => p.id === winnerId)?.name ?? 'Kazanan';
  };

  const connectedPlayers = players.filter((p) => p.connected);
  const readyPool = connectedPlayers.length > 0 ? connectedPlayers : players;
  const readyCount = readyPool.filter((p) => Boolean(state.cards[p.id])).length;
  const totalPool = readyPool.length;
  const lastDrawnLabel =
    state.lastDrawn !== null ? String(state.lastDrawn).padStart(2, '0') : '--';

  // STATE 1: Guest hasn't chosen a card yet — 5-Card Picker
  if (!card && choices.length > 0) {
    const safeIndex = Math.min(selectedIndex, choices.length - 1);
    const previewCard = choices[safeIndex];
    const previewTheme =
      CARD_COLOR_BADGE[previewCard.color] ?? CARD_COLOR_BADGE.kizil;
    const previewNo = String(previewCard.cardNumber).padStart(2, '0');

    return (
      <div className="flex flex-col gap-3">
        {state.phase === 'playing' && (
          <div className="bg-pine-stage text-on-pine-stage sketch-pill px-3.5 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="material-symbols-outlined text-[18px] shrink-0"
                aria-hidden="true"
              >
                bolt
              </span>
              <span className="font-label text-xs font-bold truncate">
                Oyun başladı — hemen kartını seç!
              </span>
            </div>
            {state.lastDrawn !== null && (
              <span className="font-mono text-xs font-bold tabular-nums bg-pine-deep px-2 py-0.5 rounded-sm shrink-0">
                SON {lastDrawnLabel}
              </span>
            )}
          </div>
        )}

        <section
          className="bg-paper-card text-on-paper-card sketch-card px-2.5 sm:px-4 py-4 flex flex-col gap-3.5"
          aria-label="5 Karttan Birini Seç"
        >
          {/* Header */}
          <header className="flex flex-col gap-1 px-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-sm bg-pine-badge text-on-pine-badge font-label text-[11px] font-bold uppercase tracking-wide">
                KART SEÇİMİ
              </span>
              <span className="font-mono text-[11px] font-bold text-outline tabular-nums">
                {readyCount}/{totalPool} hazır
              </span>
            </div>
            <h2 className="font-headline text-2xl font-bold text-on-paper-card leading-tight">
              5 Karttan Birini Seç!
            </h2>
            <p className="text-xs text-on-paper-card-muted">
              Kartlara göz at, şanslı tombala kartını seç.
            </p>
          </header>

          {/* 5 Card Selector Pills */}
          <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="Tombala Kart Seçenekleri">
            {choices.map((c, idx) => {
              const active = idx === safeIndex;
              const swatch = CARD_COLOR_BADGE[c.color] ?? CARD_COLOR_BADGE.kizil;
              return (
                <button
                  key={`${c.cardNumber}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedIndex(idx);
                    setSelectError(null);
                    playPop();
                    triggerHaptic(10);
                  }}
                  className={[
                    'min-h-[48px] px-1 py-1.5 rounded-lg flex flex-col items-center justify-center gap-1 transition touch-manipulation cursor-pointer select-none',
                    active
                      ? 'bg-crimson text-on-crimson border-2 border-crimson-deep sketch-pill'
                      : 'bg-paper-card-muted text-on-paper-card border border-paper-border hover:bg-paper-card',
                  ].join(' ')}
                >
                  <span className="font-mono font-bold text-xs tabular-nums leading-none">
                    #{c.cardNumber}
                  </span>
                  <span
                    className="w-3 h-3 rounded-full border border-on-paper-card"
                    style={{ backgroundColor: swatch.dotHex }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          {/* Card Navigation & Badge Bar */}
          <div className="flex items-center justify-between gap-2 px-0.5">
            <button
              type="button"
              onClick={() => {
                setSelectedIndex((prev) =>
                  prev <= 0 ? choices.length - 1 : prev - 1
                );
                setSelectError(null);
                playPop();
                triggerHaptic(10);
              }}
              aria-label="Önceki kart"
              className="w-10 h-10 bg-paper-card-muted text-on-paper-card sketch-btn flex items-center justify-center shrink-0 touch-manipulation cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                chevron_left
              </span>
            </button>

            <span
              className={[
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border font-label text-xs font-bold uppercase tracking-wide',
                previewTheme.badgeClass,
              ].join(' ')}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-on-paper-card"
                style={{ backgroundColor: previewTheme.dotHex }}
                aria-hidden="true"
              />
              {previewTheme.label} #{previewNo}
            </span>

            <button
              type="button"
              onClick={() => {
                setSelectedIndex((prev) => (prev + 1) % choices.length);
                setSelectError(null);
                playPop();
                triggerHaptic(10);
              }}
              aria-label="Sonraki kart"
              className="w-10 h-10 bg-paper-card-muted text-on-paper-card sketch-btn flex items-center justify-center shrink-0 touch-manipulation cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                chevron_right
              </span>
            </button>
          </div>

          {/* Full-size 3x9 Preview Grid */}
          <div
            className={[
              'grid grid-cols-9 gap-1 p-1.5 rounded bg-paper-card-muted/70 border-2',
              previewTheme.borderClass,
            ].join(' ')}
            aria-label={`Önizleme: ${previewTheme.label} #${previewNo}`}
          >
            {previewCard.rows.map((row, rowIdx) => (
              <Fragment key={rowIdx}>
                {row.map((num, colIdx) =>
                  num === 0 ? (
                    <div
                      key={`${rowIdx}-${colIdx}`}
                      aria-hidden="true"
                      className="h-11 sm:h-12 rounded-sm bg-paper-card-muted border border-paper-border"
                    />
                  ) : (
                    <div
                      key={`${rowIdx}-${colIdx}`}
                      className="h-11 sm:h-12 min-w-0 rounded-sm bg-paper-card text-on-paper-card border border-paper-border flex items-center justify-center font-mono font-bold text-[13px] sm:text-base tabular-nums select-none"
                    >
                      {num}
                    </div>
                  )
                )}
              </Fragment>
            ))}
          </div>

          {/* Inline Selection Error */}
          {selectError && (
            <div
              role="alert"
              className="rounded-lg p-3 bg-crimson-soft text-on-crimson-soft border-2 border-crimson text-xs sm:text-sm font-body"
            >
              {selectError}
            </div>
          )}

          {/* Confirm Button */}
          <button
            type="button"
            disabled={selecting}
            onClick={() => handleSelectCard(safeIndex)}
            className="w-full min-h-[54px] px-4 py-3 bg-pine-stage text-on-pine-stage hover:bg-pine-deep disabled:opacity-70 font-label text-base font-bold flex items-center justify-center gap-2 sketch-btn touch-manipulation cursor-pointer"
          >
            <span
              className="material-symbols-outlined text-[22px]"
              aria-hidden="true"
            >
              {selecting ? 'progress_activity' : 'check_circle'}
            </span>
            <span>
              {selecting
                ? 'Kart kilitleniyor...'
                : `Bu Kartı Seç! (#${previewNo})`}
            </span>
          </button>
        </section>
      </div>
    );
  }

  // Fallback loading state when neither card nor choices exist
  if (!card) {
    return (
      <div className="bg-paper-card text-on-paper-card sketch-card p-6 text-center space-y-2">
        <span
          className="material-symbols-outlined text-[40px] text-pine-stage"
          aria-hidden="true"
        >
          grid_on
        </span>
        <h2 className="font-headline text-xl font-bold">
          Tombala kartların hazırlanıyor...
        </h2>
        <p className="text-xs text-outline">
          Birkaç saniye içinde 5 kart seçeneğin burada açılacak.
        </p>
      </div>
    );
  }

  const cardTheme = CARD_COLOR_BADGE[card.color] ?? CARD_COLOR_BADGE.kizil;
  const formattedCardNo = String(card.cardNumber).padStart(2, '0');

  // STATE 2: Guest has chosen a card, still waiting in phase === 'intro'
  if (state.phase === 'intro') {
    return (
      <div className="flex flex-col gap-3.5">
        <div className="bg-pine-stage text-on-pine-stage sketch-card-alt p-4 flex items-center gap-3">
          <span
            className="material-symbols-outlined text-[28px] shrink-0"
            aria-hidden="true"
          >
            hourglass_top
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-headline text-base font-bold leading-snug">
              Kartın seçildi! Diğer misafirler bekleniyor...
            </div>
            <div className="font-mono text-xs tabular-nums opacity-95 mt-0.5">
              {readyCount} / {totalPool} hazır
            </div>
          </div>
        </div>

        <article className="bg-paper-card text-on-paper-card rounded-md px-2.5 sm:px-4 py-4 flex flex-col gap-3 sketch-card sketch-tilt-right">
          <header className="flex items-center justify-between gap-2 px-0.5">
            <span
              className={[
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border font-label text-[11px] font-bold uppercase tracking-wide shrink-0',
                cardTheme.badgeClass,
              ].join(' ')}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-on-paper-card"
                style={{ backgroundColor: cardTheme.dotHex }}
                aria-hidden="true"
              />
              {cardTheme.label} #{formattedCardNo}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-pine-badge text-on-pine-badge border border-success font-label text-[11px] font-bold">
              <span
                className="material-symbols-outlined text-[14px]"
                aria-hidden="true"
              >
                check_circle
              </span>
              Hazır
            </span>
          </header>

          <div
            className={[
              'grid grid-cols-9 gap-1 p-1.5 rounded bg-paper-card-muted/70 border-2',
              cardTheme.borderClass,
            ].join(' ')}
            aria-label="Seçtiğin 3x9 Tombala Kartı"
          >
            {card.rows.map((row, rowIdx) => (
              <Fragment key={rowIdx}>
                {row.map((num, colIdx) =>
                  num === 0 ? (
                    <div
                      key={`${rowIdx}-${colIdx}`}
                      aria-hidden="true"
                      className="h-11 sm:h-12 rounded-sm bg-paper-card-muted border border-paper-border"
                    />
                  ) : (
                    <div
                      key={`${rowIdx}-${colIdx}`}
                      className="h-11 sm:h-12 min-w-0 rounded-sm bg-paper-card text-on-paper-card border border-paper-border flex items-center justify-center font-mono font-bold text-[13px] sm:text-base tabular-nums select-none opacity-95"
                    >
                      {num}
                    </div>
                  )
                )}
              </Fragment>
            ))}
          </div>

          <p className="text-[11px] text-on-paper-card-muted px-0.5">
            Herkes kartını seçtiğinde veya Host başlattığında sayılar çekilecek.
          </p>
        </article>
      </div>
    );
  }

  // STATE 3: Active Playing / Finished Tombala Card + Ödül Bildir (Stitch Screen 4)
  const cinko1Winner = getWinnerName(state.cinko1WinnerId);
  const cinko2Winner = getWinnerName(state.cinko2WinnerId);
  const tombalaWinner = getWinnerName(state.tombalaWinnerId);

  return (
    <div className="flex flex-col gap-3.5">
      {/* Live TV Announcement Banner */}
      {state.lastAnnouncement && (
        <div className="bg-pine-stage text-on-pine-stage sketch-card-alt px-4 py-2.5 flex items-center gap-2">
          <span
            className="material-symbols-outlined text-[20px] shrink-0"
            aria-hidden="true"
          >
            campaign
          </span>
          <p className="font-title text-xs sm:text-sm font-bold leading-snug">
            {state.lastAnnouncement}
          </p>
        </div>
      )}

      {/* Tombala 3x9 Card */}
      <article className="bg-paper-card text-on-paper-card rounded-md px-2.5 sm:px-4 py-4 flex flex-col gap-3 sketch-card-alt sketch-tilt-right">
        <header className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={[
                'inline-flex items-center px-2 py-1 rounded-sm border font-label text-[11px] font-bold uppercase tracking-wide shrink-0',
                cardTheme.badgeClass,
              ].join(' ')}
            >
              {cardTheme.label} #{formattedCardNo}
            </span>
            <span className="font-mono text-sm font-bold text-on-paper-card tabular-nums shrink-0">
              {markedList.length} / 15
            </span>
          </div>

          {/* Last Drawn Number Pill */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-pine-stage text-on-pine-stage sketch-pill shrink-0">
            <span className="font-label text-[10px] font-bold uppercase">
              SON
            </span>
            <span className="font-mono text-lg font-bold tabular-nums leading-none">
              {lastDrawnLabel}
            </span>
          </div>
        </header>

        {/* 3x9 Turkish Tombala Grid */}
        <div
          className={[
            'grid grid-cols-9 gap-1 p-1.5 rounded bg-paper-card-muted/70 border-2',
            cardTheme.borderClass,
          ].join(' ')}
          aria-label="3x9 Tombala Kartı"
        >
          {card.rows.map((row, rowIdx) => (
            <Fragment key={rowIdx}>
              {row.map((num, colIdx) => {
                if (num === 0) {
                  return (
                    <div
                      key={`${rowIdx}-${colIdx}`}
                      aria-hidden="true"
                      className="h-11 sm:h-12 rounded-sm bg-paper-card-muted border border-paper-border"
                    />
                  );
                }

                const isMarked = markedSet.has(num);
                const isDrawn = drawnSet.has(num);

                return (
                  <button
                    key={`${rowIdx}-${colIdx}`}
                    type="button"
                    disabled={state.phase === 'finished'}
                    onClick={() => handleToggleNumber(num)}
                    aria-pressed={isMarked}
                    aria-label={
                      isMarked
                        ? `${num} işaretli`
                        : isDrawn
                          ? `${num} çekildi, işaretlemek için dokun`
                          : `${num}`
                    }
                    className={[
                      'h-11 sm:h-12 min-w-0 rounded-sm flex items-center justify-center font-mono font-bold text-[13px] sm:text-base tabular-nums transition-colors touch-manipulation select-none cursor-pointer active:scale-95',
                      isMarked
                        ? 'bg-crimson text-on-crimson border-2 border-crimson-deep'
                        : isDrawn
                          ? 'bg-paper-card text-on-paper-card border-2 border-success ring-1 ring-success/60'
                          : 'bg-paper-card text-on-paper-card border border-paper-border hover:bg-paper-card-muted',
                    ].join(' ')}
                  >
                    {num}
                  </button>
                );
              })}
            </Fragment>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-on-paper-card-muted px-0.5">
          <span>TV&apos;de çekilen sayılara dokunarak işaretle.</span>
          <span className="font-mono font-bold text-pine-deep shrink-0 tabular-nums">
            Torba: {state.drawnNumbers.length}/90
          </span>
        </div>
      </article>

      {/* Milestone Claim Actions */}
      <section
        className="bg-paper-card text-on-paper-card sketch-card p-4 flex flex-col gap-3"
        aria-label="Çinko ve Tombala Bildirimi"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-title text-base font-bold text-on-paper-card">
            Ödül Bildir
          </h2>
          <span className="font-label text-[11px] text-outline">
            Satırları tamamla
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={Boolean(cinko1Winner) || state.phase === 'finished'}
            onClick={() => handleClaim('cinko1')}
            className={[
              'min-h-[48px] px-2.5 py-2 rounded-lg border-2 font-label text-xs sm:text-sm font-bold flex flex-col items-center justify-center gap-0.5 transition touch-manipulation',
              cinko1Winner
                ? 'bg-paper-card-muted text-outline border-paper-border cursor-default'
                : 'bg-pine-badge text-on-pine-badge border-success sketch-btn cursor-pointer active:scale-95',
            ].join(' ')}
          >
            <span className="inline-flex items-center gap-1">
              <span
                className="material-symbols-outlined text-[16px]"
                aria-hidden="true"
              >
                check_circle
              </span>
              1. Çinko
            </span>
            <span className="text-[10px] font-mono tabular-nums opacity-85 truncate max-w-full">
              {cinko1Winner ? `✓ ${cinko1Winner}` : '+300 puan'}
            </span>
          </button>

          <button
            type="button"
            disabled={Boolean(cinko2Winner) || state.phase === 'finished'}
            onClick={() => handleClaim('cinko2')}
            className={[
              'min-h-[48px] px-2.5 py-2 rounded-lg border-2 font-label text-xs sm:text-sm font-bold flex flex-col items-center justify-center gap-0.5 transition touch-manipulation',
              cinko2Winner
                ? 'bg-paper-card-muted text-outline border-paper-border cursor-default'
                : 'bg-pine-badge text-on-pine-badge border-success sketch-btn cursor-pointer active:scale-95',
            ].join(' ')}
          >
            <span className="inline-flex items-center gap-1">
              <span
                className="material-symbols-outlined text-[16px]"
                aria-hidden="true"
              >
                check_circle
              </span>
              2. Çinko
            </span>
            <span className="text-[10px] font-mono tabular-nums opacity-85 truncate max-w-full">
              {cinko2Winner ? `✓ ${cinko2Winner}` : '+500 puan'}
            </span>
          </button>
        </div>

        <button
          type="button"
          disabled={Boolean(tombalaWinner) || state.phase === 'finished'}
          onClick={() => handleClaim('tombala')}
          className={[
            'w-full min-h-[54px] px-4 py-3 font-label text-base font-bold flex items-center justify-center gap-2 transition touch-manipulation',
            tombalaWinner
              ? 'rounded-lg bg-crimson-soft text-on-crimson-soft border-2 border-crimson cursor-default'
              : 'bg-pine-stage text-on-pine-stage hover:bg-pine-deep sketch-btn cursor-pointer',
          ].join(' ')}
        >
          <span
            className="material-symbols-outlined text-[22px]"
            aria-hidden="true"
          >
            emoji_events
          </span>
          <span>
            {tombalaWinner
              ? `Tombala: ${tombalaWinner}!`
              : 'Tombala! (+1000 puan)'}
          </span>
        </button>

        {/* Inline Feedback */}
        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={[
              'rounded-lg p-3 border-2 text-xs sm:text-sm font-body leading-snug',
              feedback.type === 'success'
                ? 'bg-pine-badge text-on-pine-badge border-success'
                : 'bg-crimson-soft text-on-crimson-soft border-crimson',
            ].join(' ')}
          >
            {feedback.text}
          </div>
        )}
      </section>
    </div>
  );
}

export default PlayerTombala;
