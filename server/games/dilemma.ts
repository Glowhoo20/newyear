import type {
  DilemmaGameState,
  GameActionPayload,
  GamePhase,
  Player,
} from '../../shared/types';
import { DILEMMA_PROMPTS, type DilemmaPrompt } from '../data/dilemmas';
import { INTRO_DURATION_MS, applyRoundDeltas, pickDeck } from './utils';

export const DILEMMA_PLAY_DURATION_MS = 18000;

export interface InternalDilemmaGame {
  gameId: 'dilemma';
  phase: GamePhase;
  round: number;
  totalRounds: number;
  phaseEndsAt: number | null;
  playingStartedAt: number | null;
  deck: DilemmaPrompt[];
  submissions: Record<string, 'A' | 'B'>;
  countsA: number;
  countsB: number;
  majorityChoice: 'A' | 'B' | 'tie' | null;
  playerChoices: Record<string, 'A' | 'B'>;
  roundDeltas: Record<string, number>;
}

export function createDilemmaGame(
  totalRounds: number,
  now: number
): InternalDilemmaGame {
  const deck = pickDeck(DILEMMA_PROMPTS, totalRounds);
  return {
    gameId: 'dilemma',
    phase: 'intro',
    round: 1,
    totalRounds: deck.length,
    phaseEndsAt: now + INTRO_DURATION_MS,
    playingStartedAt: null,
    deck,
    submissions: {},
    countsA: 0,
    countsB: 0,
    majorityChoice: null,
    playerChoices: {},
    roundDeltas: {},
  };
}

export function startDilemmaPlaying(
  instance: InternalDilemmaGame,
  now: number
): void {
  instance.phase = 'playing';
  instance.playingStartedAt = now;
  instance.phaseEndsAt = now + DILEMMA_PLAY_DURATION_MS;
}

export function submitDilemmaAction(
  instance: InternalDilemmaGame,
  player: Player,
  action: Extract<GameActionPayload, { gameId: 'dilemma' }>
): { ok: boolean; error?: string } {
  if (instance.phase !== 'playing') {
    return { ok: false, error: 'Şu anda seçim yapılamaz.' };
  }
  if (instance.submissions[player.id] !== undefined) {
    return { ok: false, error: 'Bu turda zaten seçimini yaptın.' };
  }
  if (action.choice !== 'A' && action.choice !== 'B') {
    return { ok: false, error: 'Geçersiz seçim.' };
  }
  instance.submissions[player.id] = action.choice;
  return { ok: true };
}

export function revealDilemmaRound(
  instance: InternalDilemmaGame,
  players: Player[]
): void {
  let countsA = 0;
  let countsB = 0;
  const playerChoices: Record<string, 'A' | 'B'> = {};

  for (const [playerId, choice] of Object.entries(instance.submissions)) {
    playerChoices[playerId] = choice;
    if (choice === 'A') countsA += 1;
    else countsB += 1;
  }

  let majorityChoice: 'A' | 'B' | 'tie' | null = null;
  if (countsA === 0 && countsB === 0) {
    majorityChoice = null;
  } else if (countsA === countsB) {
    majorityChoice = 'tie';
  } else {
    majorityChoice = countsA > countsB ? 'A' : 'B';
  }

  const roundDeltas: Record<string, number> = {};
  for (const player of players) {
    const choice = playerChoices[player.id];
    if (!choice || majorityChoice === null) {
      roundDeltas[player.id] = 0;
    } else if (majorityChoice === 'tie') {
      roundDeltas[player.id] = 400;
    } else if (choice === majorityChoice) {
      roundDeltas[player.id] = 600;
    } else {
      roundDeltas[player.id] = 150;
    }
  }

  instance.countsA = countsA;
  instance.countsB = countsB;
  instance.majorityChoice = majorityChoice;
  instance.playerChoices = playerChoices;
  instance.roundDeltas = roundDeltas;
  instance.phase = 'reveal';
  instance.phaseEndsAt = null;
  applyRoundDeltas(players, roundDeltas);
}

export function nextDilemmaRound(
  instance: InternalDilemmaGame,
  now: number
): void {
  instance.round += 1;
  instance.phase = 'intro';
  instance.phaseEndsAt = now + INTRO_DURATION_MS;
  instance.playingStartedAt = null;
  instance.submissions = {};
  instance.countsA = 0;
  instance.countsB = 0;
  instance.majorityChoice = null;
  instance.playerChoices = {};
  instance.roundDeltas = {};
}

export function getDilemmaPublicState(
  instance: InternalDilemmaGame
): DilemmaGameState {
  const current = instance.deck[instance.round - 1];
  const isRevealed =
    instance.phase === 'reveal' || instance.phase === 'finished';

  return {
    gameId: 'dilemma',
    phase: instance.phase,
    round: instance.round,
    totalRounds: instance.totalRounds,
    phaseEndsAt: instance.phaseEndsAt,
    answeredPlayerIds: Object.keys(instance.submissions),
    roundDeltas: isRevealed ? { ...instance.roundDeltas } : {},
    question: current.question,
    optionA: current.optionA,
    optionB: current.optionB,
    countsA: isRevealed ? instance.countsA : 0,
    countsB: isRevealed ? instance.countsB : 0,
    majorityChoice: isRevealed ? instance.majorityChoice : null,
    playerChoices: isRevealed ? { ...instance.playerChoices } : {},
  };
}
