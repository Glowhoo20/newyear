import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '../shared/types';
import { GAME_CATALOG } from './data/gameCatalog';
import { getLanIps } from './network';
import { RoomManager } from './roomManager';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT) || (isProduction ? 3000 : 3001);
const host = '0.0.0.0';

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: true,
    credentials: true,
  },
});

const roomManager = new RoomManager(io);

app.get('/api/network-info', (_req, res) => {
  res.json({
    lanIps: getLanIps(),
    port,
  });
});

app.get('/api/games', (_req, res) => {
  res.json(GAME_CATALOG);
});

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
]);

app.get('/api/youtube/oembed', async (req, res) => {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  if (!rawUrl) {
    res.status(400).json({ ok: false, error: 'Geçersiz YouTube adresi.' });
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    res.status(400).json({ ok: false, error: 'Geçersiz YouTube adresi.' });
    return;
  }

  if (
    (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
    !ALLOWED_YOUTUBE_HOSTS.has(parsed.hostname.toLowerCase())
  ) {
    res.status(400).json({ ok: false, error: 'Geçersiz YouTube adresi.' });
    return;
  }

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.toString())}&format=json`;
    const response = await fetch(oembedUrl, {
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) {
      res.status(200).json({ ok: false, error: 'Video bilgisi alınamadı.' });
      return;
    }

    const data = (await response.json()) as {
      title?: unknown;
      author_name?: unknown;
      thumbnail_url?: unknown;
    };

    if (typeof data?.title !== 'string' || !data.title.trim()) {
      res.status(200).json({ ok: false, error: 'Video bilgisi alınamadı.' });
      return;
    }

    res.status(200).json({
      ok: true,
      title: data.title,
      authorName: typeof data.author_name === 'string' ? data.author_name : undefined,
      thumbnailUrl:
        typeof data.thumbnail_url === 'string' ? data.thumbnail_url : undefined,
    });
  } catch {
    res.status(200).json({ ok: false, error: 'Video bilgisi alınamadı.' });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    rooms: roomManager.getRoomCount(),
  });
});

if (isProduction) {
  const distDir = path.resolve(__dirname, '../dist');
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

io.on('connection', (socket) => {
  socket.on('host:create-room', (callback) => {
    const result = roomManager.createRoom(socket.id);
    if (typeof callback === 'function') {
      callback(result);
    }
  });

  socket.on('host:rejoin-room', (payload, callback) => {
    const result = roomManager.rejoinHost(
      socket.id,
      payload?.roomCode ?? '',
      payload?.hostToken ?? ''
    );
    if (typeof callback === 'function') {
      callback(result);
    }
  });

  socket.on('host:start-game', (payload) => {
    if (!payload?.gameId) return;
    roomManager.startGame(socket.id, payload.gameId, payload.rounds);
  });

  socket.on('host:next-phase', () => {
    roomManager.nextPhase(socket.id);
  });

  socket.on('host:end-game', () => {
    roomManager.endGame(socket.id);
  });

  socket.on('host:tombala-reset', () => {
    const res = roomManager.resetTombala(socket.id);
    if (!res.ok && res.error) {
      socket.emit('room:error', res.error);
    }
  });

  socket.on('host:tombala-auto', (payload) => {
    const res = roomManager.setTombalaAuto(
      socket.id,
      Boolean(payload?.enabled),
      payload?.intervalMs
    );
    if (!res.ok && res.error) {
      socket.emit('room:error', res.error);
    }
  });

  socket.on('host:set-countdown', (override) => {
    roomManager.setCountdown(socket.id, override);
  });

  socket.on('host:adjust-score', (payload) => {
    if (!payload?.playerId) return;
    roomManager.adjustScore(socket.id, payload.playerId, payload.delta);
  });

  socket.on('host:kick-player', (payload) => {
    if (!payload?.playerId) return;
    roomManager.kickPlayer(socket.id, payload.playerId);
  });

  socket.on('player:join-room', (payload, callback) => {
    const result = roomManager.joinPlayer(socket.id, {
      roomCode: payload?.roomCode ?? '',
      playerId: payload?.playerId,
      name: payload?.name ?? '',
      avatar: payload?.avatar ?? '',
      color: payload?.color ?? '',
    });
    if (typeof callback === 'function') {
      callback(result);
    }
  });

  socket.on('player:submit-action', (action, callback) => {
    if (!action || typeof action !== 'object') {
      if (typeof callback === 'function') {
        callback({ ok: false, error: 'Geçersiz hamle verisi.' });
      }
      return;
    }
    const result = roomManager.submitAction(socket.id, action);
    if (typeof callback === 'function') {
      callback(result);
    }
  });

  socket.on('player:send-reaction', (payload) => {
    if (!payload?.emoji) return;
    roomManager.sendReaction(socket.id, payload.emoji);
  });

  socket.on('disconnect', () => {
    roomManager.handleDisconnect(socket.id);
  });
});

httpServer.listen(port, host, () => {
  const lanIps = getLanIps();
  console.log('');
  console.log('==============================================');
  console.log('  Yilbasi 2027 Parti Sunucusu Hazir!');
  console.log(`  Mod   : ${isProduction ? 'production' : 'development'}`);
  console.log(`  Local : http://localhost:${port}`);
  if (lanIps.length > 0) {
    for (const ip of lanIps) {
      console.log(`  LAN   : http://${ip}:${port}`);
    }
  } else {
    console.log('  LAN   : (Aktif IPv4 ag arayuzu bulunamadi)');
  }
  console.log('==============================================');
  console.log('');
});

function shutdown() {
  roomManager.dispose();
  io.close(() => {
    httpServer.close(() => {
      process.exit(0);
    });
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
