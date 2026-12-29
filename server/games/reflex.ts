import type {
  GameActionPayload,
  GamePhase,
  Player,
  ReflexGameState,
  ReflexMode,
  ReflexResult,
} from '../../shared/types';
import { INTRO_DURATION_MS, applyRoundDeltas, randomInt } from './utils';

export const REFLEX_GREEN_LIGHT_WINDOW_MS = 12000;
export const REFLEX_STOPWATCH_DURATION_MS = 14000;
export const REFLEX_STOPWATCH_HIDE_AFTER_MS = 1500;
export const REFLEX_STOPWATCH_TARGET_MS = 5000;
const GREEN_LIGHT_GRACE_MS = 150;

interface ReflexSubmission {
  valueMs: number;
  falseStart: boolean;
  submittedAt: number;
}

export interface InternalReflexGame {
  gameId: 'reflex';
  phase: GamePhase;
  round: number;
  totalRounds: number;
  phaseEndsAt: number | null;
  playingStartedAt: number | null;
  mode: ReflexMode;
  instruction: string;
  goAt: number | null;
  hideAfterMs: number | null;
  targetMs: number | null;
  submissions: Record<string, ReflexSubmission>;
  results: ReflexResult[];
  roundDeltas: Record<string, number>;
}

function getModeForRound(round: number): ReflexMode {
  return round % 2 === 1 ? 'green-light' : 'blind-stopwatch';
}

function getInstructionForMode(mode: ReflexMode): string {
  if (mode === 'green-light') {
    return 'Ekran YEŞİL olduğunda olabildiğince hızlı bas! Erken basan yanar.';
  }
  return 'Kronometre 1.5 saniye sonra gizlenir. Tam 5.00 saniyede durdur!';
}

function pointsForRank(rank: number): number {
  if (rank === 1) return 1000;
  if (rank === 2) return 750;
  if (rank === 3) return 550;
  return 300;
}

export function createReflexGame(
  totalRounds: number,
  now: number
): InternalReflexGame {
  const safeRounds = Math.max(1, Math.floor(totalRounds));
  const mode = getModeForRound(1);
  return {
    gameId: 'reflex',
    phase: 'intro',
    round: 1,
    totalRounds: safeRounds,
    phaseEndsAt: now + INTRO_DURATION_MS,
    playingStartedAt: null,
    mode,
    instruction: getInstructionForMode(mode),
    goAt: null,
    hideAfterMs: mode === 'blind-stopwatch' ? REFLEX_STOPWATCH_HIDE_AFTER_MS : null,
    targetMs: mode === 'blind-stopwatch' ? REFLEX_STOPWATCH_TARGET_MS : null,
    submissions: {},
    results: [],
    roundDeltas: {},
  };
}

export function startReflexPlaying(instance: InternalReflexGame, now: number): void {
  instance.phase = 'playing';
  instance.playingStartedAt = now;
  if (instance.mode === 'green-light') {
    const goAt = now + randomInt(2200, 4800);
    instance.goAt = goAt;
    instance.hideAfterMs = null;
    instance.targetMs = null;
    instance.phaseEndsAt = goAt + REFLEX_GREEN_LIGHT_WINDOW_MS;
  } else {
    instance.goAt = null;
    instance.hideAfterMs = REFLEX_STOPWATCH_HIDE_AFTER_MS;
    instance.targetMs = REFLEX_STOPWATCH_TARGET_MS;
    instance.phaseEndsAt = now + REFLEX_STOPWATCH_DURATION_MS;
  }
}

export function submitReflexAction(
  instance: InternalReflexGame,
  player: Player,
  action: Extract<GameActionPayload, { gameId: 'reflex' }>,
  now: number
): { ok: boolean; error?: string } {
  if (instance.phase !== 'playing') {
    return { ok: false, error: 'Şu anda hamle yapılamaz.' };
  }
  if (instance.submissions[player.id] !== undefined) {
    return { ok: false, error: 'Bu turda zaten bastın.' };
  }

  let falseStart = Boolean(action.falseStart);
  let valueMs = Number.isFinite(action.valueMs)
    ? Math.max(0, Math.round(action.valueMs))
    : 0;

  if (instance.mode === 'green-light') {
    if (instance.goAt === null || now < instance.goAt - GREEN_LIGHT_GRACE_MS) {
      falseStart = true;
      valueMs = 0;
    } else if (!falseStart) {
      const serverElapsed = Math.max(0, Math.round(now - instance.goAt));
      // Guard against obviously impossible negative/huge spoofed values
      if (valueMs <= 0) {
        valueMs = serverElapsed;
      } else {
        valueMs = Math.min(valueMs, REFLEX_GREEN_LIGHT_WINDOW_MS);
      }
    }
  } else {
    // blind-stopwatch
    valueMs = Math.min(valueMs, REFLEX_STOPWATCH_DURATION_MS);
  }

  instance.submissions[player.id] = {
    valueMs: falseStart ? 0 : valueMs,
    falseStart,
    submittedAt: now,
  };
  return { ok: true };
}

export function revealReflexRound(
  instance: InternalReflexGame,
  players: Player[]
): void {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const validEntries: Array<{
    player: Player;
    valueMs: number;
    deltaMs: number;
    scoreMetric: number;
  }> = [];
  const falseStartEntries: Player[] = [];

  for (const [playerId, sub] of Object.entries(instance.submissions)) {
    const player = playerMap.get(playerId);
    if (!player) continue;
    if (sub.falseStart) {
      falseStartEntries.push(player);
      continue;
    }
    const deltaMs =
      instance.mode === 'green-light'
        ? sub.valueMs
        : sub.valueMs - REFLEX_STOPWATCH_TARGET_MS;
    const scoreMetric =
      instance.mode === 'green-light' ? sub.valueMs : Math.abs(deltaMs);
    validEntries.push({
      player,
      valueMs: sub.valueMs,
      deltaMs,
      scoreMetric,
    });
  }

  validEntries.sort((a, b) => a.scoreMetric - b.scoreMetric);

  const results: ReflexResult[] = [];
  const roundDeltas: Record<string, number> = {};
  for (const p of players) {
    roundDeltas[p.id] = 0;
  }

  let currentRank = 0;
  let prevMetric: number | null = null;
  for (let i = 0; i < validEntries.length; i++) {
    const entry = validEntries[i];
    if (prevMetric === null || entry.scoreMetric !== prevMetric) {
      currentRank = i + 1;
      prevMetric = entry.scoreMetric;
    }
    const pts = pointsForRank(currentRank);
    roundDeltas[entry.player.id] = pts;
    results.push({
      playerId: entry.player.id,
      playerName: entry.player.name,
      avatar: entry.player.avatar,
      valueMs: entry.valueMs,
      deltaMs: entry.deltaMs,
      falseStart: false,
      rank: currentRank,
      points: pts,
    });
  }

  const falseStartRank = validEntries.length + 1;
  for (const player of falseStartEntries) {
    roundDeltas[player.id] = 0;
    results.push({
      playerId: player.id,
      playerName: player.name,
      avatar: player.avatar,
      valueMs: 0,
      deltaMs: 0,
      falseStart: true,
      rank: falseStartRank,
      points: 0,
    });
  }

  instance.results = results;
  instance.roundDeltas = roundDeltas;
  instance.phase = 'reveal';
  instance.phaseEndsAt = null;
  applyRoundDeltas(players, roundDeltas);
}

export function nextReflexRound(instance: InternalReflexGame, now: number): void {
  instance.round += 1;
  const mode = getModeForRound(instance.round);
  instance.mode = mode;
  instance.instruction = getInstructionForMode(mode);
  instance.phase = 'intro';
  instance.phaseEndsAt = now + INTRO_DURATION_MS;
  instance.playingStartedAt = null;
  instance.goAt = null;
  instance.hideAfterMs =
    mode === 'blind-stopwatch' ? REFLEX_STOPWATCH_HIDE_AFTER_MS : null;
  instance.targetMs =
    mode === 'blind-stopwatch' ? REFLEX_STOPWATCH_TARGET_MS : null;
  instance.submissions = {};
  instance.results = [];
  instance.roundDeltas = {};
}

export function getReflexPublicState(
  instance: InternalReflexGame
): ReflexGameState {
  const isRevealed =
    instance.phase === 'reveal' || instance.phase === 'finished';

  return {
    gameId: 'reflex',
    phase: instance.phase,
    round: instance.round,
    totalRounds: instance.totalRounds,
    phaseEndsAt: instance.phaseEndsAt,
    answeredPlayerIds: Object.keys(instance.submissions),
    roundDeltas: isRevealed ? { ...instance.roundDeltas } : {},
    mode: instance.mode,
    instruction: instance.instruction,
    goAt: instance.goAt,
    hideAfterMs: instance.hideAfterMs,
    targetMs: instance.targetMs,
    results: isRevealed ? instance.results.map((r) => ({ ...r })) : [],
  };
}
