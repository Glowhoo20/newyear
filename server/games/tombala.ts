import type {
  GameActionPayload,
  GamePhase,
  Player,
  TombalaCard,
  TombalaCardColor,
  TombalaClaimRecord,
  TombalaGameState,
  TombalaMilestone,
} from '../../shared/types';
import { randomInt, shuffle } from './utils';

const COLOR_ROTATION: readonly TombalaCardColor[] = ['kizil', 'cam', 'fildisi'];
const CARD_CHOICE_COUNT = 5;

export const DEFAULT_AUTO_DRAW_INTERVAL_MS = 4000;
export const MIN_AUTO_DRAW_INTERVAL_MS = 2000;
export const MAX_AUTO_DRAW_INTERVAL_MS = 15000;

const COLUMN_RANGES: readonly [number, number][] = [
  [1, 9],
  [10, 19],
  [20, 29],
  [30, 39],
  [40, 49],
  [50, 59],
  [60, 69],
  [70, 79],
  [80, 90],
];

const MILESTONE_CONFIG: Record<
  TombalaMilestone,
  { requiredRows: number; points: number; label: string }
> = {
  cinko1: { requiredRows: 1, points: 300, label: '1. Çinko' },
  cinko2: { requiredRows: 2, points: 500, label: '2. Çinko' },
  tombala: { requiredRows: 3, points: 1000, label: 'TOMBALA' },
};

export interface InternalTombalaGame {
  gameId: 'tombala';
  phase: GamePhase;
  round: number;
  totalRounds: number;
  phaseEndsAt: number | null;
  drawnNumbers: number[];
  lastDrawn: number | null;
  cards: Record<string, TombalaCard>;
  cardChoices: Record<string, TombalaCard[]>;
  markedNumbers: Record<string, number[]>;
  selectedPlayerIds: string[];
  claims: TombalaClaimRecord[];
  cinko1WinnerId: string | null;
  cinko2WinnerId: string | null;
  tombalaWinnerId: string | null;
  lastAnnouncement: string | null;
  roundDeltas: Record<string, number>;
  autoDraw: boolean;
  autoDrawIntervalMs: number;
  nextDrawAt: number | null;
}

function resolveCardColor(
  playerColor: string,
  cardNumber: number
): TombalaCardColor {
  const normalized = playerColor.trim().toUpperCase();
  if (normalized === '#D4423E') return 'kizil';
  if (normalized === '#00873E') return 'cam';
  if (normalized === '#FAF7F2') return 'fildisi';
  return COLOR_ROTATION[(cardNumber - 1) % COLOR_ROTATION.length];
}

function cardNumberSignature(card: TombalaCard): string {
  return card.rows
    .flat()
    .filter((n) => n > 0)
    .sort((a, b) => a - b)
    .join(',');
}

function cloneCard(card: TombalaCard): TombalaCard {
  return {
    cardNumber: card.cardNumber,
    color: card.color,
    rows: card.rows.map((row) => [...row]),
  };
}

export function generateTombalaCard(
  cardNumber: number,
  color: TombalaCardColor
): TombalaCard {
  // 1. Choose column counts (each 1..3, sum = 15)
  const colCounts = new Array<number>(9).fill(1);
  let extra = 6;
  while (extra > 0) {
    const col = randomInt(0, 8);
    if (colCounts[col] < 3) {
      colCounts[col] += 1;
      extra -= 1;
    }
  }

  // 2. Assign each column to rows so every row gets exactly 5 cells
  const rows: number[][] = [
    new Array<number>(9).fill(0),
    new Array<number>(9).fill(0),
    new Array<number>(9).fill(0),
  ];
  const rowRemaining = [5, 5, 5];
  const colRowSlots: number[][] = Array.from({ length: 9 }, () => []);

  const colsOf3 = shuffle(
    [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((c) => colCounts[c] === 3)
  );
  for (const col of colsOf3) {
    colRowSlots[col] = [0, 1, 2];
    rowRemaining[0] -= 1;
    rowRemaining[1] -= 1;
    rowRemaining[2] -= 1;
  }

  const colsOf2 = shuffle(
    [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((c) => colCounts[c] === 2)
  );
  for (const col of colsOf2) {
    const orderedRows = shuffle([0, 1, 2]).sort(
      (a, b) => rowRemaining[b] - rowRemaining[a]
    );
    const chosen = [orderedRows[0], orderedRows[1]].sort((a, b) => a - b);
    colRowSlots[col] = chosen;
    rowRemaining[chosen[0]] -= 1;
    rowRemaining[chosen[1]] -= 1;
  }

  const colsOf1 = shuffle(
    [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((c) => colCounts[c] === 1)
  );
  for (const col of colsOf1) {
    const orderedRows = shuffle([0, 1, 2]).sort(
      (a, b) => rowRemaining[b] - rowRemaining[a]
    );
    const chosenRow = orderedRows[0];
    colRowSlots[col] = [chosenRow];
    rowRemaining[chosenRow] -= 1;
  }

  // 3. Populate each column with ascending unique numbers from its Turkish range
  for (let col = 0; col < 9; col++) {
    const [min, max] = COLUMN_RANGES[col];
    const pool: number[] = [];
    for (let n = min; n <= max; n++) {
      pool.push(n);
    }
    const picked = shuffle(pool)
      .slice(0, colCounts[col])
      .sort((a, b) => a - b);
    const targetRows = colRowSlots[col];
    for (let i = 0; i < targetRows.length; i++) {
      rows[targetRows[i]][col] = picked[i];
    }
  }

  return { cardNumber, color, rows };
}

export function createCardChoices(
  instance: InternalTombalaGame,
  player: Player
): TombalaCard[] {
  const firstColor = resolveCardColor(player.color, 1);
  const startIdx = COLOR_ROTATION.indexOf(firstColor);
  const seenSignatures = new Set<string>();
  const choices: TombalaCard[] = [];

  for (let i = 0; i < CARD_CHOICE_COUNT; i++) {
    const color =
      i === 0
        ? firstColor
        : COLOR_ROTATION[(startIdx + i) % COLOR_ROTATION.length];
    const cardNumber = i + 1;

    let card = generateTombalaCard(cardNumber, color);
    let sig = cardNumberSignature(card);
    while (seenSignatures.has(sig)) {
      card = generateTombalaCard(cardNumber, color);
      sig = cardNumberSignature(card);
    }
    seenSignatures.add(sig);
    choices.push(card);
  }

  instance.cardChoices[player.id] = choices;
  instance.markedNumbers[player.id] = [];
  return choices;
}

function cardContainsNumber(card: TombalaCard, num: number): boolean {
  for (const row of card.rows) {
    if (row.includes(num)) return true;
  }
  return false;
}

function countCompletedRows(
  card: TombalaCard,
  drawnSet: Set<number>,
  markedSet: Set<number>
): number {
  let completed = 0;
  for (const row of card.rows) {
    const nonZero = row.filter((n) => n > 0);
    if (
      nonZero.length === 5 &&
      nonZero.every((n) => drawnSet.has(n) && markedSet.has(n))
    ) {
      completed += 1;
    }
  }
  return completed;
}

export function startTombala(
  players: Player[],
  _now: number = Date.now()
): InternalTombalaGame {
  const instance: InternalTombalaGame = {
    gameId: 'tombala',
    phase: 'intro',
    round: 1,
    totalRounds: 1,
    phaseEndsAt: null,
    drawnNumbers: [],
    lastDrawn: null,
    cards: {},
    cardChoices: {},
    markedNumbers: {},
    selectedPlayerIds: [],
    claims: [],
    cinko1WinnerId: null,
    cinko2WinnerId: null,
    tombalaWinnerId: null,
    lastAnnouncement: 'Misafirler 5 kart arasından kendi tombala kartını seçiyor!',
    roundDeltas: {},
    autoDraw: false,
    autoDrawIntervalMs: DEFAULT_AUTO_DRAW_INTERVAL_MS,
    nextDrawAt: null,
  };

  for (const player of players) {
    createCardChoices(instance, player);
  }

  return instance;
}

export function ensureTombalaPlayer(
  instance: InternalTombalaGame,
  player: Player
): boolean {
  if (instance.cards[player.id]) {
    if (!instance.markedNumbers[player.id]) {
      instance.markedNumbers[player.id] = [];
      return true;
    }
    return false;
  }

  const existingChoices = instance.cardChoices[player.id];
  if (!existingChoices || existingChoices.length === 0) {
    createCardChoices(instance, player);
    return true;
  }

  return false;
}

export function advanceTombala(
  instance: InternalTombalaGame,
  _players: Player[],
  now: number = Date.now()
): { finished: boolean } {
  if (instance.phase === 'finished') {
    return { finished: true };
  }

  if (instance.phase === 'intro') {
    instance.phase = 'playing';
    instance.lastAnnouncement = 'Torba açıldı! İlk sayıyı çekebilirsin.';
    return { finished: false };
  }

  const drawnSet = new Set(instance.drawnNumbers);
  const remaining: number[] = [];
  for (let n = 1; n <= 90; n++) {
    if (!drawnSet.has(n)) remaining.push(n);
  }

  if (remaining.length === 0) {
    instance.phase = 'finished';
    instance.phaseEndsAt = null;
    instance.autoDraw = false;
    instance.nextDrawAt = null;
    return { finished: true };
  }

  const picked = remaining[randomInt(0, remaining.length - 1)];
  instance.drawnNumbers.push(picked);
  instance.lastDrawn = picked;
  instance.lastAnnouncement = null;

  if (instance.drawnNumbers.length >= 90) {
    instance.autoDraw = false;
    instance.nextDrawAt = null;
  } else if (instance.autoDraw) {
    instance.nextDrawAt = now + instance.autoDrawIntervalMs;
  }

  return { finished: false };
}

export function setTombalaAutoDraw(
  instance: InternalTombalaGame,
  enabled: boolean,
  intervalMs?: number,
  now: number = Date.now()
): { ok: boolean; error?: string } {
  if (typeof intervalMs === 'number' && Number.isFinite(intervalMs)) {
    const clamped = Math.min(
      MAX_AUTO_DRAW_INTERVAL_MS,
      Math.max(MIN_AUTO_DRAW_INTERVAL_MS, Math.round(intervalMs))
    );
    instance.autoDrawIntervalMs = clamped;
  }

  if (enabled) {
    if (instance.phase === 'intro') {
      return {
        ok: false,
        error: 'Önce kart seçimi tamamlansın veya oyunu başlat.',
      };
    }
    if (instance.phase === 'finished' || instance.drawnNumbers.length >= 90) {
      return { ok: false, error: 'Torbada çekilecek sayı kalmadı.' };
    }

    const wasRunning = instance.autoDraw;
    instance.autoDraw = true;
    if (!wasRunning && instance.drawnNumbers.length === 0) {
      advanceTombala(instance, [], now);
    }

    if (instance.phase === 'playing' && instance.drawnNumbers.length < 90) {
      instance.nextDrawAt = now + instance.autoDrawIntervalMs;
    } else {
      instance.autoDraw = false;
      instance.nextDrawAt = null;
    }
    return { ok: true };
  }

  instance.autoDraw = false;
  instance.nextDrawAt = null;
  return { ok: true };
}

export function tickTombala(
  instance: InternalTombalaGame,
  players: Player[],
  now: number = Date.now()
): boolean {
  if (
    instance.phase !== 'playing' ||
    !instance.autoDraw ||
    instance.nextDrawAt === null ||
    now < instance.nextDrawAt
  ) {
    return false;
  }

  const { finished } = advanceTombala(instance, players, now);
  if (finished || instance.drawnNumbers.length >= 90) {
    instance.autoDraw = false;
    instance.nextDrawAt = null;
  } else {
    instance.nextDrawAt = now + instance.autoDrawIntervalMs;
  }
  return true;
}

export function resetTombalaBag(
  instance: InternalTombalaGame,
  players: Player[]
): void {
  instance.phase = 'intro';
  instance.round = 1;
  instance.totalRounds = 1;
  instance.phaseEndsAt = null;
  instance.drawnNumbers = [];
  instance.lastDrawn = null;
  instance.cards = {};
  instance.cardChoices = {};
  instance.markedNumbers = {};
  instance.selectedPlayerIds = [];
  instance.claims = [];
  instance.cinko1WinnerId = null;
  instance.cinko2WinnerId = null;
  instance.tombalaWinnerId = null;
  instance.lastAnnouncement =
    'Torba sıfırlandı! Herkes 5 kart arasından yeni kartını seçsin.';
  instance.roundDeltas = {};
  instance.autoDraw = false;
  instance.autoDrawIntervalMs = DEFAULT_AUTO_DRAW_INTERVAL_MS;
  instance.nextDrawAt = null;

  for (const player of players) {
    player.lastDelta = 0;
    createCardChoices(instance, player);
  }
}

export function handleTombalaAction(
  instance: InternalTombalaGame,
  player: Player,
  action: Extract<GameActionPayload, { gameId: 'tombala' }>,
  players: Player[],
  now: number = Date.now()
): { ok: boolean; error?: string; allAnswered?: boolean } {
  ensureTombalaPlayer(instance, player);

  if (instance.phase === 'finished') {
    return { ok: false, error: 'Tombala oyunu sona erdi.' };
  }

  if (action.op === 'select-card') {
    if (instance.cards[player.id]) {
      return { ok: false, error: 'Kartını zaten seçtin.' };
    }
    const choices = instance.cardChoices[player.id];
    if (
      !choices ||
      !Number.isInteger(action.cardIndex) ||
      action.cardIndex < 0 ||
      action.cardIndex >= choices.length
    ) {
      return { ok: false, error: 'Geçersiz kart seçimi.' };
    }

    instance.cards[player.id] = choices[action.cardIndex];
    delete instance.cardChoices[player.id];
    instance.markedNumbers[player.id] = [];
    if (!instance.selectedPlayerIds.includes(player.id)) {
      instance.selectedPlayerIds.push(player.id);
    }

    const connected = players.filter((p) => p.connected);
    const pool = connected.length > 0 ? connected : players;
    if (
      instance.phase === 'intro' &&
      pool.length > 0 &&
      pool.every((p) => Boolean(instance.cards[p.id]))
    ) {
      instance.phase = 'playing';
      instance.lastAnnouncement =
        'Herkes kartını seçti! Torbadan ilk sayıyı çekebilirsin.';
    } else {
      instance.lastAnnouncement = `${player.name} kartını seçti!`;
    }

    // Never auto-advance from roomManager — avoids drawing a ball prematurely
    return { ok: true, allAnswered: false };
  }

  const card = instance.cards[player.id];
  if (!card) {
    return { ok: false, error: 'Önce 5 kart arasından kendi kartını seç!' };
  }

  if (instance.phase !== 'playing') {
    return {
      ok: false,
      error: 'Kart seçimi devam ediyor, oyun henüz başlamadı.',
    };
  }

  const marked = instance.markedNumbers[player.id] ?? [];

  if (action.op === 'toggle-mark') {
    const num = action.number;
    if (
      !Number.isInteger(num) ||
      num < 1 ||
      num > 90 ||
      !cardContainsNumber(card, num)
    ) {
      return { ok: false, error: 'Bu sayı kartında yok.' };
    }
    if (!instance.drawnNumbers.includes(num)) {
      return { ok: false, error: `${num} henüz torbadan çekilmedi!` };
    }

    const idx = marked.indexOf(num);
    if (idx >= 0) {
      marked.splice(idx, 1);
    } else {
      marked.push(num);
      marked.sort((a, b) => a - b);
    }
    instance.markedNumbers[player.id] = marked;
    return { ok: true, allAnswered: false };
  }

  if (action.op === 'claim') {
    const milestone = action.milestone;
    if (
      milestone !== 'cinko1' &&
      milestone !== 'cinko2' &&
      milestone !== 'tombala'
    ) {
      return { ok: false, error: 'Geçersiz Tombala bildirimi.' };
    }

    if (milestone === 'cinko1' && instance.cinko1WinnerId !== null) {
      return { ok: false, error: '1. Çinko daha önce alındı!' };
    }
    if (milestone === 'cinko2' && instance.cinko2WinnerId !== null) {
      return { ok: false, error: '2. Çinko daha önce alındı!' };
    }
    if (milestone === 'tombala' && instance.tombalaWinnerId !== null) {
      return { ok: false, error: 'Tombala daha önce alındı!' };
    }

    const completedRows = countCompletedRows(
      card,
      new Set(instance.drawnNumbers),
      new Set(marked)
    );
    const config = MILESTONE_CONFIG[milestone];

    if (completedRows < config.requiredRows) {
      if (milestone === 'cinko1') {
        return {
          ok: false,
          error: '1. Çinko için en az 1 satırdaki 5 sayıyı tamamlamalısın.',
        };
      }
      if (milestone === 'cinko2') {
        return {
          ok: false,
          error: '2. Çinko için en az 2 satırı tamamlamalısın.',
        };
      }
      return {
        ok: false,
        error: 'Tombala için kartındaki 15 sayının tamamını işaretlemelisin.',
      };
    }

    player.score += config.points;
    player.lastDelta = config.points;
    instance.roundDeltas[player.id] =
      (instance.roundDeltas[player.id] ?? 0) + config.points;

    instance.claims.push({
      milestone,
      playerId: player.id,
      playerName: player.name,
      points: config.points,
      claimedAt: now,
    });

    if (milestone === 'cinko1') {
      instance.cinko1WinnerId = player.id;
      instance.lastAnnouncement = `${player.name} 1. Çinko yaptı! (+${config.points} puan)`;
      if (instance.autoDraw) {
        instance.nextDrawAt = now + Math.max(instance.autoDrawIntervalMs, 5000);
      }
    } else if (milestone === 'cinko2') {
      instance.cinko2WinnerId = player.id;
      instance.lastAnnouncement = `${player.name} 2. Çinko yaptı! (+${config.points} puan)`;
      if (instance.autoDraw) {
        instance.nextDrawAt = now + Math.max(instance.autoDrawIntervalMs, 5000);
      }
    } else {
      instance.tombalaWinnerId = player.id;
      instance.phase = 'finished';
      instance.phaseEndsAt = null;
      instance.autoDraw = false;
      instance.nextDrawAt = null;
      instance.lastAnnouncement = `🎉 ${player.name} TOMBALA yaptı! (+${config.points} puan)`;
    }

    return { ok: true, allAnswered: false };
  }

  return { ok: false, error: 'Geçersiz Tombala hamlesi.' };
}

export function getPublicTombalaState(
  instance: InternalTombalaGame
): TombalaGameState {
  const cards: Record<string, TombalaCard> = {};
  for (const [playerId, card] of Object.entries(instance.cards)) {
    cards[playerId] = cloneCard(card);
  }

  const cardChoices: Record<string, TombalaCard[]> = {};
  for (const [playerId, choices] of Object.entries(instance.cardChoices)) {
    cardChoices[playerId] = choices.map(cloneCard);
  }

  const markedNumbers: Record<string, number[]> = {};
  for (const [playerId, nums] of Object.entries(instance.markedNumbers)) {
    markedNumbers[playerId] = [...nums];
  }

  return {
    gameId: 'tombala',
    phase: instance.phase,
    round: instance.round,
    totalRounds: instance.totalRounds,
    phaseEndsAt: instance.phaseEndsAt,
    answeredPlayerIds: [...instance.selectedPlayerIds],
    roundDeltas: { ...instance.roundDeltas },
    drawnNumbers: [...instance.drawnNumbers],
    lastDrawn: instance.lastDrawn,
    cards,
    cardChoices,
    markedNumbers,
    claims: instance.claims.map((c) => ({ ...c })),
    cinko1WinnerId: instance.cinko1WinnerId,
    cinko2WinnerId: instance.cinko2WinnerId,
    tombalaWinnerId: instance.tombalaWinnerId,
    lastAnnouncement: instance.lastAnnouncement,
    autoDraw: instance.autoDraw,
    autoDrawIntervalMs: instance.autoDrawIntervalMs,
    nextDrawAt: instance.nextDrawAt,
  };
}
