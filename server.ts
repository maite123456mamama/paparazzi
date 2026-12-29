import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  ActiveEvent,
  AvatarKey,
  AwardItem,
  CaptureRecord,
  ClientMessage,
  EventType,
  FeedItem,
  GamePhase,
  GameSummary,
  PublicPlayer,
  Role,
  RoomSettings,
  RoomSnapshot,
  ServerMessage,
  ToastPayload,
} from './src/shared/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Hollywood 1969 curated copy decks
const HOLLYWOOD_ALIASES = [
  'Sombra de Laurel',
  'Estrella de Sunset',
  'Ícono de Cinerama',
  'Doble de Acción',
  'Voz de Vinyl',
  'Musa de Mulholland',
  'Rostro de Technicolor',
  'Galán de Rodeo Drive',
  'Pluma del Boulevard',
  'Lente de Beverly',
  'Ángel de Chateau',
  'Diva de Malibu',
  'Proyector de Medianoche',
  'Rey del Autocine',
  'Brillo de Marquesina',
  'Leyenda de Bel-Air',
];

const PAPARAZZI_MISSIONS = [
  'Consigue una foto mientras la celebridad sostiene un vaso o bebida.',
  'Logra una captura sin que la celebridad mire hacia tu dirección.',
  'Toma una foto desde lejos usando al menos otro invitado en el encuadre.',
  'Haz una foto durante los últimos 2 minutos o durante un Boletín de Sunset Strip.',
  'Disimula con el teléfono horizontal como si leyeras un mensaje antes de disparar.',
];

const CELEBRITY_MISSIONS = [
  'Haz una pose icónica de película durante 4 segundos sin que te atrapen.',
  'Brinda con alguien del grupo mencionando una película o actor clásico.',
  'Cambia de esquina o grupo de conversación al menos dos veces sin ser captado.',
  'Mantén la espalda hacia las zonas más concurridas durante 30 segundos.',
  'Haz que otro invitado diga la palabra "foto" o "cámara" sin decirla tú.',
];

const EVENT_POOL: Array<{ type: EventType; title: string; description: string; durationSec: number }> = [
  {
    type: 'red_carpet',
    title: 'Alfombra Roja',
    description: '¡Todas las fotos confirmadas valen el DOBLE durante 60 segundos!',
    durationSec: 60,
  },
  {
    type: 'blackout',
    title: 'Apagón en el Teatro',
    description: 'Sin tiempo de espera entre disparos y alertas discretas por 45 segundos.',
    durationSec: 45,
  },
  {
    type: 'scandal',
    title: 'Escándalo de Portada',
    description: 'Momento crítico: las fotos con imagen real otorgan +2 puntos extra.',
    durationSec: 45,
  },
  {
    type: 'hotline',
    title: 'Línea Caliente',
    description: 'Todas las celebridades reciben +1 oportunidad extra de acusación.',
    durationSec: 18,
  },
];

const MAX_PHOTO_DATA_URL_LENGTH = 360_000; // ~270 KB compressed JPEG cap
const REVEAL_DURATION_MS = 12_000;
const ROOM_IDLE_TTL_MS = 1000 * 60 * 60 * 4; // 4 hours

interface InternalPlayer {
  id: string;
  sessionToken: string;
  name: string;
  normalizedName: string;
  alias: string;
  avatarKey: AvatarKey;
  isHost: boolean;
  connected: boolean;
  ready: boolean;
  score: number;
  role: Role | null;
  lastRole: Role | null;
  targetIds: string[];
  secretMission: string | null;
  missionCompleted: boolean;
  caught: boolean;
  accusationsLeft: number;
  lastCaptureAt: number | null;
  capturesMade: number;
  timesSnapped: number;
  correctAccusations: number;
  wrongAccusations: number;
  ws: WebSocket | null;
}

interface InternalCapture extends CaptureRecord {
  photographerId: string;
  photographerName: string;
}

interface InternalRoom {
  code: string;
  phase: GamePhase;
  roundNumber: number;
  settings: RoomSettings;
  players: Map<string, InternalPlayer>;
  captures: InternalCapture[];
  feed: FeedItem[];
  activeEvent: ActiveEvent | null;
  lastAccusation: {
    id: string;
    accuserId: string;
    accuserName: string;
    suspectId: string;
    suspectName: string;
    hit: boolean;
    createdAt: number;
    expiresAt: number;
  } | null;
  startedAt: number | null;
  revealEndsAt: number | null;
  endsAt: number | null;
  lastAutoEventAt: number | null;
  lastRollTriggered: boolean;
  summary: GameSummary | null;
  updatedAt: number;
  revealTimer: NodeJS.Timeout | null;
  endTimer: NodeJS.Timeout | null;
}

const rooms = new Map<string, InternalRoom>();

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 50; attempt += 1) {
    let code = '';
    for (let i = 0; i < 4; i += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    if (!rooms.has(code)) {
      return code;
    }
  }
  return crypto.randomBytes(2).toString('hex').toUpperCase();
}

function makeId(prefix = 'id'): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function makeToken(): string {
  return crypto.randomBytes(16).toString('hex');
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, 20);
}

function sanitizeAvatar(raw: unknown): AvatarKey {
  const valid: AvatarKey[] = ['camera', 'shades', 'clapper', 'martini', 'vinyl', 'car'];
  if (typeof raw === 'string' && valid.includes(raw as AvatarKey)) {
    return raw as AvatarKey;
  }
  return 'shades';
}

function pickAlias(existingAliases: Set<string>): string {
  const available = HOLLYWOOD_ALIASES.filter((a) => !existingAliases.has(a));
  const pool = available.length > 0 ? available : HOLLYWOOD_ALIASES;
  return pool[Math.floor(Math.random() * pool.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function recommendedPaparazziCount(playerCount: number): number {
  if (playerCount <= 2) return 1;
  if (playerCount <= 5) return 1;
  if (playerCount <= 8) return 2;
  if (playerCount <= 12) return 3;
  return Math.max(1, Math.floor(playerCount / 3));
}

function pushFeed(
  room: InternalRoom,
  kind: FeedItem['kind'],
  message: string,
  highlight?: FeedItem['highlight'],
) {
  const item: FeedItem = {
    id: makeId('ev'),
    kind,
    message,
    timestamp: Date.now(),
    highlight,
  };
  room.feed.unshift(item);
  if (room.feed.length > 50) {
    room.feed = room.feed.slice(0, 50);
  }
}

function sendJson(ws: WebSocket | null, payload: ServerMessage) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // Ignore transient send error
  }
}

function buildSnapshotForPlayer(room: InternalRoom, viewer: InternalPlayer): RoomSnapshot {
  const isEnded = room.phase === 'ended';
  const viewerIsPaparazzi = viewer.role === 'paparazzi';
  const showAllies = viewerIsPaparazzi && room.settings.paparazziKnowEachOther;

  const allyIds: string[] = [];
  if (showAllies && room.phase !== 'lobby') {
    for (const p of room.players.values()) {
      if (p.id !== viewer.id && p.role === 'paparazzi') {
        allyIds.push(p.id);
      }
    }
  }

  const players: PublicPlayer[] = Array.from(room.players.values()).map((p) => {
    let revealedRole: Role | undefined;
    if (isEnded && p.role) {
      revealedRole = p.role;
    } else if (p.caught && p.role) {
      revealedRole = p.role;
    } else if (showAllies && p.role === 'paparazzi' && room.phase !== 'lobby') {
      revealedRole = p.role;
    } else if (p.id === viewer.id && p.role && room.phase !== 'lobby') {
      revealedRole = p.role;
    }

    const canSeeScore =
      isEnded ||
      p.id === viewer.id ||
      p.caught ||
      (showAllies && p.role === 'paparazzi');

    return {
      id: p.id,
      name: p.name,
      alias: p.alias,
      avatarKey: p.avatarKey,
      isHost: p.isHost,
      connected: p.connected,
      ready: p.ready,
      score: canSeeScore ? p.score : 0,
      caught: p.caught,
      accusationsLeft: p.id === viewer.id || isEnded ? p.accusationsLeft : 0,
      capturesMade: canSeeScore ? p.capturesMade : 0,
      timesSnapped: p.timesSnapped,
      missionCompleted: isEnded || p.id === viewer.id ? p.missionCompleted : false,
      revealedRole,
    };
  });

  const captures: CaptureRecord[] = room.captures
    .filter((c) => {
      if (isEnded) return true;
      if (c.status === 'confirmed') return true;
      if (c.targetId === viewer.id) return true;
      if (c.photographerId === viewer.id) return true;
      if (showAllies && allyIds.includes(c.photographerId)) return true;
      return false;
    })
    .slice(0, 40)
    .map((c) => {
      const revealPhotographer =
        isEnded ||
        c.photographerId === viewer.id ||
        (showAllies && allyIds.includes(c.photographerId));

      return {
        id: c.id,
        targetId: c.targetId,
        targetName: c.targetName,
        photographerId: revealPhotographer ? c.photographerId : undefined,
        photographerName: revealPhotographer ? c.photographerName : undefined,
        photoDataUrl: c.photoDataUrl,
        note: c.note,
        status: c.status,
        pointsAwarded: c.pointsAwarded,
        isPriorityTarget: c.isPriorityTarget,
        duringEvent: c.duringEvent,
        createdAt: c.createdAt,
        resolvedAt: c.resolvedAt,
      };
    });

  const now = Date.now();
  const activeEvent = room.activeEvent && room.activeEvent.endsAt > now ? room.activeEvent : null;
  const lastAccusation =
    room.lastAccusation && room.lastAccusation.expiresAt > now ? room.lastAccusation : null;

  return {
    code: room.code,
    phase: room.phase,
    roundNumber: room.roundNumber,
    settings: room.settings,
    players,
    me: {
      id: viewer.id,
      role: room.phase === 'lobby' ? null : viewer.role,
      targetIds: viewer.targetIds,
      allyIds,
      secretMission: viewer.secretMission,
      missionCompleted: viewer.missionCompleted,
      lastCaptureAt: viewer.lastCaptureAt,
      accusationsLeft: viewer.accusationsLeft,
      caught: viewer.caught,
    },
    captures,
    feed: room.feed,
    activeEvent,
    lastAccusation,
    startedAt: room.startedAt,
    revealEndsAt: room.revealEndsAt,
    endsAt: room.endsAt,
    serverNow: now,
    summary: room.summary,
  };
}

function broadcastRoom(room: InternalRoom) {
  room.updatedAt = Date.now();
  for (const player of room.players.values()) {
    if (player.ws && player.ws.readyState === WebSocket.OPEN) {
      sendJson(player.ws, {
        type: 'room:state',
        state: buildSnapshotForPlayer(room, player),
      });
    }
  }
}

function broadcastToast(room: InternalRoom, toast: Omit<ToastPayload, 'id'>, excludeId?: string) {
  const fullToast: ToastPayload = { id: makeId('toast'), ...toast };
  for (const player of room.players.values()) {
    if (excludeId && player.id === excludeId) continue;
    sendJson(player.ws, { type: 'room:toast', toast: fullToast });
  }
}

function sendToastToPlayer(player: InternalPlayer | undefined, toast: Omit<ToastPayload, 'id'>) {
  if (!player) return;
  sendJson(player.ws, {
    type: 'room:toast',
    toast: { id: makeId('toast'), ...toast },
  });
}

function clearRoomTimers(room: InternalRoom) {
  if (room.revealTimer) {
    clearTimeout(room.revealTimer);
    room.revealTimer = null;
  }
  if (room.endTimer) {
    clearTimeout(room.endTimer);
    room.endTimer = null;
  }
}

function ensureHostExists(room: InternalRoom) {
  const players = Array.from(room.players.values());
  if (players.length === 0) return;
  const hasConnectedHost = players.some((p) => p.isHost && p.connected);
  if (hasConnectedHost) return;
  const nextHost = players.find((p) => p.connected) ?? players[0];
  for (const p of players) {
    p.isHost = p.id === nextHost.id;
  }
  pushFeed(room, 'system', `${nextHost.name} es ahora el anfitrión de la sala.`);
}

function triggerEvent(room: InternalRoom, requestedType?: EventType) {
  if (room.phase !== 'playing') return;
  const now = Date.now();

  let def: { type: EventType; title: string; description: string; durationSec: number };
  if (requestedType === 'last_roll') {
    def = {
      type: 'last_roll',
      title: 'Último Carrete',
      description: '¡Queda 1 minuto! Cada captura confirmada gana +1 punto de adrenalina.',
      durationSec: 60,
    };
  } else if (requestedType) {
    def = EVENT_POOL.find((e) => e.type === requestedType) ?? EVENT_POOL[0];
  } else {
    const candidates = EVENT_POOL.filter((e) => e.type !== room.activeEvent?.type);
    def = candidates[Math.floor(Math.random() * candidates.length)] ?? EVENT_POOL[0];
  }

  room.activeEvent = {
    type: def.type,
    title: def.title,
    description: def.description,
    triggeredAt: now,
    endsAt: now + def.durationSec * 1000,
  };
  room.lastAutoEventAt = now;

  if (def.type === 'hotline') {
    for (const p of room.players.values()) {
      if (p.role === 'celebrity') {
        p.accusationsLeft += 1;
      }
    }
  }

  pushFeed(room, 'event', `Boletín: ${def.title} — ${def.description}`, 'gold');
  broadcastToast(room, {
    title: `Boletín: ${def.title}`,
    body: def.description,
    tone: 'gold',
    durationMs: 5500,
    sound: 'event',
  });
  broadcastRoom(room);
}

function finishGame(room: InternalRoom, reason: string) {
  if (room.phase === 'ended') return;
  clearRoomTimers(room);
  room.phase = 'ended';
  room.activeEvent = null;

  const players = Array.from(room.players.values());
  const paparazzis = players.filter((p) => p.role === 'paparazzi');
  const celebrities = players.filter((p) => p.role === 'celebrity');

  const paparazziScore = paparazzis.reduce((sum, p) => sum + p.score, 0);
  const celebrityScore = celebrities.reduce((sum, p) => sum + p.score, 0);
  const confirmedPhotos = room.captures.filter((c) => c.status === 'confirmed').length;
  const caughtPaparazzi = paparazzis.filter((p) => p.caught).length;

  let winnerTeam: GameSummary['winnerTeam'] = 'draw';
  if (paparazzis.length > 0 && caughtPaparazzi === paparazzis.length) {
    winnerTeam = 'celebrity';
  } else if (paparazziScore > celebrityScore) {
    winnerTeam = 'paparazzi';
  } else if (celebrityScore > paparazziScore) {
    winnerTeam = 'celebrity';
  } else if (confirmedPhotos >= celebrities.length && confirmedPhotos > 0) {
    winnerTeam = 'paparazzi';
  }

  const awards: AwardItem[] = [];

  const topPaparazzi = [...paparazzis].sort((a, b) => b.capturesMade - a.capturesMade || b.score - a.score)[0];
  if (topPaparazzi && topPaparazzi.capturesMade > 0) {
    awards.push({
      id: 'hawk_eye',
      title: 'Ojo de Halcón',
      subtitle: 'Más capturas confirmadas de la noche',
      playerId: topPaparazzi.id,
      playerName: topPaparazzi.name,
      statLabel: `${topPaparazzi.capturesMade} ${topPaparazzi.capturesMade === 1 ? 'foto' : 'fotos'}`,
    });
  }

  const untouchable = [...celebrities].sort((a, b) => a.timesSnapped - b.timesSnapped || b.score - a.score)[0];
  if (untouchable) {
    awards.push({
      id: 'untouchable',
      title: untouchable.timesSnapped === 0 ? 'Estrella Intocable' : 'Diva Esquiva',
      subtitle: untouchable.timesSnapped === 0 ? 'Nadie logró fotografiarla' : 'La más difícil de retratar',
      playerId: untouchable.id,
      playerName: untouchable.name,
      statLabel: `${untouchable.timesSnapped} ${untouchable.timesSnapped === 1 ? 'flash' : 'flashes'}`,
    });
  }

  const topDetective = [...celebrities].sort((a, b) => b.correctAccusations - a.correctAccusations || b.score - a.score)[0];
  if (topDetective && topDetective.correctAccusations > 0) {
    awards.push({
      id: 'detective',
      title: 'Detective de Sunset Strip',
      subtitle: 'Desenmascaró a la prensa oculta',
      playerId: topDetective.id,
      playerName: topDetective.name,
      statLabel: `${topDetective.correctAccusations} ${topDetective.correctAccusations === 1 ? 'acierto' : 'aciertos'}`,
    });
  }

  const mvp = [...players].sort((a, b) => b.score - a.score)[0];
  if (mvp && mvp.score > 0 && !awards.some((a) => a.playerId === mvp.id)) {
    awards.push({
      id: 'mvp',
      title: 'Figura de la Premiere',
      subtitle: 'Mayor puntuación individual de la ronda',
      playerId: mvp.id,
      playerName: mvp.name,
      statLabel: `${mvp.score} pts`,
    });
  }

  room.summary = {
    winnerTeam,
    reason,
    paparazziScore,
    celebrityScore,
    confirmedPhotos,
    caughtPaparazzi,
    totalPaparazzi: paparazzis.length,
    awards,
    endedAt: Date.now(),
  };

  const headline =
    winnerTeam === 'paparazzi'
      ? '¡Los Paparazzis dominaron la portada!'
      : winnerTeam === 'celebrity'
        ? '¡Las Celebridades protegieron su privacidad!'
        : '¡Empate de infarto en Hollywood!';

  pushFeed(room, 'end', `Cierre de edición: ${headline} (${reason})`, 'gold');
  broadcastToast(room, {
    title: 'Fin de la ronda',
    body: headline,
    tone: 'gold',
    durationMs: 6000,
    sound: 'chime',
  });
  broadcastRoom(room);
}

function enterPlayingPhase(room: InternalRoom) {
  if (room.phase !== 'reveal') return;
  clearRoomTimers(room);
  const now = Date.now();
  room.phase = 'playing';
  room.startedAt = now;
  room.endsAt = now + room.settings.durationMinutes * 60_000;
  room.lastAutoEventAt = now;
  room.lastRollTriggered = false;

  pushFeed(room, 'start', `¡Luces, cámara, acción! La ronda dura ${room.settings.durationMinutes} min.`, 'cream');
  broadcastToast(room, {
    title: '¡Comienza la cacería!',
    body: 'Los paparazzis ya acechan. Mantén los ojos abiertos.',
    tone: 'gold',
    durationMs: 4500,
    sound: 'chime',
  });

  room.endTimer = setTimeout(() => {
    finishGame(room, 'Se agotó el tiempo del carrete.');
  }, room.settings.durationMinutes * 60_000);

  broadcastRoom(room);
}

function assignRolesAndStart(room: InternalRoom, rotateRoles: boolean) {
  const players = Array.from(room.players.values());
  if (players.length < 2) return;

  clearRoomTimers(room);

  const count = clamp(room.settings.paparazziCount, 1, Math.max(1, players.length - 1));
  room.settings.paparazziCount = count;

  // Prefer players who were NOT paparazzi in the previous round when rotating
  let ordered: InternalPlayer[];
  if (rotateRoles && room.roundNumber > 0) {
    const prevCelebrities = shuffle(players.filter((p) => p.lastRole !== 'paparazzi'));
    const prevPaparazzi = shuffle(players.filter((p) => p.lastRole === 'paparazzi'));
    ordered = [...prevCelebrities, ...prevPaparazzi];
  } else {
    ordered = shuffle(players);
  }

  // Strictly unique assignment: each player gets EXACTLY ONE role
  const paparazziSet = new Set(ordered.slice(0, count).map((p) => p.id));

  const celebrityIds = players.filter((p) => !paparazziSet.has(p.id)).map((p) => p.id);

  room.roundNumber += 1;
  room.captures = [];
  room.feed = [];
  room.activeEvent = null;
  room.lastAccusation = null;
  room.summary = null;
  room.lastRollTriggered = false;

  for (const p of players) {
    const role: Role = paparazziSet.has(p.id) ? 'paparazzi' : 'celebrity';
    p.lastRole = role;
    p.role = role;
    p.score = 0;
    p.caught = false;
    p.ready = false;
    p.missionCompleted = false;
    p.lastCaptureAt = null;
    p.capturesMade = 0;
    p.timesSnapped = 0;
    p.correctAccusations = 0;
    p.wrongAccusations = 0;
    p.accusationsLeft = role === 'celebrity' ? room.settings.accusationsPerCelebrity : 0;

    if (role === 'paparazzi') {
      const targetCount = Math.min(celebrityIds.length, celebrityIds.length >= 4 ? 2 : 1);
      p.targetIds = shuffle(celebrityIds).slice(0, targetCount);
      p.secretMission = PAPARAZZI_MISSIONS[Math.floor(Math.random() * PAPARAZZI_MISSIONS.length)];
    } else {
      p.targetIds = [];
      p.secretMission = CELEBRITY_MISSIONS[Math.floor(Math.random() * CELEBRITY_MISSIONS.length)];
    }
  }

  const now = Date.now();
  room.phase = 'reveal';
  room.revealEndsAt = now + REVEAL_DURATION_MS;
  room.startedAt = null;
  room.endsAt = null;

  pushFeed(
    room,
    'start',
    `Ronda ${room.roundNumber}: Roles secretos repartidos a ${players.length} jugadores sin repetirse.`,
    'gold',
  );

  broadcastToast(room, {
    title: 'Sobres confidenciales listos',
    body: 'Mantén presionada tu tarjeta para ver tu rol en secreto.',
    tone: 'cream',
    durationMs: 4500,
    sound: 'alert',
  });

  room.revealTimer = setTimeout(() => {
    enterPlayingPhase(room);
  }, REVEAL_DURATION_MS);

  broadcastRoom(room);
}

function checkAutoEndConditions(room: InternalRoom) {
  if (room.phase !== 'playing') return;
  const paparazzis = Array.from(room.players.values()).filter((p) => p.role === 'paparazzi');
  const celebrities = Array.from(room.players.values()).filter((p) => p.role === 'celebrity');

  if (paparazzis.length > 0 && paparazzis.every((p) => p.caught)) {
    finishGame(room, '¡Todos los paparazzis fueron descubiertos!');
    return;
  }

  // If every single celebrity has been confirmed photographed at least once? Keep game going for high scores & drama,
  // unless host ends or timer finishes!
  if (celebrities.length > 0 && paparazzis.length === 0) {
    finishGame(room, 'No quedan paparazzis activos.');
  }
}

// Periodic server clock for automatic Hollywood tension events & cleanup
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    // Cleanup idle empty rooms
    const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
    if (!anyConnected && now - room.updatedAt > ROOM_IDLE_TTL_MS) {
      clearRoomTimers(room);
      rooms.delete(code);
      continue;
    }

    if (room.phase !== 'playing' || !room.endsAt) continue;

    // Clear expired event
    if (room.activeEvent && room.activeEvent.endsAt <= now) {
      room.activeEvent = null;
      broadcastRoom(room);
    }

    // Trigger automatic Last Roll in final 60s
    const remainingMs = room.endsAt - now;
    if (remainingMs <= 60_000 && remainingMs > 0 && !room.lastRollTriggered && room.settings.durationMinutes >= 2) {
      room.lastRollTriggered = true;
      triggerEvent(room, 'last_roll');
      continue;
    }

    // Periodic random Hollywood twist every 150s if autoEvents enabled
    if (
      room.settings.autoEvents &&
      remainingMs > 90_000 &&
      room.lastAutoEventAt &&
      now - room.lastAutoEventAt >= 150_000 &&
      !room.activeEvent
    ) {
      triggerEvent(room);
    }
  }
}, 3000);

function handleSocketMessage(
  ws: WebSocket,
  raw: string,
  context: { roomCode: string | null; playerId: string | null },
) {
  let msg: ClientMessage;
  try {
    msg = JSON.parse(raw) as ClientMessage;
  } catch {
    sendJson(ws, { type: 'room:error', message: 'Mensaje inválido.' });
    return;
  }

  if (msg.type === 'ping') {
    sendJson(ws, { type: 'pong', serverNow: Date.now() });
    return;
  }

  if (msg.type === 'room:create') {
    const name = sanitizeName(msg.name);
    if (name.length < 2) {
      sendJson(ws, { type: 'room:error', message: 'Escribe un nombre de al menos 2 letras.' });
      return;
    }
    const code = generateRoomCode();
    const playerId = makeId('pl');
    const sessionToken = makeToken();
    const player: InternalPlayer = {
      id: playerId,
      sessionToken,
      name,
      normalizedName: name.toLowerCase(),
      alias: pickAlias(new Set()),
      avatarKey: sanitizeAvatar(msg.avatarKey),
      isHost: true,
      connected: true,
      ready: true,
      score: 0,
      role: null,
      lastRole: null,
      targetIds: [],
      secretMission: null,
      missionCompleted: false,
      caught: false,
      accusationsLeft: 0,
      lastCaptureAt: null,
      capturesMade: 0,
      timesSnapped: 0,
      correctAccusations: 0,
      wrongAccusations: 0,
      ws,
    };

    const room: InternalRoom = {
      code,
      phase: 'lobby',
      roundNumber: 0,
      settings: {
        paparazziCount: 1,
        durationMinutes: 10,
        accusationsPerCelebrity: 2,
        paparazziKnowEachOther: true,
        requirePhotoConfirmation: true,
        autoEvents: true,
        captureCooldownSec: 15,
      },
      players: new Map([[playerId, player]]),
      captures: [],
      feed: [],
      activeEvent: null,
      lastAccusation: null,
      startedAt: null,
      revealEndsAt: null,
      endsAt: null,
      lastAutoEventAt: null,
      lastRollTriggered: false,
      summary: null,
      updatedAt: Date.now(),
      revealTimer: null,
      endTimer: null,
    };

    pushFeed(room, 'join', `${name} abrió la sala ${code} en Sunset Strip.`, 'cream');
    rooms.set(code, room);
    context.roomCode = code;
    context.playerId = playerId;

    sendJson(ws, { type: 'room:created', code, playerId, sessionToken });
    broadcastRoom(room);
    return;
  }

  if (msg.type === 'room:join') {
    const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase().slice(0, 8) : '';
    const name = sanitizeName(msg.name);
    if (!code || code.length < 3) {
      sendJson(ws, { type: 'room:error', message: 'Introduce un código de sala válido.' });
      return;
    }
    if (name.length < 2) {
      sendJson(ws, { type: 'room:error', message: 'Escribe un nombre de al menos 2 letras.' });
      return;
    }

    const room = rooms.get(code);
    if (!room) {
      sendJson(ws, { type: 'room:error', message: `No encontramos la sala ${code}. Revisa el código.` });
      return;
    }
    if (room.phase !== 'lobby') {
      sendJson(ws, {
        type: 'room:error',
        message: 'La ronda ya está en curso. Espera a que termine para unirte.',
      });
      return;
    }
    if (room.players.size >= 24) {
      sendJson(ws, { type: 'room:error', message: 'La sala está llena (máximo 24 invitados).' });
      return;
    }

    const normalized = name.toLowerCase();
    const duplicate = Array.from(room.players.values()).some((p) => p.normalizedName === normalized);
    if (duplicate) {
      sendJson(ws, {
        type: 'room:error',
        message: `Ya hay alguien llamado "${name}" en la sala. Elige un nombre único.`,
      });
      return;
    }

    const existingAliases = new Set(Array.from(room.players.values()).map((p) => p.alias));
    const playerId = makeId('pl');
    const sessionToken = makeToken();
    const player: InternalPlayer = {
      id: playerId,
      sessionToken,
      name,
      normalizedName: normalized,
      alias: pickAlias(existingAliases),
      avatarKey: sanitizeAvatar(msg.avatarKey),
      isHost: false,
      connected: true,
      ready: true,
      score: 0,
      role: null,
      lastRole: null,
      targetIds: [],
      secretMission: null,
      missionCompleted: false,
      caught: false,
      accusationsLeft: 0,
      lastCaptureAt: null,
      capturesMade: 0,
      timesSnapped: 0,
      correctAccusations: 0,
      wrongAccusations: 0,
      ws,
    };

    room.players.set(playerId, player);
    room.settings.paparazziCount = recommendedPaparazziCount(room.players.size);
    ensureHostExists(room);
    context.roomCode = code;
    context.playerId = playerId;

    pushFeed(room, 'join', `${name} llegó a la premiere.`);
    sendJson(ws, { type: 'room:joined', code, playerId, sessionToken });
    broadcastToast(
      room,
      {
        title: 'Nuevo invitado',
        body: `${name} se unió a la sala.`,
        tone: 'cream',
        durationMs: 2800,
      },
      playerId,
    );
    broadcastRoom(room);
    return;
  }

  if (msg.type === 'session:reconnect') {
    const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
    const room = rooms.get(code);
    if (!room) {
      sendJson(ws, { type: 'session:invalid' });
      return;
    }
    const player = room.players.get(msg.playerId);
    if (!player || player.sessionToken !== msg.sessionToken) {
      sendJson(ws, { type: 'session:invalid' });
      return;
    }
    if (player.ws && player.ws !== ws && player.ws.readyState === WebSocket.OPEN) {
      try {
        player.ws.close(4001, 'Reconnected elsewhere');
      } catch {
        // Ignore
      }
    }
    player.ws = ws;
    player.connected = true;
    context.roomCode = code;
    context.playerId = player.id;
    ensureHostExists(room);
    sendJson(ws, { type: 'room:state', state: buildSnapshotForPlayer(room, player) });
    broadcastRoom(room);
    return;
  }

  // All subsequent messages require an active room & player
  if (!context.roomCode || !context.playerId) {
    sendJson(ws, { type: 'room:error', message: 'Primero únete o crea una sala.' });
    return;
  }
  const room = rooms.get(context.roomCode);
  if (!room) {
    sendJson(ws, { type: 'session:invalid' });
    return;
  }
  const player = room.players.get(context.playerId);
  if (!player) {
    sendJson(ws, { type: 'session:invalid' });
    return;
  }

  switch (msg.type) {
    case 'room:leave': {
      room.players.delete(player.id);
      context.roomCode = null;
      context.playerId = null;
      pushFeed(room, 'leave', `${player.name} abandonó la sala.`);
      if (room.players.size === 0) {
        clearRoomTimers(room);
        rooms.delete(room.code);
      } else {
        ensureHostExists(room);
        if (room.phase === 'lobby') {
          room.settings.paparazziCount = Math.min(
            room.settings.paparazziCount,
            Math.max(1, room.players.size - 1),
          );
        }
        checkAutoEndConditions(room);
        broadcastRoom(room);
      }
      return;
    }

    case 'player:ready': {
      if (room.phase !== 'lobby') return;
      player.ready = Boolean(msg.ready);
      broadcastRoom(room);
      return;
    }

    case 'player:updateProfile': {
      if (room.phase !== 'lobby') return;
      if (msg.avatarKey) {
        player.avatarKey = sanitizeAvatar(msg.avatarKey);
      }
      if (typeof msg.name === 'string') {
        const nextName = sanitizeName(msg.name);
        if (nextName.length >= 2) {
          const normalized = nextName.toLowerCase();
          const taken = Array.from(room.players.values()).some(
            (p) => p.id !== player.id && p.normalizedName === normalized,
          );
          if (taken) {
            sendJson(ws, { type: 'room:error', message: `El nombre "${nextName}" ya está en uso.` });
            return;
          }
          player.name = nextName;
          player.normalizedName = normalized;
        }
      }
      broadcastRoom(room);
      return;
    }

    case 'host:updateSettings': {
      if (!player.isHost || room.phase !== 'lobby') return;
      const s = msg.settings;
      if (typeof s.paparazziCount === 'number') {
        room.settings.paparazziCount = clamp(s.paparazziCount, 1, Math.max(1, room.players.size - 1));
      }
      if (typeof s.durationMinutes === 'number') {
        room.settings.durationMinutes = clamp(s.durationMinutes, 2, 30);
      }
      if (typeof s.accusationsPerCelebrity === 'number') {
        room.settings.accusationsPerCelebrity = clamp(s.accusationsPerCelebrity, 1, 5);
      }
      if (typeof s.paparazziKnowEachOther === 'boolean') {
        room.settings.paparazziKnowEachOther = s.paparazziKnowEachOther;
      }
      if (typeof s.requirePhotoConfirmation === 'boolean') {
        room.settings.requirePhotoConfirmation = s.requirePhotoConfirmation;
      }
      if (typeof s.autoEvents === 'boolean') {
        room.settings.autoEvents = s.autoEvents;
      }
      if (typeof s.captureCooldownSec === 'number') {
        room.settings.captureCooldownSec = clamp(s.captureCooldownSec, 0, 60);
      }
      broadcastRoom(room);
      return;
    }

    case 'host:kick': {
      if (!player.isHost || room.phase !== 'lobby') return;
      const target = room.players.get(msg.targetId);
      if (!target || target.id === player.id) return;
      sendJson(target.ws, { type: 'room:kicked', reason: 'El anfitrión te retiró de la sala.' });
      room.players.delete(target.id);
      room.settings.paparazziCount = Math.min(
        room.settings.paparazziCount,
        Math.max(1, room.players.size - 1),
      );
      pushFeed(room, 'leave', `${target.name} fue retirado de la lista de invitados.`);
      broadcastRoom(room);
      return;
    }

    case 'host:startGame': {
      if (!player.isHost) return;
      if (room.players.size < 2) {
        sendJson(ws, { type: 'room:error', message: 'Necesitas al menos 2 jugadores para empezar.' });
        return;
      }
      assignRolesAndStart(room, Boolean(msg.rotateRoles));
      return;
    }

    case 'host:skipReveal': {
      if (!player.isHost || room.phase !== 'reveal') return;
      enterPlayingPhase(room);
      return;
    }

    case 'host:triggerEvent': {
      if (!player.isHost || room.phase !== 'playing') return;
      triggerEvent(room, msg.eventType);
      return;
    }

    case 'host:endGame': {
      if (!player.isHost || (room.phase !== 'playing' && room.phase !== 'reveal')) return;
      finishGame(room, 'El anfitrión cerró la ronda.');
      return;
    }

    case 'host:backToLobby': {
      if (!player.isHost) return;
      clearRoomTimers(room);
      room.phase = 'lobby';
      room.activeEvent = null;
      room.lastAccusation = null;
      room.summary = null;
      room.startedAt = null;
      room.revealEndsAt = null;
      room.endsAt = null;
      room.captures = [];
      for (const p of room.players.values()) {
        p.role = null;
        p.targetIds = [];
        p.secretMission = null;
        p.missionCompleted = false;
        p.caught = false;
        p.score = 0;
        p.accusationsLeft = 0;
        p.capturesMade = 0;
        p.timesSnapped = 0;
        p.ready = true;
      }
      room.settings.paparazziCount = Math.min(
        room.settings.paparazziCount,
        Math.max(1, room.players.size - 1),
      );
      pushFeed(room, 'system', 'De vuelta al lobby para preparar la siguiente función.');
      broadcastRoom(room);
      return;
    }

    case 'game:capture': {
      if (room.phase !== 'playing') return;
      if (player.role !== 'paparazzi') {
        sendJson(ws, { type: 'room:error', message: 'Solo los paparazzis pueden tomar capturas.' });
        return;
      }
      if (player.caught) {
        sendJson(ws, { type: 'room:error', message: 'Fuiste descubierto y tu cámara está confiscada.' });
        return;
      }
      const target = room.players.get(msg.targetId);
      if (!target || target.role !== 'celebrity') {
        sendJson(ws, { type: 'room:error', message: 'Objetivo inválido.' });
        return;
      }

      const now = Date.now();
      const activeEvent = room.activeEvent && room.activeEvent.endsAt > now ? room.activeEvent : null;
      const cooldownMs = activeEvent?.type === 'blackout' ? 0 : room.settings.captureCooldownSec * 1000;
      if (player.lastCaptureAt && now - player.lastCaptureAt < cooldownMs) {
        const waitSec = Math.ceil((cooldownMs - (now - player.lastCaptureAt)) / 1000);
        sendJson(ws, { type: 'room:error', message: `Recargando carrete... espera ${waitSec}s.` });
        return;
      }

      let photoDataUrl: string | null = null;
      if (typeof msg.photoDataUrl === 'string' && msg.photoDataUrl.startsWith('data:image/jpeg;base64,')) {
        if (msg.photoDataUrl.length <= MAX_PHOTO_DATA_URL_LENGTH) {
          photoDataUrl = msg.photoDataUrl;
        }
      }

      const note = typeof msg.note === 'string' ? msg.note.trim().slice(0, 80) : '';
      const isPriority = player.targetIds.includes(target.id);
      const basePoints = 2 + (photoDataUrl ? 1 : 0) + (isPriority ? 2 : 0);
      const eventBonus = activeEvent?.type === 'scandal' && photoDataUrl ? 2 : activeEvent?.type === 'last_roll' ? 1 : 0;
      const multiplier = activeEvent?.type === 'red_carpet' ? 2 : 1;
      const totalPoints = (basePoints + eventBonus) * multiplier;

      const autoConfirm = !room.settings.requirePhotoConfirmation;
      const capture: InternalCapture = {
        id: makeId('cap'),
        targetId: target.id,
        targetName: target.name,
        photographerId: player.id,
        photographerName: player.name,
        photoDataUrl,
        note,
        status: autoConfirm ? 'confirmed' : 'pending',
        pointsAwarded: autoConfirm ? totalPoints : totalPoints,
        isPriorityTarget: isPriority,
        duringEvent: activeEvent?.type ?? null,
        createdAt: now,
        resolvedAt: autoConfirm ? now : undefined,
      };

      room.captures.unshift(capture);
      if (room.captures.length > 60) {
        room.captures = room.captures.slice(0, 60);
      }
      player.lastCaptureAt = now;

      if (autoConfirm) {
        player.score += totalPoints;
        player.capturesMade += 1;
        target.timesSnapped += 1;
        pushFeed(
          room,
          'confirm',
          `¡FLASH! Alguien captó a ${target.name} (+${totalPoints} pts)${isPriority ? ' · Objetivo clave' : ''}.`,
          'red',
        );
        if (activeEvent?.type !== 'blackout') {
          broadcastToast(room, {
            title: '¡Flash en Sunset Strip!',
            body: `Alguien fotografió a ${target.name} sin ser visto.`,
            tone: 'red',
            durationMs: 4200,
            sound: 'flash',
          });
        } else {
          sendToastToPlayer(player, {
            title: 'Captura silenciosa',
            body: `Atrapaste a ${target.name} en pleno apagón (+${totalPoints} pts).`,
            tone: 'gold',
            sound: 'flash',
          });
        }
      } else {
        // Send discreet pending notification to target celebrity
        sendToastToPlayer(target, {
          title: '¡Alerta de flash!',
          body: 'Alguien dice haberte fotografiado. Confirma si eres tú.',
          tone: 'red',
          durationMs: 6500,
          sound: 'flash',
        });
        sendToastToPlayer(player, {
          title: 'Disparo enviado',
          body: `Esperando confirmación discreta de ${target.name}.`,
          tone: 'gold',
          durationMs: 3200,
          sound: 'flash',
        });
        if (activeEvent?.type !== 'blackout') {
          pushFeed(room, 'flash', `Se escuchó un obturador cerca de ${target.name}...`, 'cream');
        }
      }

      broadcastRoom(room);
      return;
    }

    case 'game:respondCapture': {
      if (room.phase !== 'playing') return;
      const capture = room.captures.find((c) => c.id === msg.captureId);
      if (!capture || capture.status !== 'pending') return;
      if (capture.targetId !== player.id && !player.isHost) {
        sendJson(ws, { type: 'room:error', message: 'Solo la celebridad afectada puede validar esta foto.' });
        return;
      }

      const photographer = room.players.get(capture.photographerId);
      const target = room.players.get(capture.targetId);
      capture.resolvedAt = Date.now();

      if (msg.accepted) {
        capture.status = 'confirmed';
        if (photographer) {
          photographer.score += capture.pointsAwarded;
          photographer.capturesMade += 1;
        }
        if (target) {
          target.timesSnapped += 1;
        }
        pushFeed(
          room,
          'confirm',
          `¡PORTADA CONFIRMADA! ${capture.targetName} fue retratada (+${capture.pointsAwarded} pts).`,
          'red',
        );
        broadcastToast(room, {
          title: '¡Foto en portada!',
          body: `${capture.targetName} confirmó la captura. ¿Quién fue el paparazzi?`,
          tone: 'red',
          durationMs: 4500,
          sound: 'flash',
        });
      } else {
        capture.status = 'rejected';
        capture.pointsAwarded = 0;
        pushFeed(room, 'reject', `${capture.targetName} descartó un supuesto flash (no era ella).`);
        sendToastToPlayer(photographer, {
          title: 'Foto rechazada',
          body: `${capture.targetName} negó aparecer en la toma.`,
          tone: 'cream',
          sound: 'miss',
        });
      }

      broadcastRoom(room);
      return;
    }

    case 'game:accuse': {
      if (room.phase !== 'playing') return;
      if (player.role !== 'celebrity') {
        sendJson(ws, { type: 'room:error', message: 'Solo las celebridades pueden lanzar una acusación.' });
        return;
      }
      if (player.accusationsLeft <= 0) {
        sendJson(ws, { type: 'room:error', message: 'No te quedan acusaciones esta ronda.' });
        return;
      }
      const suspect = room.players.get(msg.suspectId);
      if (!suspect || suspect.id === player.id) {
        sendJson(ws, { type: 'room:error', message: 'Sospechoso inválido.' });
        return;
      }
      if (suspect.caught) {
        sendJson(ws, { type: 'room:error', message: 'Ese paparazzi ya fue descubierto.' });
        return;
      }

      player.accusationsLeft -= 1;
      const hit = suspect.role === 'paparazzi';
      const now = Date.now();

      room.lastAccusation = {
        id: makeId('acc'),
        accuserId: player.id,
        accuserName: player.name,
        suspectId: suspect.id,
        suspectName: suspect.name,
        hit,
        createdAt: now,
        expiresAt: now + 7000,
      };

      if (hit) {
        suspect.caught = true;
        player.score += 3;
        player.correctAccusations += 1;
        pushFeed(
          room,
          'accusation_hit',
          `¡ESCÁNDALO! ${player.name} descubrió a ${suspect.name}. ¡Era paparazzi! (+3 pts)`,
          'gold',
        );
        broadcastToast(room, {
          title: '¡Paparazzi descubierto!',
          body: `${player.name} atrapó a ${suspect.name} con la cámara en la mano.`,
          tone: 'green',
          durationMs: 5500,
          sound: 'caught',
        });
        checkAutoEndConditions(room);
      } else {
        suspect.score += 1;
        player.wrongAccusations += 1;
        pushFeed(
          room,
          'accusation_miss',
          `¡Falsa alarma! ${player.name} acusó a ${suspect.name}, pero es celebridad inocente.`,
          'cream',
        );
        broadcastToast(room, {
          title: '¡Falsa alarma!',
          body: `${player.name} acusó a ${suspect.name}... ¡pero era inocente!`,
          tone: 'cream',
          durationMs: 4500,
          sound: 'miss',
        });
      }

      broadcastRoom(room);
      return;
    }

    case 'game:completeMission': {
      if (room.phase !== 'playing') return;
      if (player.missionCompleted || !player.secretMission) return;
      player.missionCompleted = true;
      player.score += 2;
      pushFeed(room, 'mission', 'Alguien completó su misión secreta de la noche (+2 pts).', 'gold');
      sendToastToPlayer(player, {
        title: 'Misión cumplida',
        body: 'Sumaste +2 puntos secretos a tu marcador.',
        tone: 'green',
        sound: 'chime',
      });
      broadcastRoom(room);
      return;
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/room/:code', (req, res) => {
    const code = req.params.code.trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false });
      return;
    }
    res.json({
      exists: true,
      code: room.code,
      phase: room.phase,
      playerCount: room.players.size,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const context: { roomCode: string | null; playerId: string | null } = {
      roomCode: null,
      playerId: null,
    };

    ws.on('message', (data) => {
      handleSocketMessage(ws, data.toString(), context);
    });

    ws.on('close', () => {
      if (!context.roomCode || !context.playerId) return;
      const room = rooms.get(context.roomCode);
      if (!room) return;
      const player = room.players.get(context.playerId);
      if (!player || player.ws !== ws) return;
      player.connected = false;
      player.ws = null;
      ensureHostExists(room);
      broadcastRoom(room);
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Paparazzi server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
