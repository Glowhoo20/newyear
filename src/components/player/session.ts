export const PLAYER_SESSION_KEY = 'yilbasi-2027-player';

export interface PlayerSession {
  playerId: string;
  roomCode: string;
  name: string;
  avatar: string;
  color: string;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export function loadPlayerSession(): PlayerSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PLAYER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerSession>;
    if (
      typeof parsed.playerId === 'string' &&
      parsed.playerId.trim().length > 0 &&
      typeof parsed.roomCode === 'string' &&
      parsed.roomCode.trim().length === 4 &&
      typeof parsed.name === 'string' &&
      parsed.name.trim().length > 0 &&
      typeof parsed.avatar === 'string' &&
      typeof parsed.color === 'string'
    ) {
      return {
        playerId: parsed.playerId,
        roomCode: normalizeRoomCode(parsed.roomCode),
        name: parsed.name.trim(),
        avatar: parsed.avatar,
        color: parsed.color,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function savePlayerSession(session: PlayerSession): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLAYER_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

export function clearPlayerSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PLAYER_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function triggerHaptic(pattern: number | number[] = 15): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported environments
  }
}
