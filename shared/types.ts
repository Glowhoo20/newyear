export type GameId =
  | 'tombala'
  | 'trivia'
  | 'most-likely'
  | 'reflex'
  | 'dilemma'
  | 'emoji-guess';

export interface GameMeta {
  id: GameId;
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  minPlayers: number;
  roundsDefault: number;
  color: string;
}

export interface Player {
  id: string;
  name: string;
  avatar: string;
  color: string;
  score: number;
  lastDelta: number;
  connected: boolean;
  streak: number;
}

export interface ReactionEvent {
  id: string;
  playerName: string;
  avatar: string;
  emoji: string;
  timestamp: number;
}

export type CountdownOverride =
  | { mode: 'new-year' }
  | { mode: 'demo'; targetEpochMs: number };

export type GamePhase = 'intro' | 'playing' | 'reveal' | 'finished';

export interface BaseGameState {
  phase: GamePhase;
  round: number;
  totalRounds: number;
  phaseEndsAt: number | null;
  answeredPlayerIds: string[];
  roundDeltas: Record<string, number>;
}

/**
 * Trivia game state.
 * Server populates `correctIndex`, `counts`, and `playerAnswers` ONLY when `phase` is `'reveal'` or `'finished'`.
 */
export interface TriviaGameState extends BaseGameState {
  gameId: 'trivia';
  question: string;
  options: string[];
  category: string;
  correctIndex: number | null;
  counts: Record<number, number>;
  playerAnswers: Record<string, number>;
}

/**
 * Most Likely To game state.
 * Server populates `voteCounts`, `winners`, and `votes` ONLY when `phase` is `'reveal'` or `'finished'`.
 */
export interface MostLikelyGameState extends BaseGameState {
  gameId: 'most-likely';
  prompt: string;
  voteCounts: Record<string, number>;
  winners: string[];
  votes: Record<string, string>;
}

export type ReflexMode = 'green-light' | 'blind-stopwatch';

export interface ReflexResult {
  playerId: string;
  playerName: string;
  avatar: string;
  valueMs: number;
  deltaMs: number;
  falseStart: boolean;
  rank: number;
  points: number;
}

/**
 * Reflex game state.
 * Server populates `results` ONLY when `phase` is `'reveal'` or `'finished'`.
 */
export interface ReflexGameState extends BaseGameState {
  gameId: 'reflex';
  mode: ReflexMode;
  instruction: string;
  goAt: number | null;
  hideAfterMs: number | null;
  targetMs: number | null;
  results: ReflexResult[];
}

/**
 * Dilemma (majority rules) game state.
 * Server populates `countsA`, `countsB`, `majorityChoice`, and `playerChoices` ONLY when `phase` is `'reveal'` or `'finished'`.
 */
export interface DilemmaGameState extends BaseGameState {
  gameId: 'dilemma';
  question: string;
  optionA: string;
  optionB: string;
  countsA: number;
  countsB: number;
  majorityChoice: 'A' | 'B' | 'tie' | null;
  playerChoices: Record<string, 'A' | 'B'>;
}

/**
 * Emoji Guess game state.
 * Server reveals `hint` mid-round or on reveal, and populates `correctIndex` and `counts` ONLY when `phase` is `'reveal'` or `'finished'`.
 */
export interface EmojiGuessGameState extends BaseGameState {
  gameId: 'emoji-guess';
  emojis: string;
  category: string;
  hint: string | null;
  options: string[];
  correctIndex: number | null;
  counts: Record<number, number>;
}

export type TombalaCardColor = 'kizil' | 'cam' | 'fildisi';

export type TombalaMilestone = 'cinko1' | 'cinko2' | 'tombala';

export interface TombalaCard {
  cardNumber: number;
  color: TombalaCardColor;
  rows: number[][];
}

export interface TombalaClaimRecord {
  milestone: TombalaMilestone;
  playerId: string;
  playerName: string;
  points: number;
  claimedAt: number;
}

export interface TombalaGameState extends BaseGameState {
  gameId: 'tombala';
  drawnNumbers: number[];
  lastDrawn: number | null;
  cards: Record<string, TombalaCard>;
  cardChoices: Record<string, TombalaCard[]>;
  markedNumbers: Record<string, number[]>;
  claims: TombalaClaimRecord[];
  cinko1WinnerId: string | null;
  cinko2WinnerId: string | null;
  tombalaWinnerId: string | null;
  lastAnnouncement: string | null;
  autoDraw: boolean;
  autoDrawIntervalMs: number;
  nextDrawAt: number | null;
}

export type ActiveGameState =
  | TombalaGameState
  | TriviaGameState
  | MostLikelyGameState
  | ReflexGameState
  | DilemmaGameState
  | EmojiGuessGameState;

export type GameActionPayload =
  | { gameId: 'tombala'; op: 'select-card'; cardIndex: number }
  | { gameId: 'tombala'; op: 'toggle-mark'; number: number }
  | { gameId: 'tombala'; op: 'claim'; milestone: TombalaMilestone }
  | { gameId: 'trivia'; optionIndex: number }
  | { gameId: 'most-likely'; targetPlayerId: string }
  | { gameId: 'reflex'; valueMs: number; falseStart?: boolean }
  | { gameId: 'dilemma'; choice: 'A' | 'B' }
  | { gameId: 'emoji-guess'; optionIndex: number };

export interface RoomState {
  roomCode: string;
  hostConnected: boolean;
  players: Player[];
  activeGame: ActiveGameState | null;
  countdown: CountdownOverride;
  createdAt: number;
}

export interface ClientToServerEvents {
  'host:create-room': (
    callback: (res: { roomCode: string; hostToken: string }) => void
  ) => void;
  'host:rejoin-room': (
    payload: { roomCode: string; hostToken: string },
    callback: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'host:start-game': (payload: { gameId: GameId; rounds?: number }) => void;
  'host:next-phase': () => void;
  'host:end-game': () => void;
  'host:set-countdown': (override: CountdownOverride) => void;
  'host:adjust-score': (payload: { playerId: string; delta: number }) => void;
  'host:kick-player': (payload: { playerId: string }) => void;
  'host:tombala-reset': () => void;
  'host:tombala-auto': (payload: {
    enabled: boolean;
    intervalMs?: number;
  }) => void;
  'player:join-room': (
    payload: {
      roomCode: string;
      playerId?: string;
      name: string;
      avatar: string;
      color: string;
    },
    callback: (res: {
      ok: boolean;
      playerId?: string;
      roomCode?: string;
      error?: string;
    }) => void
  ) => void;
  'player:submit-action': (
    action: GameActionPayload,
    callback?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'player:send-reaction': (payload: { emoji: string }) => void;
}

export interface ServerToClientEvents {
  'room:state': (state: RoomState) => void;
  'room:reaction': (reaction: ReactionEvent) => void;
  'room:error': (message: string) => void;
  'room:kicked': (reason: string) => void;
}

export const PLAYER_AVATARS = [
  '🎅',
  '🦌',
  '⛄',
  '🎄',
  '🥂',
  '🍾',
  '🎆',
  '🥳',
  '🦊',
  '🐧',
  '⭐',
  '🎁',
] as const;

export const TOMBALA_CARD_COLORS = [
  { id: 'kizil', label: 'Kızıl', hex: '#D4423E' },
  { id: 'cam', label: 'Çam', hex: '#00873E' },
  { id: 'fildisi', label: 'Fildişi', hex: '#FAF7F2' },
] as const;

export const PLAYER_COLORS = [
  '#D4423E',
  '#00873E',
  '#FAF7F2',
  '#A82E2A',
  '#005C2A',
  '#92400E',
  '#1D4ED8',
  '#7C3AED',
] as const;

export const PARTY_REACTIONS = ['🥂', '🎆', '🔥', '😂', '❄️'] as const;
