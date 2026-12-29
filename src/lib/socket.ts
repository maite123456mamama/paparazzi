import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AvatarKey,
  ClientMessage,
  RoomSnapshot,
  ServerMessage,
  ToastPayload,
} from '../shared/types';
import { playSoundForEvent, triggerHaptic } from './audio';

export interface StoredSession {
  code: string;
  playerId: string;
  sessionToken: string;
  name: string;
  avatarKey: AvatarKey;
}

const SESSION_KEY = 'paparazzi_1969_session_v1';
const PROFILE_KEY = 'paparazzi_1969_profile_v1';

export function loadStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (parsed && parsed.code && parsed.playerId && parsed.sessionToken) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: StoredSession | null) {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage issues
  }
}

export function loadStoredProfile(): { name: string; avatarKey: AvatarKey } {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { name: '', avatarKey: 'shades' };
    const parsed = JSON.parse(raw) as { name?: string; avatarKey?: AvatarKey };
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      avatarKey: parsed.avatarKey || 'shades',
    };
  } catch {
    return { name: '', avatarKey: 'shades' };
  }
}

export function saveStoredProfile(name: string, avatarKey: AvatarKey) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ name, avatarKey }));
  } catch {
    // Ignore
  }
}

export function usePaparazziSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const pendingProfileRef = useRef<{ name: string; avatarKey: AvatarKey } | null>(null);
  const manualCloseRef = useRef(false);

  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(true);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastPayload[]>([]);
  const [flashTrigger, setFlashTrigger] = useState(0);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);

  const pushToast = useCallback((toast: ToastPayload) => {
    setToasts((prev) => [toast, ...prev].slice(0, 3));
    if (toast.sound) {
      playSoundForEvent(toast.sound);
      if (toast.sound === 'flash') {
        setFlashTrigger((n) => n + 1);
        triggerHaptic([35, 30, 35]);
      } else if (toast.sound === 'caught') {
        triggerHaptic([60, 40, 120]);
      } else if (toast.sound === 'event' || toast.sound === 'alert') {
        triggerHaptic([45, 30, 45]);
      }
    }
    const ms = toast.durationMs ?? 4200;
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== toast.id));
    }, ms);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const send = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    manualCloseRef.current = false;

    function connect() {
      if (manualCloseRef.current) return;
      setConnecting(true);

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        setConnecting(false);
        setError(null);

        const existing = loadStoredSession();
        if (existing) {
          ws.send(
            JSON.stringify({
              type: 'session:reconnect',
              code: existing.code,
              playerId: existing.playerId,
              sessionToken: existing.sessionToken,
            } satisfies ClientMessage),
          );
        }

        if (pingTimerRef.current) window.clearInterval(pingTimerRef.current);
        pingTimerRef.current = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' } satisfies ClientMessage));
          }
        }, 20000);
      };

      ws.onmessage = (event) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(event.data as string) as ServerMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'room:created':
          case 'room:joined': {
            const prof = pendingProfileRef.current || loadStoredProfile();
            saveStoredSession({
              code: msg.code,
              playerId: msg.playerId,
              sessionToken: msg.sessionToken,
              name: prof.name,
              avatarKey: prof.avatarKey,
            });
            setError(null);
            // Update URL cleanly without reloading so host can share link right away
            const nextUrl = `${window.location.pathname}?room=${msg.code}`;
            window.history.replaceState({}, '', nextUrl);
            break;
          }
          case 'room:state': {
            setClockOffsetMs(msg.state.serverNow - Date.now());
            setRoom(msg.state);
            setError(null);
            break;
          }
          case 'room:toast': {
            pushToast(msg.toast);
            break;
          }
          case 'room:error': {
            setError(msg.message);
            break;
          }
          case 'room:kicked': {
            saveStoredSession(null);
            setRoom(null);
            setError(msg.reason);
            window.history.replaceState({}, '', window.location.pathname);
            break;
          }
          case 'session:invalid': {
            saveStoredSession(null);
            setRoom(null);
            break;
          }
          case 'pong': {
            setClockOffsetMs(msg.serverNow - Date.now());
            break;
          }
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (pingTimerRef.current) {
          window.clearInterval(pingTimerRef.current);
          pingTimerRef.current = null;
        }
        if (!manualCloseRef.current) {
          setConnecting(true);
          reconnectTimerRef.current = window.setTimeout(connect, 1800);
        }
      };

      ws.onerror = () => {
        // onclose will trigger auto-reconnect
      };
    }

    connect();

    return () => {
      manualCloseRef.current = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (pingTimerRef.current) window.clearInterval(pingTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [pushToast]);

  const createRoom = useCallback(
    (name: string, avatarKey: AvatarKey) => {
      pendingProfileRef.current = { name, avatarKey };
      saveStoredProfile(name, avatarKey);
      send({ type: 'room:create', name, avatarKey });
    },
    [send],
  );

  const joinRoom = useCallback(
    (code: string, name: string, avatarKey: AvatarKey) => {
      pendingProfileRef.current = { name, avatarKey };
      saveStoredProfile(name, avatarKey);
      send({ type: 'room:join', code: code.toUpperCase().trim(), name, avatarKey });
    },
    [send],
  );

  const leaveRoom = useCallback(() => {
    send({ type: 'room:leave' });
    saveStoredSession(null);
    setRoom(null);
    window.history.replaceState({}, '', window.location.pathname);
  }, [send]);

  return {
    connected,
    connecting,
    room,
    error,
    toasts,
    flashTrigger,
    clockOffsetMs,
    clearError,
    dismissToast,
    pushToast,
    send,
    createRoom,
    joinRoom,
    leaveRoom,
  };
}
