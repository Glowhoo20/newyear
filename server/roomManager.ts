import crypto from 'node:crypto';
import type { Server } from 'socket.io';
import {
  PARTY_REACTIONS,
  PLAYER_AVATARS,
  PLAYER_COLORS,
  type ClientToServerEvents,
  type CountdownOverride,
  type GameActionPayload,
  type GameId,
  type Player,
  type ReactionEvent,
  type RoomState,
  type ServerToClientEvents,
} from '../shared/types';
import { GAME_CATALOG } from './data/gameCatalog';
import {
  advancePhase,
  areAllConnectedAnswered,
  ensureTombalaPlayer,
  getPublicState,
  handleAction,
  resetTombalaBag,
  setTombalaAutoDraw,
  startGame as createGameInstance,
  tickTimer,
  type InternalGameInstance,
} from './games/engine';

export type TypedIO = Server<ClientToServerEvents, ServerToClientEvents>;

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 4;
const GAME_TICK_MS = 250;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
const ROOM_MAX_AGE_MS = 12 * 60 * 60 * 1000;
const REACTION_COOLDOWN_MS = 400;
const MAX_NAME_LENGTH = 18;

const VALID_GAME_IDS = new Set<GameId>(GAME_CATALOG.map((g) => g.id));
const VALID_REACTIONS = new Set<string>(PARTY_REACTIONS);

interface InternalRoom {
  roomCode: string;
  hostToken: string;
  hostSocketId: string | null;
  hostConnected: boolean;
  players: Player[];
  playerSockets: Map<string, string>; // playerId -> socketId
  activeGame: InternalGameInstance | null;
  countdown: CountdownOverride;
  createdAt: number;
}

type SocketBinding =
  | { role: 'host'; roomCode: string }
  | { role: 'player'; roomCode: string; playerId: string };

function sanitizeRoomCode(raw: string): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_CODE_LENGTH);
}

function sanitizeName(raw: string): string {
  return String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LENGTH);
}

function sanitizeAvatar(raw: string): string {
  const trimmed = String(raw ?? '').trim();
  if (trimmed.length > 0 && trimmed.length <= 8) return trimmed;
  return PLAYER_AVATARS[0];
}

function sanitizeColor(raw: string): string {
  const trimmed = String(raw ?? '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  return PLAYER_COLORS[0];
}

function disambiguateName(
  desiredName: string,
  players: Player[],
  excludePlayerId?: string
): string {
  const existing = new Set(
    players
      .filter((p) => p.id !== excludePlayerId)
      .map((p) => p.name.toLocaleLowerCase('tr-TR'))
  );

  if (!existing.has(desiredName.toLocaleLowerCase('tr-TR'))) {
    return desiredName;
  }

  let suffix = 2;
  while (suffix < 1000) {
    const suffixText = ` ${suffix}`;
    const baseMax = Math.max(1, MAX_NAME_LENGTH - suffixText.length);
    const candidate = `${desiredName.slice(0, baseMax).trimEnd()}${suffixText}`;
    if (!existing.has(candidate.toLocaleLowerCase('tr-TR'))) {
      return candidate;
    }
    suffix += 1;
  }

  return desiredName;
}

export class RoomManager {
  private readonly io: TypedIO;
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly socketBindings = new Map<string, SocketBinding>();
  private readonly lastReactionAt = new Map<string, number>();
  private readonly tickInterval: ReturnType<typeof setInterval>;
  private readonly cleanupInterval: ReturnType<typeof setInterval>;

  constructor(io: TypedIO) {
    this.io = io;

    this.tickInterval = setInterval(() => {
      this.tickActiveGames();
    }, GAME_TICK_MS);

    this.cleanupInterval = setInterval(() => {
      this.cleanupAbandonedRooms();
    }, CLEANUP_INTERVAL_MS);

    // Avoid keeping Node event loop alive purely for timers during shutdown
    this.tickInterval.unref?.();
    this.cleanupInterval.unref?.();
  }

  public dispose(): void {
    clearInterval(this.tickInterval);
    clearInterval(this.cleanupInterval);
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public getRoomState(roomCode: string): RoomState | null {
    const code = sanitizeRoomCode(roomCode);
    const room = this.rooms.get(code);
    if (!room) return null;
    return this.serializeRoom(room);
  }

  private serializeRoom(room: InternalRoom): RoomState {
    return {
      roomCode: room.roomCode,
      hostConnected: room.hostConnected,
      players: room.players.map((p) => ({ ...p })),
      activeGame: room.activeGame ? getPublicState(room.activeGame) : null,
      countdown: room.countdown,
      createdAt: room.createdAt,
    };
  }

  private broadcastState(room: InternalRoom): void {
    this.io.to(room.roomCode).emit('room:state', this.serializeRoom(room));
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 500; attempt += 1) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
        const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
        code += ROOM_CODE_ALPHABET[idx];
      }
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    throw new Error('Benzersiz oda kodu üretilemedi.');
  }

  private detachSocket(socketId: string): void {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return;
    this.socketBindings.delete(socketId);

    const room = this.rooms.get(binding.roomCode);
    if (!room) return;

    const socket = this.io.sockets.sockets.get(socketId);
    socket?.leave(room.roomCode);

    if (binding.role === 'host') {
      if (room.hostSocketId === socketId) {
        room.hostSocketId = null;
        room.hostConnected = false;
        this.broadcastState(room);
      }
      return;
    }

    const mappedSocketId = room.playerSockets.get(binding.playerId);
    if (mappedSocketId === socketId) {
      room.playerSockets.delete(binding.playerId);
      const player = room.players.find((p) => p.id === binding.playerId);
      if (player) {
        player.connected = false;
        this.broadcastState(room);
      }
    }
  }

  private getHostRoom(socketId: string): InternalRoom | null {
    const binding = this.socketBindings.get(socketId);
    if (!binding || binding.role !== 'host') return null;
    const room = this.rooms.get(binding.roomCode);
    if (!room || room.hostSocketId !== socketId) return null;
    return room;
  }

  private getPlayerContext(
    socketId: string
  ): { room: InternalRoom; player: Player } | null {
    const binding = this.socketBindings.get(socketId);
    if (!binding || binding.role !== 'player') return null;
    const room = this.rooms.get(binding.roomCode);
    if (!room) return null;
    const player = room.players.find((p) => p.id === binding.playerId);
    if (!player) return null;
    return { room, player };
  }

  public createRoom(socketId: string): { roomCode: string; hostToken: string } {
    this.detachSocket(socketId);

    const roomCode = this.generateRoomCode();
    const hostToken = crypto.randomBytes(24).toString('hex');
    const room: InternalRoom = {
      roomCode,
      hostToken,
      hostSocketId: socketId,
      hostConnected: true,
      players: [],
      playerSockets: new Map(),
      activeGame: null,
      countdown: { mode: 'new-year' },
      createdAt: Date.now(),
    };

    this.rooms.set(roomCode, room);
    this.socketBindings.set(socketId, { role: 'host', roomCode });

    const socket = this.io.sockets.sockets.get(socketId);
    socket?.join(roomCode);
    socket?.emit('room:state', this.serializeRoom(room));

    return { roomCode, hostToken };
  }

  public rejoinHost(
    socketId: string,
    rawRoomCode: string,
    hostToken: string
  ): { ok: boolean; error?: string } {
    const roomCode = sanitizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, error: 'Oda bulunamadı veya süresi doldu.' };
    }
    if (!hostToken || room.hostToken !== hostToken) {
      return { ok: false, error: 'Geçersiz host oturum anahtarı.' };
    }

    const previousHostSocketId = room.hostSocketId;
    if (previousHostSocketId && previousHostSocketId !== socketId) {
      this.socketBindings.delete(previousHostSocketId);
      const prevSocket = this.io.sockets.sockets.get(previousHostSocketId);
      prevSocket?.leave(roomCode);
    }

    this.detachSocket(socketId);

    room.hostSocketId = socketId;
    room.hostConnected = true;
    this.socketBindings.set(socketId, { role: 'host', roomCode });

    const socket = this.io.sockets.sockets.get(socketId);
    socket?.join(roomCode);
    this.broadcastState(room);

    return { ok: true };
  }

  public joinPlayer(
    socketId: string,
    payload: {
      roomCode: string;
      playerId?: string;
      name: string;
      avatar: string;
      color: string;
    }
  ): { ok: boolean; playerId?: string; roomCode?: string; error?: string } {
    const roomCode = sanitizeRoomCode(payload.roomCode);
    if (roomCode.length !== ROOM_CODE_LENGTH) {
      return { ok: false, error: 'Lütfen 4 haneli geçerli bir oda kodu girin.' };
    }

    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, error: 'Oda bulunamadı. QR kodu veya oda kodunu kontrol et.' };
    }

    const cleanedName = sanitizeName(payload.name);
    if (!cleanedName) {
      return { ok: false, error: 'Lütfen bir takma ad girin.' };
    }

    const avatar = sanitizeAvatar(payload.avatar);
    const color = sanitizeColor(payload.color);

    const existingPlayer = payload.playerId
      ? room.players.find((p) => p.id === payload.playerId)
      : undefined;

    if (existingPlayer) {
      const prevSocketId = room.playerSockets.get(existingPlayer.id);
      if (prevSocketId && prevSocketId !== socketId) {
        this.socketBindings.delete(prevSocketId);
        const prevSocket = this.io.sockets.sockets.get(prevSocketId);
        prevSocket?.leave(roomCode);
      }

      this.detachSocket(socketId);

      existingPlayer.name = disambiguateName(cleanedName, room.players, existingPlayer.id);
      existingPlayer.avatar = avatar;
      existingPlayer.color = color;
      existingPlayer.connected = true;

      room.playerSockets.set(existingPlayer.id, socketId);
      this.socketBindings.set(socketId, {
        role: 'player',
        roomCode,
        playerId: existingPlayer.id,
      });

      if (room.activeGame?.gameId === 'tombala') {
        ensureTombalaPlayer(room.activeGame, existingPlayer);
      }

      const socket = this.io.sockets.sockets.get(socketId);
      socket?.join(roomCode);
      this.broadcastState(room);

      return { ok: true, playerId: existingPlayer.id, roomCode };
    }

    this.detachSocket(socketId);

    const newPlayerId = crypto.randomUUID();
    const finalName = disambiguateName(cleanedName, room.players);
    const newPlayer: Player = {
      id: newPlayerId,
      name: finalName,
      avatar,
      color,
      score: 0,
      lastDelta: 0,
      connected: true,
      streak: 0,
    };

    room.players.push(newPlayer);
    room.playerSockets.set(newPlayerId, socketId);
    this.socketBindings.set(socketId, {
      role: 'player',
      roomCode,
      playerId: newPlayerId,
    });

    if (room.activeGame?.gameId === 'tombala') {
      ensureTombalaPlayer(room.activeGame, newPlayer);
    }

    const socket = this.io.sockets.sockets.get(socketId);
    socket?.join(roomCode);
    this.broadcastState(room);

    return { ok: true, playerId: newPlayerId, roomCode };
  }

  public startGame(socketId: string, gameId: GameId, rounds?: number): void {
    const room = this.getHostRoom(socketId);
    if (!room) {
      this.io.to(socketId).emit('room:error', 'Oyun başlatmak için host yetkisi gerekli.');
      return;
    }

    if (!VALID_GAME_IDS.has(gameId)) {
      this.io.to(socketId).emit('room:error', 'Geçersiz oyun seçimi.');
      return;
    }

    room.activeGame = createGameInstance(gameId, room.players, rounds, Date.now());
    this.broadcastState(room);
  }

  public nextPhase(socketId: string): void {
    const room = this.getHostRoom(socketId);
    if (!room || !room.activeGame) return;

    advancePhase(room.activeGame, room.players, Date.now());
    this.broadcastState(room);
  }

  public endGame(socketId: string): void {
    const room = this.getHostRoom(socketId);
    if (!room) return;

    room.activeGame = null;
    this.broadcastState(room);
  }

  public resetTombala(socketId: string): { ok: boolean; error?: string } {
    const room = this.getHostRoom(socketId);
    if (!room) {
      return { ok: false, error: 'Torbayı sıfırlamak için host yetkisi gerekli.' };
    }
    if (!room.activeGame || room.activeGame.gameId !== 'tombala') {
      return { ok: false, error: 'Şu anda aktif bir Tombala oyunu yok.' };
    }

    resetTombalaBag(room.activeGame, room.players);
    this.broadcastState(room);
    return { ok: true };
  }

  public setTombalaAuto(
    socketId: string,
    enabled: boolean,
    intervalMs?: number
  ): { ok: boolean; error?: string } {
    const room = this.getHostRoom(socketId);
    if (!room) {
      return { ok: false, error: 'Otomatik çekim için host yetkisi gerekli.' };
    }
    if (!room.activeGame || room.activeGame.gameId !== 'tombala') {
      return { ok: false, error: 'Şu anda aktif bir Tombala oyunu yok.' };
    }

    const res = setTombalaAutoDraw(
      room.activeGame,
      Boolean(enabled),
      intervalMs,
      Date.now()
    );
    if (res.ok) {
      this.broadcastState(room);
    }
    return res;
  }

  public setCountdown(socketId: string, override: CountdownOverride): void {
    const room = this.getHostRoom(socketId);
    if (!room || !override) return;

    if (override.mode === 'new-year') {
      room.countdown = { mode: 'new-year' };
      this.broadcastState(room);
      return;
    }

    if (
      override.mode === 'demo' &&
      typeof override.targetEpochMs === 'number' &&
      Number.isFinite(override.targetEpochMs)
    ) {
      room.countdown = {
        mode: 'demo',
        targetEpochMs: Math.round(override.targetEpochMs),
      };
      this.broadcastState(room);
    }
  }

  public adjustScore(socketId: string, playerId: string, delta: number): void {
    const room = this.getHostRoom(socketId);
    if (!room || typeof delta !== 'number' || !Number.isFinite(delta)) return;

    const player = room.players.find((p) => p.id === playerId);
    if (!player) return;

    const roundedDelta = Math.round(delta);
    const nextScore = Math.max(0, player.score + roundedDelta);
    player.lastDelta = nextScore - player.score;
    player.score = nextScore;
    this.broadcastState(room);
  }

  public kickPlayer(socketId: string, playerId: string): void {
    const room = this.getHostRoom(socketId);
    if (!room) return;

    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return;

    room.players.splice(idx, 1);

    const targetSocketId = room.playerSockets.get(playerId);
    if (targetSocketId) {
      room.playerSockets.delete(playerId);
      this.socketBindings.delete(targetSocketId);
      const targetSocket = this.io.sockets.sockets.get(targetSocketId);
      if (targetSocket) {
        targetSocket.emit('room:kicked', 'Host tarafından odadan çıkarıldın.');
        targetSocket.leave(room.roomCode);
      }
    }

    if (
      room.activeGame &&
      room.activeGame.phase === 'playing' &&
      areAllConnectedAnswered(room.activeGame, room.players)
    ) {
      advancePhase(room.activeGame, room.players, Date.now());
    }

    this.broadcastState(room);
  }

  public submitAction(
    socketId: string,
    action: GameActionPayload
  ): { ok: boolean; error?: string } {
    const ctx = this.getPlayerContext(socketId);
    if (!ctx) {
      return { ok: false, error: 'Bir odaya bağlı değilsin.' };
    }

    const { room, player } = ctx;
    if (!room.activeGame) {
      return { ok: false, error: 'Şu anda aktif bir oyun yok.' };
    }

    const now = Date.now();
    const res = handleAction(room.activeGame, player, action, room.players, now);
    if (!res.ok) {
      return { ok: false, error: res.error };
    }

    if (res.allAnswered) {
      advancePhase(room.activeGame, room.players, now);
    }

    this.broadcastState(room);
    return { ok: true };
  }

  public sendReaction(socketId: string, emoji: string): void {
    if (!VALID_REACTIONS.has(emoji)) return;

    const ctx = this.getPlayerContext(socketId);
    if (!ctx) return;

    const now = Date.now();
    const lastSent = this.lastReactionAt.get(socketId) ?? 0;
    if (now - lastSent < REACTION_COOLDOWN_MS) return;
    this.lastReactionAt.set(socketId, now);

    const { room, player } = ctx;
    const reaction: ReactionEvent = {
      id: crypto.randomUUID(),
      playerName: player.name,
      avatar: player.avatar,
      emoji,
      timestamp: now,
    };

    this.io.to(room.roomCode).emit('room:reaction', reaction);
  }

  public handleDisconnect(socketId: string): void {
    this.lastReactionAt.delete(socketId);
    this.detachSocket(socketId);
  }

  private tickActiveGames(): void {
    const now = Date.now();
    for (const room of this.rooms.values()) {
      if (!room.activeGame) continue;
      if (tickTimer(room.activeGame, room.players, now)) {
        this.broadcastState(room);
      }
    }
  }

  private cleanupAbandonedRooms(): void {
    const now = Date.now();
    for (const [roomCode, room] of this.rooms.entries()) {
      const nobodyConnected =
        !room.hostConnected && room.players.every((p) => !p.connected);
      if (nobodyConnected && now - room.createdAt > ROOM_MAX_AGE_MS) {
        this.rooms.delete(roomCode);
      }
    }
  }
}
