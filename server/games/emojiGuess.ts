import type {
  EmojiGuessGameState,
  GameActionPayload,
  GamePhase,
  Player,
} from '../../shared/types';
import { EMOJI_PUZZLES, type EmojiPuzzle } from '../data/emojiPuzzles';
import {
  INTRO_DURATION_MS,
  applyRoundDeltas,
  clamp,
  pickDeck,
} from './utils';

export const EMOJI_PLAY_DURATION_MS = 22000;
export const EMOJI_HINT_DELAY_MS = 11000;

interface EmojiSubmission {
  optionIndex: number;
  answeredAt: number;
}

export interface InternalEmojiGuessGame {
  gameId: 'emoji-guess';
  phase: GamePhase;
  round: number;
  totalRounds: number;
  phaseEndsAt: number | null;
  playingStartedAt: number | null;
  hintRevealAt: number | null;
  hintRevealed: boolean;
  deck: EmojiPuzzle[];
  submissions: Record<string, EmojiSubmission>;
  roundDeltas: Record<string, number>;
  counts: Record<number, number>;
}

export function createEmojiGuessGame(
  totalRounds: number,
  now: number
): InternalEmojiGuessGame {
  const deck = pickDeck(EMOJI_PUZZLES, totalRounds);
  return {
    gameId: 'emoji-guess',
    phase: 'intro',
    round: 1,
    totalRounds: deck.length,
    phaseEndsAt: now + INTRO_DURATION_MS,
    playingStartedAt: null,
    hintRevealAt: null,
    hintRevealed: false,
    deck,
    submissions: {},
    roundDeltas: {},
    counts: {},
  };
}

export function startEmojiGuessPlaying(
  instance: InternalEmojiGuessGame,
  now: number
): void {
  instance.phase = 'playing';
  instance.playingStartedAt = now;
  instance.hintRevealAt = now + EMOJI_HINT_DELAY_MS;
  instance.hintRevealed = false;
  instance.phaseEndsAt = now + EMOJI_PLAY_DURATION_MS;
}

export function submitEmojiGuessAction(
  instance: InternalEmojiGuessGame,
  player: Player,
  action: Extract<GameActionPayload, { gameId: 'emoji-guess' }>,
  now: number
): { ok: boolean; error?: string } {
  if (instance.phase !== 'playing') {
    return { ok: false, error: 'Şu anda tahmin yapılamaz.' };
  }
  if (instance.submissions[player.id] !== undefined) {
    return { ok: false, error: 'Bu turda zaten tahmin yaptın.' };
  }
  const current = instance.deck[instance.round - 1];
  if (
    !Number.isInteger(action.optionIndex) ||
    action.optionIndex < 0 ||
    action.optionIndex >= current.options.length
  ) {
    return { ok: false, error: 'Geçersiz seçenek.' };
  }
  instance.submissions[player.id] = {
    optionIndex: action.optionIndex,
    answeredAt: now,
  };
  return { ok: true };
}

export function revealEmojiGuessRound(
  instance: InternalEmojiGuessGame,
  players: Player[]
): void {
  const current = instance.deck[instance.round - 1];
  const counts: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  const roundDeltas: Record<string, number> = {};

  for (const player of players) {
    const sub = instance.submissions[player.id];
    if (!sub) {
      player.streak = 0;
      roundDeltas[player.id] = 0;
      continue;
    }
    counts[sub.optionIndex] = (counts[sub.optionIndex] ?? 0) + 1;

    if (sub.optionIndex === current.correctIndex) {
      player.streak += 1;
      const endsAt = instance.phaseEndsAt ?? sub.answeredAt;
      const remainingRatio = clamp(
        (endsAt - sub.answeredAt) / EMOJI_PLAY_DURATION_MS,
        0,
        1
      );
      const speedBonus = Math.round(remainingRatio * 500);
      roundDeltas[player.id] = 500 + speedBonus;
    } else {
      player.streak = 0;
      roundDeltas[player.id] = 0;
    }
  }

  instance.hintRevealed = true;
  instance.counts = counts;
  instance.roundDeltas = roundDeltas;
  instance.phase = 'reveal';
  instance.phaseEndsAt = null;
  applyRoundDeltas(players, roundDeltas);
}

export function nextEmojiGuessRound(
  instance: InternalEmojiGuessGame,
  now: number
): void {
  instance.round += 1;
  instance.phase = 'intro';
  instance.phaseEndsAt = now + INTRO_DURATION_MS;
  instance.playingStartedAt = null;
  instance.hintRevealAt = null;
  instance.hintRevealed = false;
  instance.submissions = {};
  instance.roundDeltas = {};
  instance.counts = {};
}

export function getEmojiGuessPublicState(
  instance: InternalEmojiGuessGame
): EmojiGuessGameState {
  const current = instance.deck[instance.round - 1];
  const isRevealed =
    instance.phase === 'reveal' || instance.phase === 'finished';

  return {
    gameId: 'emoji-guess',
    phase: instance.phase,
    round: instance.round,
    totalRounds: instance.totalRounds,
    phaseEndsAt: instance.phaseEndsAt,
    answeredPlayerIds: Object.keys(instance.submissions),
    roundDeltas: isRevealed ? { ...instance.roundDeltas } : {},
    emojis: current.emojis,
    category: current.category,
    hint: isRevealed || instance.hintRevealed ? current.hint : null,
    options: [...current.options],
    correctIndex: isRevealed ? current.correctIndex : null,
    counts: isRevealed ? { ...instance.counts } : {},
  };
}
