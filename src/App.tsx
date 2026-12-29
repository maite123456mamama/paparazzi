/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import { usePaparazziSocket } from './lib/socket';
import { setSoundEnabled } from './lib/audio';
import { LandingScreen } from './components/LandingScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { RoleRevealScreen } from './components/RoleRevealScreen';
import { GamePlayScreen } from './components/GamePlayScreen';
import { SummaryScreen } from './components/SummaryScreen';
import { ToastStack } from './components/ToastStack';

export default function App() {
  const [soundOn, setSoundOn] = useState(true);

  const initialRoomCode = useMemo(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    } catch {
      return '';
    }
  }, []);

  const {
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
  } = usePaparazziSocket();

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
  };

  return (
    <div className="min-h-screen bg-[#120E0B] text-[#F5EFE2]">
      {/* Subtle 35mm film grain layer */}
      <div className="film-grain" aria-hidden="true" />

      {/* Real-time notification toasts & flashbulb burst */}
      <ToastStack toasts={toasts} onDismiss={dismissToast} flashTrigger={flashTrigger} />

      {!room ? (
        <LandingScreen
          connected={connected}
          connecting={connecting}
          error={error}
          onClearError={clearError}
          onCreateRoom={createRoom}
          onJoinRoom={joinRoom}
          initialRoomCode={initialRoomCode}
        />
      ) : room.phase === 'lobby' ? (
        <LobbyScreen
          room={room}
          soundOn={soundOn}
          onToggleSound={toggleSound}
          onUpdateSettings={(settings) => send({ type: 'host:updateSettings', settings })}
          onKick={(targetId) => send({ type: 'host:kick', targetId })}
          onStartGame={() => send({ type: 'host:startGame', rotateRoles: false })}
          onLeave={leaveRoom}
          onToggleReady={(ready) => send({ type: 'player:ready', ready })}
          onCopySuccess={(msg) =>
            pushToast({
              id: `copy_${Date.now()}`,
              title: msg,
              body: 'Compártelo con tus amigos para que se unan.',
              tone: 'gold',
              durationMs: 2600,
            })
          }
        />
      ) : room.phase === 'reveal' ? (
        <RoleRevealScreen
          room={room}
          clockOffsetMs={clockOffsetMs}
          onSkipReveal={() => send({ type: 'host:skipReveal' })}
        />
      ) : room.phase === 'playing' ? (
        <GamePlayScreen
          room={room}
          clockOffsetMs={clockOffsetMs}
          soundOn={soundOn}
          onToggleSound={toggleSound}
          onCapture={(targetId, photoDataUrl, note) =>
            send({ type: 'game:capture', targetId, photoDataUrl, note })
          }
          onRespondCapture={(captureId, accepted) =>
            send({ type: 'game:respondCapture', captureId, accepted })
          }
          onAccuse={(suspectId) => send({ type: 'game:accuse', suspectId })}
          onCompleteMission={() => send({ type: 'game:completeMission' })}
          onTriggerEvent={() => send({ type: 'host:triggerEvent' })}
          onEndGame={() => send({ type: 'host:endGame' })}
          onError={(msg) =>
            pushToast({
              id: `err_${Date.now()}`,
              title: 'Aviso',
              body: msg,
              tone: 'red',
              durationMs: 3200,
            })
          }
        />
      ) : (
        <SummaryScreen
          room={room}
          onPlayAgainRotate={() => send({ type: 'host:startGame', rotateRoles: true })}
          onBackToLobby={() => send({ type: 'host:backToLobby' })}
        />
      )}
    </div>
  );
}
