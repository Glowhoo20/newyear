import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  PLAYER_AVATARS,
  TOMBALA_CARD_COLORS,
} from '@shared/types';
import { socket } from '@/lib/socket';
import { playDing, playPop } from '@/lib/sound';
import { PlayerSnowflakes } from '@/components/player/PlayerSnowflakes';
import {
  loadPlayerSession,
  normalizeRoomCode,
  savePlayerSession,
  triggerHaptic,
} from '@/components/player/session';

const VALID_CARD_HEXES: readonly string[] = TOMBALA_CARD_COLORS.map((c) => c.hex);

export function JoinPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const existing = loadPlayerSession();
  const queryRoom = normalizeRoomCode(searchParams.get('room') ?? '');

  const [roomCode, setRoomCode] = useState<string>(
    queryRoom || existing?.roomCode || ''
  );
  const [name, setName] = useState<string>(existing?.name ?? '');
  const [avatar, setAvatar] = useState<string>(
    existing?.avatar &&
      (PLAYER_AVATARS as readonly string[]).includes(existing.avatar)
      ? existing.avatar
      : PLAYER_AVATARS[0]
  );
  const [color, setColor] = useState<string>(
    existing?.color && VALID_CARD_HEXES.includes(existing.color)
      ? existing.color
      : TOMBALA_CARD_COLORS[0].hex
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [connected, setConnected] = useState<boolean>(socket.connected);

  useEffect(() => {
    const paramRoom = normalizeRoomCode(searchParams.get('room') ?? '');
    if (paramRoom) {
      setRoomCode(paramRoom);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!socket.connected) {
      socket.connect();
    }
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    setConnected(socket.connected);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalizedCode = normalizeRoomCode(roomCode);
    const trimmedName = name.trim();

    if (normalizedCode.length !== 4) {
      setError('Lütfen 4 haneli geçerli bir oda kodu gir.');
      triggerHaptic(50);
      return;
    }

    if (trimmedName.length < 1) {
      setError('Masaya katılmak için adını yazmalısın.');
      triggerHaptic(50);
      return;
    }

    if (!socket.connected) {
      socket.connect();
      setError(
        'Sunucuyla bağlantı kurulamadı. Lütfen birkaç saniye sonra tekrar dene.'
      );
      triggerHaptic(50);
      return;
    }

    setSubmitting(true);

    const storedSession = loadPlayerSession();
    const reusablePlayerId =
      storedSession && storedSession.roomCode === normalizedCode
        ? storedSession.playerId
        : undefined;

    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        setSubmitting(false);
        setError('Bağlantı zaman aşımına uğradı. Lütfen tekrar dene.');
      }
    }, 6500);

    socket.emit(
      'player:join-room',
      {
        roomCode: normalizedCode,
        playerId: reusablePlayerId,
        name: trimmedName,
        avatar,
        color,
      },
      (res) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        setSubmitting(false);

        if (!res.ok || !res.playerId || !res.roomCode) {
          setError(res.error || 'Odaya katılınamadı. Oda kodunu kontrol et.');
          triggerHaptic(60);
          return;
        }

        savePlayerSession({
          playerId: res.playerId,
          roomCode: res.roomCode,
          name: trimmedName,
          avatar,
          color,
        });

        playDing();
        triggerHaptic([20, 40, 20]);
        navigate('/play', { replace: true });
      }
    );
  };

  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden bg-crimson text-on-crimson font-body relative flex flex-col">
      <PlayerSnowflakes />

      <main className="relative z-10 min-h-[100dvh] w-full max-w-md mx-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-5">
        {/* Top Utility Row */}
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1 bg-paper-card text-on-paper-card px-3 py-1.5 font-label text-xs font-bold sketch-btn touch-manipulation"
          >
            <span
              className="material-symbols-outlined text-[16px]"
              aria-hidden="true"
            >
              arrow_back
            </span>
            Ana Sayfa
          </Link>

          <span
            className={[
              'inline-flex items-center gap-1.5 px-2.5 py-1.5 font-label text-[11px] font-bold sketch-pill',
              connected
                ? 'bg-pine-stage text-on-pine-stage'
                : 'bg-crimson-deep text-on-crimson-deep',
            ].join(' ')}
          >
            <span
              className={[
                'w-2 h-2 rounded-full',
                connected ? 'bg-paper-card' : 'bg-crimson-soft animate-pulse',
              ].join(' ')}
              aria-hidden="true"
            />
            {connected ? 'Bağlı' : 'Bağlanıyor...'}
          </span>
        </div>

        {/* Brand Header */}
        <header className="flex flex-col items-center text-center gap-2">
          <div className="w-12 h-12 rounded-lg bg-pine-stage text-on-pine-stage border-2 border-on-paper-card shadow-[3px_3px_0px_#161D19] flex items-center justify-center">
            <span
              className="material-symbols-outlined text-[28px]"
              aria-hidden="true"
            >
              celebration
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <h1 className="font-headline text-3xl font-bold text-on-crimson leading-tight">
              Kış Gecesi
            </h1>
            <p className="font-body text-sm text-on-crimson/95">
              Yılbaşı Parti Oyunlarına Katıl
            </p>
          </div>
        </header>

        {/* Join Form Card */}
        <article className="bg-paper-card text-on-paper-card rounded-md p-5 sm:p-6 flex flex-col gap-4 sketch-card">
          <header className="flex flex-col gap-1.5 border-b border-paper-border pb-3.5">
            <span className="inline-flex items-center self-start px-2.5 py-1 rounded-sm bg-pine-badge text-on-pine-badge font-label text-[11px] font-bold uppercase tracking-wide">
              MİSAFİR GİRİŞİ
            </span>
            <h2 className="font-headline text-2xl font-bold text-on-paper-card leading-tight">
              Masadaki Yerini Al
            </h2>
          </header>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            {/* Room Code */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="input-room"
                className="font-label text-sm font-bold text-on-paper-card"
              >
                Oda Kodu
              </label>
              <input
                id="input-room"
                type="text"
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={4}
                value={roomCode}
                onChange={(e) => {
                  setRoomCode(normalizeRoomCode(e.target.value));
                  if (error) setError(null);
                }}
                placeholder="ABCD"
                className="w-full min-h-[52px] rounded-lg bg-paper-card-muted border-2 border-paper-border px-4 py-2 font-mono text-xl font-bold text-on-paper-card placeholder:text-outline/60 uppercase tracking-[0.25em] focus:border-crimson focus:outline-none tabular-nums"
              />
            </div>

            {/* Player Name */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="input-name"
                  className="font-label text-sm font-bold text-on-paper-card"
                >
                  Adın
                </label>
                <span className="font-mono text-[11px] text-outline tabular-nums">
                  {name.length}/18
                </span>
              </div>
              <input
                id="input-name"
                type="text"
                maxLength={18}
                autoComplete="nickname"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Örn. Defne"
                className="w-full min-h-[52px] rounded-lg bg-paper-card-muted border-2 border-paper-border px-4 py-2 font-body text-base text-on-paper-card placeholder:text-outline/60 focus:border-crimson focus:outline-none"
              />
            </div>

            {/* Tombala Card Color Selection */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-sm font-bold text-on-paper-card">
                Kart Rengin
              </span>
              <div className="grid grid-cols-3 gap-2">
                {TOMBALA_CARD_COLORS.map((swatch) => {
                  const active = color === swatch.hex;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() => {
                        setColor(swatch.hex);
                        playPop();
                        triggerHaptic(10);
                      }}
                      aria-pressed={active}
                      className={[
                        'min-h-[58px] rounded-lg p-2 border-2 flex flex-col items-center justify-center gap-1 transition-colors touch-manipulation cursor-pointer',
                        active
                          ? 'border-crimson bg-crimson-soft text-on-crimson-soft shadow-[2px_2px_0px_#161D19]'
                          : 'border-paper-border bg-paper-card-muted text-on-paper-card-muted hover:bg-paper-card',
                      ].join(' ')}
                    >
                      <span
                        className="w-5 h-5 rounded-full border-2 border-on-paper-card"
                        style={{ backgroundColor: swatch.hex }}
                        aria-hidden="true"
                      />
                      <span className="font-label text-xs font-bold">
                        {swatch.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact 6x2 Avatar Picker */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-sm font-bold text-on-paper-card">
                Avatar Seç
              </span>
              <div className="grid grid-cols-6 gap-1.5">
                {PLAYER_AVATARS.map((emoji) => {
                  const active = avatar === emoji;
                  return (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        setAvatar(emoji);
                        playPop();
                        triggerHaptic(10);
                      }}
                      aria-label={`Avatar ${emoji}`}
                      aria-pressed={active}
                      className={[
                        'h-12 min-w-0 rounded-lg border-2 text-xl flex items-center justify-center transition-colors touch-manipulation cursor-pointer active:scale-95',
                        active
                          ? 'border-crimson bg-crimson-soft shadow-[2px_2px_0px_#161D19]'
                          : 'border-paper-border bg-paper-card-muted hover:bg-paper-card',
                      ].join(' ')}
                    >
                      {emoji}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Inline Error Banner */}
            {error && (
              <div
                role="alert"
                className="rounded-lg p-3 bg-crimson-soft text-on-crimson-soft border-2 border-crimson flex items-start gap-2 text-xs sm:text-sm"
              >
                <span
                  className="material-symbols-outlined text-[18px] text-crimson shrink-0 mt-0.5"
                  aria-hidden="true"
                >
                  error
                </span>
                <span>{error}</span>
              </div>
            )}

            {/* Primary Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 px-5 py-3 bg-pine-stage text-on-pine-stage hover:bg-pine-deep disabled:opacity-70 font-label text-base font-bold sketch-btn touch-manipulation cursor-pointer"
            >
              {submitting ? (
                <>
                  <span
                    className="material-symbols-outlined text-[20px] animate-spin"
                    aria-hidden="true"
                  >
                    progress_activity
                  </span>
                  <span>Bağlanılıyor...</span>
                </>
              ) : (
                <>
                  <span>Masaya Katıl</span>
                  <span
                    className="material-symbols-outlined text-[20px]"
                    aria-hidden="true"
                  >
                    arrow_forward
                  </span>
                </>
              )}
            </button>
          </form>
        </article>

        <footer className="text-center">
          <p className="font-body text-xs sm:text-sm text-on-crimson/90">
            TV ekranındaki oda kodunu girerek oyuna katıl.
          </p>
        </footer>
      </main>
    </div>
  );
}

export default JoinPage;
