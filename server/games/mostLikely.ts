import type {
  GameActionPayload,
  GamePhase,
  MostLikelyGameState,
  Player,
} from '../../shared/types';
import { MOST_LIKELY_PROMPTS } from '../data/mostLikely';
import { INTRO_DURATION_MS, applyRoundDeltas, pickDeck } from './utils';

export const MOST_LIKELY_PLAY_DURATION_MS = 20000;

export interface InternalMostLikelyGame {
  gameId: 'most-likely';
  phase: GamePhase;
  round: number;
  totalRounds: number;
  phaseEndsAt: number | null;
  playingStartedAt: number | null;
  deck: string[];
  submissions: Record<string, string>; // voterId -> targetPlayerId
  roundDeltas: Record<string, number>;
  voteCounts: Record<string, number>;
  winners: string[];
  votes: Record<string, string>;
}

export function createMostLikelyGame(
  totalRounds: number,
  now: number
): InternalMostLikelyGame {
  const deck = pickDeck(MOST_LIKELY_PROMPTS, totalRounds);
  return {
    gameId: 'most-likely',
    phase: 'intro',
    round: 1,
    totalRounds: deck.length,
    phaseEndsAt: now + INTRO_DURATION_MS,
    playingStartedAt: null,
    deck,
    submissions: {},
    roundDeltas: {},
    voteCounts: {},
    winners: [],
    votes: {},
  };
}

export function startMostLikelyPlaying(
  instance: InternalMostLikelyGame,
  now: number
): void {
  instance.phase = 'playing';
  instance.playingStartedAt = now;
  instance.phaseEndsAt = now + MOST_LIKELY_PLAY_DURATION_MS;
}

export function submitMostLikelyAction(
  instance: InternalMostLikelyGame,
  player: Player,
  action: Extract<GameActionPayload, { gameId: 'most-likely' }>,
  players: Player[]
): { ok: boolean; error?: string } {
  if (instance.phase !== 'playing') {
    return { ok: false, error: 'Şu anda oy verilemez.' };
  }
  if (instance.submissions[player.id] !== undefined) {
    return { ok: false, error: 'Bu turda zaten oy verdin.' };
  }
  const targetExists = players.some((p) => p.id === action.targetPlayerId);
  if (!targetExists) {
    return { ok: false, error: 'Seçilen oyuncu odada bulunamadı.' };
  }
  instance.submissions[player.id] = action.targetPlayerId;
  return { ok: true };
}

export function revealMostLikelyRound(
  instance: InternalMostLikelyGame,
  players: Player[]
): void {
  const voteCounts: Record<string, number> = {};
  const votes: Record<string, string> = {};

  for (const [voterId, targetId] of Object.entries(instance.submissions)) {
    votes[voterId] = targetId;
    voteCounts[targetId] = (voteCounts[targetId] ?? 0) + 1;
  }

  let maxVotes = 0;
  for (const count of Object.values(voteCounts)) {
    if (count > maxVotes) maxVotes = count;
  }

  const winners =
    maxVotes > 0
      ? Object.entries(voteCounts)
          .filter(([, count]) => count === maxVotes)
          .map(([playerId]) => playerId)
      : [];
  const winnerSet = new Set(winners);

  const roundDeltas: Record<string, number> = {};
  for (const player of players) {
    let delta = 0;
    if (winnerSet.has(player.id)) {
      delta += 400;
    }
    const votedFor = votes[player.id];
    if (votedFor !== undefined) {
      if (winnerSet.has(votedFor)) {
        delta += 500;
      } else {
        delta += 100;
      }
    }
    roundDeltas[player.id] = delta;
  }

  instance.voteCounts = voteCounts;
  instance.winners = winners;
  instance.votes = votes;
  instance.roundDeltas = roundDeltas;
  instance.phase = 'reveal';
  instance.phaseEndsAt = null;
  applyRoundDeltas(players, roundDeltas);
}

export function nextMostLikelyRound(
  instance: InternalMostLikelyGame,
  now: number
): void {
  instance.round += 1;
  instance.phase = 'intro';
  instance.phaseEndsAt = now + INTRO_DURATION_MS;
  instance.playingStartedAt = null;
  instance.submissions = {};
  instance.roundDeltas = {};
  instance.voteCounts = {};
  instance.winners = [];
  instance.votes = {};
}

export function getMostLikelyPublicState(
  instance: InternalMostLikelyGame
): MostLikelyGameState {
  const isRevealed =
    instance.phase === 'reveal' || instance.phase === 'finished';

  return {
    gameId: 'most-likely',
    phase: instance.phase,
    round: instance.round,
    totalRounds: instance.totalRounds,
    phaseEndsAt: instance.phaseEndsAt,
    answeredPlayerIds: Object.keys(instance.submissions),
    roundDeltas: isRevealed ? { ...instance.roundDeltas } : {},
    prompt: instance.deck[instance.round - 1],
    voteCounts: isRevealed ? { ...instance.voteCounts } : {},
    winners: isRevealed ? [...instance.winners] : [],
    votes: isRevealed ? { ...instance.votes } : {},
  };
}
