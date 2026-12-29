export type Role = 'paparazzi' | 'celebrity';

export type GamePhase = 'lobby' | 'reveal' | 'playing' | 'ended';

export type AvatarKey = 'camera' | 'shades' | 'clapper' | 'martini' | 'vinyl' | 'car';

export type EventType = 'red_carpet' | 'blackout' | 'scandal' | 'hotline' | 'last_roll';

export interface ActiveEvent {
  type: EventType;
  title: string;
  description: string;
  endsAt: number;
  triggeredAt: number;
}

export interface RoomSettings {
  paparazziCount: number;
  durationMinutes: number;
  accusationsPerCelebrity: number;
  paparazziKnowEachOther: boolean;
  requirePhotoConfirmation: boolean;
  autoEvents: boolean;
  captureCooldownSec: number;
}

export interface PublicPlayer {
  id: string;
  name: string;
  alias: string;
  avatarKey: AvatarKey;
  isHost: boolean;
  connected: boolean;
  ready: boolean;
  score: number;
  caught: boolean;
  accusationsLeft: number;
  capturesMade: number;
  timesSnapped: number;
  missionCompleted: boolean;
  /** Only populated if the game ended OR if the player was caught/exposed OR if caller is paparazzi & ally visibility is on */
  revealedRole?: Role;
}

export interface PrivatePlayerState {
  id: string;
  role: Role | null;
  targetIds: string[];
  allyIds: string[];
  secretMission: string | null;
  missionCompleted: boolean;
  lastCaptureAt: number | null;
  accusationsLeft: number;
  caught: boolean;
}

export interface CaptureRecord {
  id: string;
  targetId: string;
  targetName: string;
  /** Hidden from public until game ends (or shown only to photographer / allies) */
  photographerId?: string;
  photographerName?: string;
  photoDataUrl: string | null;
  note: string;
  status: 'pending' | 'confirmed' | 'rejected';
  pointsAwarded: number;
  isPriorityTarget: boolean;
  duringEvent: EventType | null;
  createdAt: number;
  resolvedAt?: number;
}

export interface FeedItem {
  id: string;
  kind: 'join' | 'leave' | 'start' | 'flash' | 'confirm' | 'reject' | 'accusation_hit' | 'accusation_miss' | 'event' | 'mission' | 'end' | 'system';
  message: string;
  timestamp: number;
  highlight?: 'gold' | 'red' | 'cream';
}

export interface AccusationAlert {
  id: string;
  accuserId: string;
  accuserName: string;
  suspectId: string;
  suspectName: string;
  hit: boolean;
  createdAt: number;
  expiresAt: number;
}

export interface AwardItem {
  id: string;
  title: string;
  subtitle: string;
  playerId: string;
  playerName: string;
  statLabel: string;
}

export interface GameSummary {
  winnerTeam: 'paparazzi' | 'celebrity' | 'draw';
  reason: string;
  paparazziScore: number;
  celebrityScore: number;
  confirmedPhotos: number;
  caughtPaparazzi: number;
  totalPaparazzi: number;
  awards: AwardItem[];
  endedAt: number;
}

export interface RoomSnapshot {
  code: string;
  phase: GamePhase;
  roundNumber: number;
  settings: RoomSettings;
  players: PublicPlayer[];
  me: PrivatePlayerState;
  captures: CaptureRecord[];
  feed: FeedItem[];
  activeEvent: ActiveEvent | null;
  lastAccusation: AccusationAlert | null;
  startedAt: number | null;
  revealEndsAt: number | null;
  endsAt: number | null;
  serverNow: number;
  summary: GameSummary | null;
}

export interface ToastPayload {
  id: string;
  title: string;
  body: string;
  tone: 'gold' | 'red' | 'cream' | 'green';
  durationMs?: number;
  sound?: 'flash' | 'alert' | 'chime' | 'caught' | 'miss' | 'event';
}

export type ServerMessage =
  | { type: 'room:state'; state: RoomSnapshot }
  | { type: 'room:toast'; toast: ToastPayload }
  | { type: 'room:error'; message: string }
  | { type: 'room:kicked'; reason: string }
  | { type: 'room:created'; code: string; playerId: string; sessionToken: string }
  | { type: 'room:joined'; code: string; playerId: string; sessionToken: string }
  | { type: 'session:invalid' }
  | { type: 'pong'; serverNow: number };

export type ClientMessage =
  | { type: 'room:create'; name: string; avatarKey: AvatarKey }
  | { type: 'room:join'; code: string; name: string; avatarKey: AvatarKey }
  | { type: 'session:reconnect'; code: string; playerId: string; sessionToken: string }
  | { type: 'room:leave' }
  | { type: 'player:ready'; ready: boolean }
  | { type: 'player:updateProfile'; name?: string; avatarKey?: AvatarKey }
  | { type: 'host:updateSettings'; settings: Partial<RoomSettings> }
  | { type: 'host:kick'; targetId: string }
  | { type: 'host:startGame'; rotateRoles?: boolean }
  | { type: 'host:skipReveal' }
  | { type: 'host:triggerEvent'; eventType?: EventType }
  | { type: 'host:endGame' }
  | { type: 'host:backToLobby' }
  | { type: 'game:capture'; targetId: string; photoDataUrl: string | null; note: string }
  | { type: 'game:respondCapture'; captureId: string; accepted: boolean }
  | { type: 'game:accuse'; suspectId: string }
  | { type: 'game:completeMission' }
  | { type: 'ping' };
