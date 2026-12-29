import type { Player } from '../../shared/types';

export const INTRO_DURATION_MS = 3000;

export function shuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function pickDeck<T>(items: readonly T[], count: number): T[] {
  const safeCount = Math.max(1, Math.floor(count));
  const result: T[] = [];
  while (result.length < safeCount) {
    result.push(...shuffle(items));
  }
  return result.slice(0, safeCount);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function resetRoundPlayerDeltas(players: Player[]): void {
  for (const p of players) {
    p.lastDelta = 0;
  }
}

export function applyRoundDeltas(
  players: Player[],
  deltas: Record<string, number>
): void {
  for (const p of players) {
    const d = deltas[p.id] ?? 0;
    p.score += d;
    p.lastDelta = d;
  }
}

export function getConnectedPlayerIds(players: Player[]): string[] {
  return players.filter((p) => p.connected).map((p) => p.id);
}
