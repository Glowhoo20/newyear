import { useEffect, useState } from 'react';
import type { GameId, GameMeta } from '@shared/types';

const MATERIAL_ICON_BY_GAME: Record<GameId, string> = {
  tombala: 'grid_on',
  trivia: 'quiz',
  'most-likely': 'groups',
  reflex: 'bolt',
  dilemma: 'balance',
  'emoji-guess': 'sentiment_satisfied',
};

const FALLBACK_GAMES: GameMeta[] = [
  {
    id: 'tombala',
    title: 'Tombala',
    subtitle: 'Klasik yılbaşı torbası, 1. & 2. Çinko ve Tombala!',
    description:
      'TV ekranından 1–90 arası sayılar çekilirken kendi 3×9 kartını işaretle; 1. Çinko (+300), 2. Çinko (+500) ve Tombala (+1000) ödüllerini kap!',
    icon: 'grid_on',
    minPlayers: 1,
    roundsDefault: 1,
    color: '#D4423E',
  },
  {
    id: 'trivia',
    title: 'Yılbaşı Bilgi Yarışması',
    subtitle: 'Hız & seri bonusu',
    description:
      '4 şıklı yılbaşı, popüler kültür ve genel kültür soruları. Ne kadar hızlıysan o kadar çok puan!',
    icon: 'quiz',
    minPlayers: 1,
    roundsDefault: 7,
    color: '#00873E',
  },
  {
    id: 'most-likely',
    title: 'Kim Daha Çok...?',
    subtitle: 'Oylama & kahkaha',
    description:
      'Odadaki arkadaşlarına gizlice oy ver. Çoğunluğun seçtiği kişi ve doğru tahmin edenler kazanır!',
    icon: 'groups',
    minPlayers: 2,
    roundsDefault: 6,
    color: '#A82E2A',
  },
  {
    id: 'reflex',
    title: 'Hızlı Refleks & Geri Sayım',
    subtitle: 'Yeşilde bas & 5.00 sn',
    description:
      'Yeşil ışık yanar yanmaz bas ve gözünü kapatıp tam 5.00 saniyeyi yakalamaya çalış!',
    icon: 'bolt',
    minPlayers: 1,
    roundsDefault: 4,
    color: '#005C2A',
  },
  {
    id: 'dilemma',
    title: 'İki Seçenek',
    subtitle: 'Çoğunluğa uyum sağla',
    description:
      'A mı, B mi? Kendi zevkin değil, odadaki çoğunluğun ne seçeceği önemli!',
    icon: 'balance',
    minPlayers: 2,
    roundsDefault: 6,
    color: '#92400E',
  },
  {
    id: 'emoji-guess',
    title: 'Emoji Bilmece',
    subtitle: 'Film, şarkı & atasözü',
    description:
      'Emojilerden gizli Türk filmi, şarkı, atasözü veya yılbaşı kavramını en hızlı sen çöz!',
    icon: 'sentiment_satisfied',
    minPlayers: 1,
    roundsDefault: 7,
    color: '#006B31',
  },
];

function isMaterialIconName(icon: string): boolean {
  return /^[a-z0-9_]+$/.test(icon);
}

interface GameSelectorProps {
  playerCount: number;
  onStartGame: (gameId: GameId, rounds?: number) => void;
}

export function GameSelector({ playerCount, onStartGame }: GameSelectorProps) {
  const [games, setGames] = useState<GameMeta[]>(FALLBACK_GAMES);

  useEffect(() => {
    let active = true;
    fetch('/api/games')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: GameMeta[] | null) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setGames(data);
        }
      })
      .catch(() => {
        // Keep fallback catalog silently
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section aria-label="Mini Oyun Seç">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="material-symbols-outlined text-2xl text-paper-card"
            aria-hidden="true"
          >
            stadia_controller
          </span>
          <h2 className="font-headline text-2xl font-bold text-on-crimson">
            Mini Oyun Seç
          </h2>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-sm bg-pine-deep text-on-pine-deep border border-pine-border font-label text-xs">
          {games.length} oyun hazır
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
        {games.map((game, idx) => {
          const needsMorePlayers = playerCount < game.minPlayers;
          const iconName = isMaterialIconName(game.icon)
            ? game.icon
            : MATERIAL_ICON_BY_GAME[game.id];
          const isTombala = game.id === 'tombala';

          return (
            <article
              key={game.id}
              className={`bg-paper-card text-on-paper-card rounded-md p-5 flex flex-col justify-between gap-4 ${
                idx % 2 === 0 ? 'sketch-card' : 'sketch-card-alt'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div
                    className="w-12 h-12 rounded-md border-2 border-on-paper-card flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: game.color }}
                  >
                    <span className="material-symbols-outlined text-2xl" aria-hidden="true">
                      {iconName}
                    </span>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-pine-badge text-on-pine-badge border border-paper-border font-label text-[11px] tabular-nums">
                      {isTombala ? '1–90 Taş' : `${game.roundsDefault} tur`}
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-sm font-label text-[10px] tabular-nums ${
                        needsMorePlayers
                          ? 'bg-crimson-soft text-on-crimson-soft border border-paper-border'
                          : 'text-outline'
                      }`}
                    >
                      <span className="material-symbols-outlined text-xs" aria-hidden="true">
                        person
                      </span>
                      min {game.minPlayers}
                    </span>
                  </div>
                </div>

                <h3 className="mt-3 font-headline text-xl font-bold text-on-paper-card leading-snug">
                  {game.title}
                </h3>
                <p
                  className="mt-0.5 font-label text-xs"
                  style={{ color: game.color }}
                >
                  {game.subtitle}
                </p>
                <p className="mt-2 font-body text-xs text-on-paper-card-muted leading-relaxed">
                  {game.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onStartGame(game.id, game.roundsDefault)}
                className="sketch-btn w-full inline-flex items-center justify-center gap-2 bg-pine-stage text-on-pine-stage hover:bg-pine-deep px-4 py-2.5 font-label text-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">
                  play_arrow
                </span>
                Oyunu Başlat
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default GameSelector;
