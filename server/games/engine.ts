import type {
  ActiveGameState,
  GameActionPayload,
  GameId,
  Player,
} from '../../shared/types';
import { getGameMeta } from '../data/gameCatalog';
import {
  createDilemmaGame,
  getDilemmaPublicState,
  nextDilemmaRound,
  revealDilemmaRound,
  startDilemmaPlaying,
  submitDilemmaAction,
  type InternalDilemmaGame,
} from './dilemma';
import {
  createEmojiGuessGame,
  getEmojiGuessPublicState,
  nextEmojiGuessRound,
  revealEmojiGuessRound,
  startEmojiGuessPlaying,
  submitEmojiGuessAction,
  type InternalEmojiGuessGame,
} from './emojiGuess';
import {
  createMostLikelyGame,
  getMostLikelyPublicState,
  nextMostLikelyRound,
  revealMostLikelyRound,
  startMostLikelyPlaying,
  submitMostLikelyAction,
  type InternalMostLikelyGame,
} from './mostLikely';
import {
  createReflexGame,
  getReflexPublicState,
  nextReflexRound,
  revealReflexRound,
  startReflexPlaying,
  submitReflexAction,
  type InternalReflexGame,
} from './reflex';
import {
  advanceTombala,
  ensureTombalaPlayer as ensureTombalaPlayerInternal,
  getPublicTombalaState,
  handleTombalaAction,
  resetTombalaBag as resetTombalaBagInternal,
  setTombalaAutoDraw as setTombalaAutoDrawInternal,
  startTombala,
  tickTombala,
  type InternalTombalaGame,
} from './tombala';
import {
  createTriviaGame,
  getTriviaPublicState,
  nextTriviaRound,
  revealTriviaRound,
  startTriviaPlaying,
  submitTriviaAction,
  type InternalTriviaGame,
} from './trivia';
import { getConnectedPlayerIds, resetRoundPlayerDeltas } from './utils';

export type InternalGameInstance =
  | InternalTombalaGame
  | InternalTriviaGame
  | InternalMostLikelyGame
  | InternalReflexGame
  | InternalDilemmaGame
  | InternalEmojiGuessGame;

export function startGame(
  gameId: GameId,
  players: Player[],
  totalRounds?: number,
  now: number = Date.now()
): InternalGameInstance {
  const meta = getGameMeta(gameId);
  const rounds =
    typeof totalRounds === 'number' && Number.isFinite(totalRounds)
      ? Math.max(1, Math.min(20, Math.floor(totalRounds)))
      : meta.roundsDefault;

  // Reset per-game streak & last round delta while keeping cumulative room scores
  for (const p of players) {
    p.lastDelta = 0;
    p.streak = 0;
  }

  switch (gameId) {
    case 'tombala':
      return startTombala(players, now);
    case 'trivia':
      return createTriviaGame(rounds, now);
    case 'most-likely':
      return createMostLikelyGame(rounds, now);
    case 'reflex':
      return createReflexGame(rounds, now);
    case 'dilemma':
      return createDilemmaGame(rounds, now);
    case 'emoji-guess':
      return createEmojiGuessGame(rounds, now);
  }
}

export function resetTombalaBag(
  instance: InternalGameInstance,
  players: Player[]
): boolean {
  if (instance.gameId !== 'tombala') return false;
  resetTombalaBagInternal(instance, players);
  return true;
}

export function ensureTombalaPlayer(
  instance: InternalGameInstance,
  player: Player
): boolean {
  if (instance.gameId !== 'tombala') return false;
  return ensureTombalaPlayerInternal(instance, player);
}

export function setTombalaAutoDraw(
  instance: InternalGameInstance,
  enabled: boolean,
  intervalMs?: number,
  now: number = Date.now()
): { ok: boolean; error?: string } {
  if (instance.gameId !== 'tombala') {
    return { ok: false, error: 'Aktif oyun Tombala değil.' };
  }
  return setTombalaAutoDrawInternal(instance, enabled, intervalMs, now);
}

export function areAllConnectedAnswered(
  instance: InternalGameInstance,
  players: Player[]
): boolean {
  if (instance.gameId === 'tombala') return false;
  if (instance.phase !== 'playing') return false;
  const connectedIds = getConnectedPlayerIds(players);
  if (connectedIds.length === 0) return false;
  return connectedIds.every((id) => instance.submissions[id] !== undefined);
}

export function handleAction(
  instance: InternalGameInstance,
  player: Player,
  action: GameActionPayload,
  players: Player[],
  now: number = Date.now()
): { ok: boolean; error?: string; allAnswered?: boolean } {
  if (action.gameId !== instance.gameId) {
    return { ok: false, error: 'Aktif oyunla eşleşmeyen hamle.' };
  }

  if (instance.gameId === 'tombala') {
    return handleTombalaAction(
      instance,
      player,
      action as Extract<GameActionPayload, { gameId: 'tombala' }>,
      players,
      now
    );
  }

  let result: { ok: boolean; error?: string };
  switch (instance.gameId) {
    case 'trivia':
      result = submitTriviaAction(
        instance,
        player,
        action as Extract<GameActionPayload, { gameId: 'trivia' }>,
        now
      );
      break;
    case 'most-likely':
      result = submitMostLikelyAction(
        instance,
        player,
        action as Extract<GameActionPayload, { gameId: 'most-likely' }>,
        players
      );
      break;
    case 'reflex':
      result = submitReflexAction(
        instance,
        player,
        action as Extract<GameActionPayload, { gameId: 'reflex' }>,
        now
      );
      break;
    case 'dilemma':
      result = submitDilemmaAction(
        instance,
        player,
        action as Extract<GameActionPayload, { gameId: 'dilemma' }>
      );
      break;
    case 'emoji-guess':
      result = submitEmojiGuessAction(
        instance,
        player,
        action as Extract<GameActionPayload, { gameId: 'emoji-guess' }>,
        now
      );
      break;
  }

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    allAnswered: areAllConnectedAnswered(instance, players),
  };
}

export function advancePhase(
  instance: InternalGameInstance,
  players: Player[],
  now: number = Date.now()
): { finished: boolean } {
  if (instance.gameId === 'tombala') {
    return advanceTombala(instance, players, now);
  }

  if (instance.phase === 'finished') {
    return { finished: true };
  }

  if (instance.phase === 'intro') {
    resetRoundPlayerDeltas(players);
    switch (instance.gameId) {
      case 'trivia':
        startTriviaPlaying(instance, now);
        break;
      case 'most-likely':
        startMostLikelyPlaying(instance, now);
        break;
      case 'reflex':
        startReflexPlaying(instance, now);
        break;
      case 'dilemma':
        startDilemmaPlaying(instance, now);
        break;
      case 'emoji-guess':
        startEmojiGuessPlaying(instance, now);
        break;
    }
    return { finished: false };
  }

  if (instance.phase === 'playing') {
    switch (instance.gameId) {
      case 'trivia':
        revealTriviaRound(instance, players);
        break;
      case 'most-likely':
        revealMostLikelyRound(instance, players);
        break;
      case 'reflex':
        revealReflexRound(instance, players);
        break;
      case 'dilemma':
        revealDilemmaRound(instance, players);
        break;
      case 'emoji-guess':
        revealEmojiGuessRound(instance, players);
        break;
    }
    return { finished: false };
  }

  // phase === 'reveal'
  if (instance.round >= instance.totalRounds) {
    instance.phase = 'finished';
    instance.phaseEndsAt = null;
    return { finished: true };
  }

  resetRoundPlayerDeltas(players);
  switch (instance.gameId) {
    case 'trivia':
      nextTriviaRound(instance, now);
      break;
    case 'most-likely':
      nextMostLikelyRound(instance, now);
      break;
    case 'reflex':
      nextReflexRound(instance, now);
      break;
    case 'dilemma':
      nextDilemmaRound(instance, now);
      break;
    case 'emoji-guess':
      nextEmojiGuessRound(instance, now);
      break;
  }
  return { finished: false };
}

export function tickTimer(
  instance: InternalGameInstance,
  players: Player[],
  now: number = Date.now()
): boolean {
  if (instance.gameId === 'tombala') {
    return tickTombala(instance, players, now);
  }

  if (instance.phase === 'intro') {
    if (instance.phaseEndsAt !== null && now >= instance.phaseEndsAt) {
      advancePhase(instance, players, now);
      return true;
    }
    return false;
  }

  if (instance.phase === 'playing') {
    let changed = false;

    if (
      instance.gameId === 'emoji-guess' &&
      !instance.hintRevealed &&
      instance.hintRevealAt !== null &&
      now >= instance.hintRevealAt
    ) {
      instance.hintRevealed = true;
      changed = true;
    }

    if (instance.phaseEndsAt !== null && now >= instance.phaseEndsAt) {
      advancePhase(instance, players, now);
      return true;
    }

    return changed;
  }

  return false;
}

export function getPublicState(instance: InternalGameInstance): ActiveGameState {
  switch (instance.gameId) {
    case 'tombala':
      return getPublicTombalaState(instance);
    case 'trivia':
      return getTriviaPublicState(instance);
    case 'most-likely':
      return getMostLikelyPublicState(instance);
    case 'reflex':
      return getReflexPublicState(instance);
    case 'dilemma':
      return getDilemmaPublicState(instance);
    case 'emoji-guess':
      return getEmojiGuessPublicState(instance);
  }
}
