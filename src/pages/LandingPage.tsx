import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { SnowfallBackground } from '@/components/host/SnowfallBackground';

function getTimeLeftLabel(): string {
  const now = new Date();
  let target = new Date(2027, 0, 1, 0, 0, 0, 0).getTime();
  if (now.getTime() >= target) {
    target = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0, 0).getTime();
  }
  const diffSec = Math.max(0, Math.floor((target - now.getTime()) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}g ${p(hours)}:${p(mins)}:${p(secs)}`;
  }
  return `${p(hours)}:${p(mins)}:${p(secs)}`;
}

export function LandingPage() {
  const navigate = useNavigate();
  const [roomCode, setRoomCode] = useState('');
  const [timeLeft, setTimeLeft] = useState(() => getTimeLeftLabel());

  useEffect(() => {
    const id = window.setInterval(() => setTimeLeft(getTimeLeftLabel()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = roomCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (cleaned.length > 0) {
      navigate(`/join?room=${encodeURIComponent(cleaned)}`);
    } else {
      navigate('/join');
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-crimson text-on-crimson flex flex-col items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <SnowfallBackground density="festive" />

      <main className="relative z-10 w-full max-w-5xl flex flex-col items-center text-center">
        {/* Live countdown badge */}
        <div className="sketch-pill inline-flex items-center gap-2 bg-pine-stage text-on-pine-stage px-4 py-2 text-xs sm:text-sm font-label">
          <span className="material-symbols-outlined text-lg" aria-hidden="true">
            schedule
          </span>
          <span>2027&apos;ye kalan süre:</span>
          <span className="font-mono font-bold tabular-nums">{timeLeft}</span>
        </div>

        {/* Brand emblem */}
        <div className="mt-7 w-16 h-16 rounded-md bg-pine-stage text-on-pine-stage border-2 border-on-paper-card flex items-center justify-center sketch-tilt-left">
          <span className="material-symbols-outlined text-4xl" aria-hidden="true">
            celebration
          </span>
        </div>

        <h1 className="mt-5 font-headline text-5xl sm:text-6xl lg:text-7xl font-bold text-paper-card leading-tight">
          Kış Gecesi
        </h1>

        <p className="mt-3 max-w-2xl font-body text-base sm:text-lg text-paper-card/95 leading-relaxed">
          Sıcacık yılbaşı sofrası için TV&apos;de canlı Tombala, geri sayım ve 5
          eğlenceli mini oyun! Misafirler uygulama indirmeden QR kodu okutup
          telefonlarıyla masaya katılsın.
        </p>

        {/* Two Ivory Sketch CTA Cards */}
        <div className="mt-10 grid w-full max-w-4xl grid-cols-1 md:grid-cols-2 gap-6 text-left">
          {/* Host CTA */}
          <article className="bg-paper-card text-on-paper-card rounded-md p-7 sm:p-8 flex flex-col justify-between gap-6 sketch-card sketch-tilt-left">
            <div>
              <div className="w-14 h-14 rounded-md bg-pine-stage text-on-pine-stage border-2 border-on-paper-card flex items-center justify-center">
                <span className="material-symbols-outlined text-3xl" aria-hidden="true">
                  tv
                </span>
              </div>

              <span className="mt-5 inline-flex items-center px-2.5 py-0.5 rounded-sm bg-pine-badge text-on-pine-badge border border-paper-border font-label text-[11px] uppercase tracking-wider">
                TV / Bilgisayar
              </span>

              <h2 className="mt-2 font-headline text-2xl sm:text-3xl font-bold text-on-paper-card leading-snug">
                TV Host Ekranını Başlat
              </h2>

              <p className="mt-2 font-body text-sm text-on-paper-card-muted leading-relaxed">
                Oda kodu ve QR davet kartını aç, Tombala torbasını, canlı skor
                tablosunu ve 2027 geri sayımını büyük ekrana yansıt.
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate('/host')}
              className="sketch-btn w-full inline-flex items-center justify-center gap-2 bg-pine-stage text-on-pine-stage hover:bg-pine-deep px-6 py-3.5 font-label text-base cursor-pointer"
            >
              <span>TV Host Ekranını Başlat</span>
              <span className="material-symbols-outlined text-xl" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </article>

          {/* Guest Join CTA */}
          <article className="bg-paper-card text-on-paper-card rounded-md p-7 sm:p-8 flex flex-col justify-between gap-6 sketch-card-alt sketch-tilt-right">
            <div>
              <div className="w-14 h-14 rounded-md bg-crimson text-on-crimson border-2 border-on-paper-card flex items-center justify-center">
                <span className="material-symbols-outlined text-3xl" aria-hidden="true">
                  smartphone
                </span>
              </div>

              <span className="mt-5 inline-flex items-center px-2.5 py-0.5 rounded-sm bg-crimson-soft text-on-crimson-soft border border-paper-border font-label text-[11px] uppercase tracking-wider">
                Telefon Kumandası
              </span>

              <h2 className="mt-2 font-headline text-2xl sm:text-3xl font-bold text-on-paper-card leading-snug">
                Masaya Katıl
              </h2>

              <p className="mt-2 font-body text-sm text-on-paper-card-muted leading-relaxed">
                TV ekranındaki 4 haneli oda kodunu gir ya da QR kodu telefon
                kameranla taratıp kendi Tombala kartını al!
              </p>
            </div>

            <form onSubmit={handleJoinSubmit} className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={roomCode}
                onChange={(e) =>
                  setRoomCode(
                    e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                  )
                }
                placeholder="ODA KODU"
                aria-label="Oda Kodu"
                className="flex-1 min-w-0 rounded border-2 border-on-paper-card bg-paper-card-muted px-4 py-3 text-center font-mono text-base font-bold tracking-[0.2em] text-on-paper-card placeholder:text-outline placeholder:tracking-[0.1em] focus:border-pine-stage focus:outline-none"
              />
              <button
                type="submit"
                className="sketch-btn inline-flex shrink-0 items-center justify-center gap-1.5 bg-crimson text-on-crimson hover:bg-crimson-deep px-5 py-3 font-label text-sm sm:text-base cursor-pointer"
              >
                <span>Katıl</span>
                <span className="material-symbols-outlined text-lg" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </form>
          </article>
        </div>

        {/* Games strip */}
        <div className="mt-9 flex flex-wrap items-center justify-center gap-2">
          {[
            'Tombala',
            'Bilgi Yarışması',
            'Kim Daha Çok?',
            'Hızlı Refleks',
            'İki Seçenek',
            'Emoji Bilmece',
          ].map((label) => (
            <span
              key={label}
              className="rounded-sm bg-crimson-deep border border-paper-card/30 px-3 py-1 font-label text-xs text-paper-card"
            >
              {label}
            </span>
          ))}
        </div>
      </main>
    </div>
  );
}

export default LandingPage;
