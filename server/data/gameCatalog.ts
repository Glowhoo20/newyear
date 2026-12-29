import type { GameId, GameMeta } from '../../shared/types';

export const GAME_CATALOG: GameMeta[] = [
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
    subtitle: 'Hız ve seri puanlı 4 şıklı yarışma',
    description:
      'Yılbaşı, Türkiye, pop kültür ve genel kültür sorularını en hızlı sen yanıtla, seri bonuslarını kap!',
    icon: 'quiz',
    minPlayers: 1,
    roundsDefault: 8,
    color: '#00873E',
  },
  {
    id: 'most-likely',
    title: 'Kim Daha Çok...?',
    subtitle: 'Odadaki arkadaşlarına oy ver, çoğunluğa uy!',
    description:
      'Her turda eğlenceli bir soru gelir. En çok oyu alan arkadaşını tahmin et, çoğunlukla aynı oyu verirsen büyük puan senin!',
    icon: 'groups',
    minPlayers: 2,
    roundsDefault: 6,
    color: '#A82E2A',
  },
  {
    id: 'reflex',
    title: 'Hızlı Refleks & Geri Sayım',
    subtitle: 'Yeşilde bas ve kör 5.00 sn kronometre!',
    description:
      'Bir turda yeşili görür görmez bas, sonraki turda gözün kapalı tam 5.00 saniyeyi tuttur. Erken basan elenir!',
    icon: 'bolt',
    minPlayers: 1,
    roundsDefault: 4,
    color: '#005C2A',
  },
  {
    id: 'dilemma',
    title: 'İki Seçenek (Çoğunluğa Uyum)',
    subtitle: 'A mı B mi? Oda çoğunluğuyla aynı seçimi yap!',
    description:
      'Zorlu ve komik yılbaşı ikilemlerinde doğru cevap yok: Odadaki arkadaşlarının çoğunluğuyla aynı şıkkı seçen kazanır!',
    icon: 'balance',
    minPlayers: 2,
    roundsDefault: 7,
    color: '#92400E',
  },
  {
    id: 'emoji-guess',
    title: 'Emoji Bilmece',
    subtitle: 'Türk film, şarkı, atasözü ve yılbaşı emojilerini çöz!',
    description:
      'Emojilerin anlattığı efsane filmleri, hit şarkıları ve atasözlerini çöz. Tur ortasında ipucu açılır, hızlı bilen yüksek puan alır!',
    icon: 'mood',
    minPlayers: 1,
    roundsDefault: 7,
    color: '#006B31',
  },
];

export function getGameMeta(id: GameId): GameMeta {
  const found = GAME_CATALOG.find((g) => g.id === id);
  if (!found) {
    throw new Error(`Bilinmeyen oyun kimliği: ${id}`);
  }
  return found;
}
