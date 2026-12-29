import type {
  GameActionPayload,
  GamePhase,
  Player,
  TriviaGameState,
} from '../../shared/types';
import { TRIVIA_QUESTIONS, type TriviaQuestion } from '../data/trivia';
import {
  INTRO_DURATION_MS,
  applyRoundDeltas,
  clamp,
  pickDeck,
} from './utils';

export const TRIVIA_PLAY_DURATION_MS = 20000;

interface TriviaSubmission {
  optionIndex: number;
  answeredAt: number;
}

export interface InternalTriviaGame {
  gameId: 'trivia';
  phase: GamePhase;
  round: number;
  totalRounds: number;
  phaseEndsAt: number | null;
  playingStartedAt: number | null;
  deck: TriviaQuestion[];
  submissions: Record<string, TriviaSubmission>;
  roundDeltas: Record<string, number>;
  counts: Record<number, number>;
  playerAnswers: Record<string, number>;
}

export function createTriviaGame(
  totalRounds: number,
  now: number
): InternalTriviaGame {
  const deck = pickDeck(TRIVIA_QUESTIONS, totalRounds);
  return {
    gameId: 'trivia',
    phase: 'intro',
    round: 1,
    totalRounds: deck.length,
    phaseEndsAt: now + INTRO_DURATION_MS,
    playingStartedAt: null,
    deck,
    submissions: {},
    roundDeltas: {},
    counts: {},
    playerAnswers: {},
  };
}

export function startTriviaPlaying(instance: InternalTriviaGame, now: number): void {
  instance.phase = 'playing';
  instance.playingStartedAt = now;
  instance.phaseEndsAt = now + TRIVIA_PLAY_DURATION_MS;
}

export function submitTriviaAction(
  instance: InternalTriviaGame,
  player: Player,
  action: Extract<GameActionPayload, { gameId: 'trivia' }>,
  now: number
): { ok: boolean; error?: string } {
  if (instance.phase !== 'playing') {
    return { ok: false, error: 'Şu anda cevap verilemez.' };
  }
  if (instance.submissions[player.id] !== undefined) {
    return { ok: false, error: 'Bu turda zaten cevap verdin.' };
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

export function revealTriviaRound(
  instance: InternalTriviaGame,
  players: Player[]
): void {
  const current = instance.deck[instance.round - 1];
  const counts: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  const playerAnswers: Record<string, number> = {};
  const roundDeltas: Record<string, number> = {};

  for (const player of players) {
    const sub = instance.submissions[player.id];
    if (!sub) {
      player.streak = 0;
      roundDeltas[player.id] = 0;
      continue;
    }
    counts[sub.optionIndex] = (counts[sub.optionIndex] ?? 0) + 1;
    playerAnswers[player.id] = sub.optionIndex;

    if (sub.optionIndex === current.correctIndex) {
      player.streak += 1;
      const endsAt = instance.phaseEndsAt ?? sub.answeredAt;
      const remainingRatio = clamp(
        (endsAt - sub.answeredAt) / TRIVIA_PLAY_DURATION_MS,
        0,
        1
      );
      const speedBonus = Math.round(remainingRatio * 500);
      const streakBonus = Math.min(player.streak * 100, 300);
      roundDeltas[player.id] = 500 + speedBonus + streakBonus;
    } else {
      player.streak = 0;
      roundDeltas[player.id] = 0;
    }
  }

  instance.counts = counts;
  instance.playerAnswers = playerAnswers;
  instance.roundDeltas = roundDeltas;
  instance.phase = 'reveal';
  instance.phaseEndsAt = null;
  applyRoundDeltas(players, roundDeltas);
}

export function nextTriviaRound(instance: InternalTriviaGame, now: number): void {
  instance.round += 1;
  instance.phase = 'intro';
  instance.phaseEndsAt = now + INTRO_DURATION_MS;
  instance.playingStartedAt = null;
  instance.submissions = {};
  instance.roundDeltas = {};
  instance.counts = {};
  instance.playerAnswers = {};
}

export function getTriviaPublicState(
  instance: InternalTriviaGame
): TriviaGameState {
  const current = instance.deck[instance.round - 1];
  const isRevealed =
    instance.phase === 'reveal' || instance.phase === 'finished';

  return {
    gameId: 'trivia',
    phase: instance.phase,
    round: instance.round,
    totalRounds: instance.totalRounds,
    phaseEndsAt: instance.phaseEndsAt,
    answeredPlayerIds: Object.keys(instance.submissions),
    roundDeltas: isRevealed ? { ...instance.roundDeltas } : {},
    question: current.question,
    options: [...current.options],
    category: current.category,
    correctIndex: isRevealed ? current.correctIndex : null,
    counts: isRevealed ? { ...instance.counts } : {},
    playerAnswers: isRevealed ? { ...instance.playerAnswers } : {},
  };
}
