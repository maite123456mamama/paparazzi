import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Clock,
  Eye,
  EyeOff,
  Flag,
  ImagePlus,
  Newspaper,
  ShieldAlert,
  Sparkles,
  Star,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { CaptureRecord, PublicPlayer, RoomSnapshot } from '../shared/types';
import { HollywoodAvatar } from './HollywoodAvatar';
import { compressPhotoToDataUrl } from '../lib/image';
import { playAlertSound, playShutterSound, triggerHaptic } from '../lib/audio';

const PAPARAZZI_IMG = '/src/assets/images/role_paparazzi_card_1798504622816.jpg';
const CELEBRITY_IMG = '/src/assets/images/role_celebrity_card_1798504623235.jpg';

type MobileTab = 'action' | 'role' | 'feed' | 'players';

function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function GamePlayScreen({
  room,
  clockOffsetMs,
  soundOn,
  onToggleSound,
  onCapture,
  onRespondCapture,
  onAccuse,
  onCompleteMission,
  onTriggerEvent,
  onEndGame,
  onError,
}: {
  room: RoomSnapshot;
  clockOffsetMs: number;
  soundOn: boolean;
  onToggleSound: () => void;
  onCapture: (targetId: string, photoDataUrl: string | null, note: string) => void;
  onRespondCapture: (captureId: string, accepted: boolean) => void;
  onAccuse: (suspectId: string) => void;
  onCompleteMission: () => void;
  onTriggerEvent: () => void;
  onEndGame: () => void;
  onError: (msg: string) => void;
}) {
  const [tab, setTab] = useState<MobileTab>('action');
  const [nowMs, setNowMs] = useState(() => Date.now() + clockOffsetMs);
  const [roleVisible, setRoleVisible] = useState(false);

  // Capture modal state (for Paparazzi)
  const [selectedTarget, setSelectedTarget] = useState<PublicPlayer | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [captureNote, setCaptureNote] = useState('');
  const [compressing, setCompressing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Accusation modal state (for Celebrities)
  const [accuseOpen, setAccuseOpen] = useState(false);
  const [pendingConfirmSuspect, setPendingConfirmSuspect] = useState<PublicPlayer | null>(null);

  // Lightbox for Polaroids
  const [lightboxCapture, setLightboxCapture] = useState<CaptureRecord | null>(null);

  // Dismissed accusation banner id
  const [dismissedAccId, setDismissedAccId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now() + clockOffsetMs);
    }, 300);
    return () => window.clearInterval(id);
  }, [clockOffsetMs]);

  const me = room.players.find((p) => p.id === room.me.id);
  const isHost = Boolean(me?.isHost);
  const isPaparazzi = room.me.role === 'paparazzi';

  const remainingMs = room.endsAt ? Math.max(0, room.endsAt - nowMs) : 0;
  const isUrgent = remainingMs > 0 && remainingMs <= 60_000;

  const activeEvent = room.activeEvent && room.activeEvent.endsAt > nowMs ? room.activeEvent : null;
  const eventSecondsLeft = activeEvent ? Math.max(0, Math.ceil((activeEvent.endsAt - nowMs) / 1000)) : 0;

  const effectiveCooldownMs =
    activeEvent?.type === 'blackout' ? 0 : room.settings.captureCooldownSec * 1000;
  const cooldownLeftSec =
    room.me.lastCaptureAt && effectiveCooldownMs > 0
      ? Math.max(0, Math.ceil((room.me.lastCaptureAt + effectiveCooldownMs - nowMs) / 1000))
      : 0;

  // Celebrities that Paparazzi can target
  const celebrityTargets = room.players.filter(
    (p) => p.id !== room.me.id && !room.me.allyIds.includes(p.id) && p.revealedRole !== 'paparazzi',
  );

  // Suspects that Celebrity can accuse (exclude self and already-caught paparazzis)
  const accusationSuspects = room.players.filter((p) => p.id !== room.me.id && !p.caught);

  // Pending photo verification requests addressed to ME (as Celebrity)
  const pendingForMe = room.captures.filter(
    (c) => c.status === 'pending' && c.targetId === room.me.id,
  );

  // Confirmed photos for Contact Sheet
  const confirmedCaptures = room.captures.filter((c) => c.status === 'confirmed');

  const showAccusationOverlay =
    room.lastAccusation &&
    room.lastAccusation.expiresAt > nowMs &&
    room.lastAccusation.id !== dismissedAccId;

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const compressed = await compressPhotoToDataUrl(file);
      setPhotoDataUrl(compressed);
      playShutterSound();
      triggerHaptic(30);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo cargar la foto.');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmitCapture = () => {
    if (!selectedTarget) return;
    onCapture(selectedTarget.id, photoDataUrl, captureNote);
    playShutterSound();
    triggerHaptic([40, 25, 40]);
    setSelectedTarget(null);
    setPhotoDataUrl(null);
    setCaptureNote('');
  };

  const handleConfirmAccusation = (suspect: PublicPlayer) => {
    onAccuse(suspect.id);
    playAlertSound();
    setPendingConfirmSuspect(null);
    setAccuseOpen(false);
  };

  const renderRoleCard = () => {
    const targetNames = room.me.targetIds
      .map((id) => room.players.find((p) => p.id === id)?.name)
      .filter(Boolean);
    const allyNames = room.me.allyIds
      .map((id) => room.players.find((p) => p.id === id)?.name)
      .filter(Boolean);

    return (
      <section className="rounded-2xl bg-[#1A130F] border border-[#F5EFE2]/12 overflow-hidden">
        {roleVisible ? (
          <div className="flex flex-col">
            <div className="relative h-40 overflow-hidden bg-[#261D17]">
              <img
                src={isPaparazzi ? PAPARAZZI_IMG : CELEBRITY_IMG}
                alt={isPaparazzi ? 'Paparazzi' : 'Celebridad'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1A130F] via-[#1A130F]/35 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                <div>
                  <p className={`text-xs font-mono-film ${isPaparazzi ? 'text-[#F07A57]' : 'text-[#F4BE57]'}`}>
                    {room.me.caught ? 'Descubierto · Cámara confiscada' : isPaparazzi ? 'Pasaporte de prensa' : 'Pase VIP · Estrella'}
                  </p>
                  <h3 className="font-display text-2xl font-bold text-[#F5EFE2]">
                    {isPaparazzi ? 'Paparazzi' : 'Celebridad'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setRoleVisible(false)}
                  className="min-h-[38px] px-3 rounded-lg bg-[#120E0B]/80 border border-[#F5EFE2]/20 text-xs font-medium text-[#F5EFE2] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <EyeOff size={14} />
                  <span>Ocultar</span>
                </button>
              </div>
            </div>

            <div className="p-4 flex flex-col gap-3 text-sm">
              {isPaparazzi && targetNames.length > 0 && (
                <div>
                  <span className="text-xs font-mono-film text-[#F07A57]">Objetivos prioritarios</span>
                  <p className="text-[#F5EFE2] font-medium mt-0.5">{targetNames.join(' · ')}</p>
                </div>
              )}
              {isPaparazzi && allyNames.length > 0 && (
                <div>
                  <span className="text-xs font-mono-film text-[#CBBDA4]">Cómplices</span>
                  <p className="text-[#F4BE57] font-medium mt-0.5">{allyNames.join(' · ')}</p>
                </div>
              )}
              {room.me.secretMission && (
                <div className="rounded-xl bg-[#241B14] border border-[#E6A532]/25 p-3 flex flex-col gap-2">
                  <div>
                    <span className="text-xs font-mono-film text-[#F4BE57]">Reto secreto (+2 pts)</span>
                    <p className="text-[#EBE2CE] text-sm mt-0.5">{room.me.secretMission}</p>
                  </div>
                  {!room.me.missionCompleted ? (
                    <button
                      type="button"
                      onClick={onCompleteMission}
                      className="min-h-[40px] rounded-lg bg-[#E6A532]/15 hover:bg-[#E6A532]/25 border border-[#E6A532]/40 text-xs font-semibold text-[#F4BE57] cursor-pointer"
                    >
                      Marcar reto cumplido
                    </button>
                  ) : (
                    <p className="text-xs text-[#82C99D] inline-flex items-center gap-1 font-medium">
                      <Check size={14} /> Reto cumplido (+2 pts)
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setRoleVisible(true)}
            className="w-full min-h-[120px] p-5 flex items-center justify-between gap-4 text-left hover:bg-[#221914] transition-colors cursor-pointer"
          >
            <div>
              <p className="text-xs font-mono-film text-[#E6A532]">Credencial oculta</p>
              <p className="font-display text-xl font-bold text-[#F5EFE2] mt-0.5">
                Toca para ver tu rol y reto
              </p>
              <p className="text-xs text-[#CBBDA4] mt-1">
                Protegida por si alguien mira tu pantalla.
              </p>
            </div>
            <div className="h-11 w-11 shrink-0 rounded-full bg-[#2B2019] border border-[#E6A532]/40 flex items-center justify-center text-[#F4BE57]">
              <Eye size={19} />
            </div>
          </button>
        )}
      </section>
    );
  };

  const renderActionZone = () => (
    <div className="flex flex-col gap-5">
      {/* Pending Capture Confirmation Alert (for Celebrity) */}
      {pendingForMe.map((cap) => (
        <section
          key={cap.id}
          className="rounded-2xl bg-[#2A1611] border border-[#D95B38]/65 p-4 flex flex-col gap-3 animate-card-rise"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-mono-film text-[#F07A57]">Alerta de flash directa</p>
              <h3 className="font-display text-xl font-bold text-[#F5EFE2]">
                ¿Apareces en esta foto?
              </h3>
            </div>
            <Camera size={20} className="text-[#F07A57] shrink-0" />
          </div>

          {cap.photoDataUrl ? (
            <div className="polaroid-paper rounded-lg p-2 pb-4 max-w-[260px] mx-auto w-full">
              <img
                src={cap.photoDataUrl}
                alt="Posible captura"
                className="w-full aspect-square object-cover rounded-sm"
              />
              {cap.note && (
                <p className="text-xs text-[#2B221B] text-center mt-2 italic">“{cap.note}”</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-[#F8C4B4] bg-[#1E100C] rounded-xl p-3">
              Alguien afirma haberte captado sin ser visto.
              {cap.note ? ` Pista: “${cap.note}”.` : ''}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onRespondCapture(cap.id, false)}
              className="min-h-[46px] rounded-xl bg-[#1A120E] border border-[#F5EFE2]/20 text-sm font-medium text-[#F5EFE2] cursor-pointer"
            >
              No soy yo
            </button>
            <button
              type="button"
              onClick={() => onRespondCapture(cap.id, true)}
              className="min-h-[46px] rounded-xl bg-[#D95B38] hover:bg-[#E46B49] text-sm font-semibold text-[#F5EFE2] cursor-pointer"
            >
              Sí, me captaron
            </button>
          </div>
        </section>
      ))}

      {isPaparazzi ? (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F5EFE2]">
                {room.me.caught ? 'Cámara confiscada' : 'Capturar celebridad'}
              </h2>
              <p className="text-xs text-[#CBBDA4] mt-0.5">
                {room.me.caught
                  ? 'Te descubrieron. Aún puedes observar el resto de la partida.'
                  : cooldownLeftSec > 0
                    ? `Recargando carrete (${cooldownLeftSec}s)...`
                    : 'Elige a quién lograste retratar sin ser visto.'}
              </p>
            </div>
            {cooldownLeftSec > 0 && !room.me.caught && (
              <span className="font-mono-film text-lg font-bold text-[#E6A532] shrink-0">
                {cooldownLeftSec}s
              </span>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
            {celebrityTargets.map((target) => {
              const isPriority = room.me.targetIds.includes(target.id);
              const disabled = room.me.caught || cooldownLeftSec > 0;
              return (
                <button
                  key={target.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setSelectedTarget(target);
                    setPhotoDataUrl(null);
                    setCaptureNote('');
                  }}
                  className={`min-h-[68px] rounded-xl p-3.5 flex items-center gap-3 text-left transition-all border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    isPriority
                      ? 'bg-[#281A14] border-[#D95B38]/60 hover:bg-[#332018]'
                      : 'bg-[#1A130F] border-[#F5EFE2]/12 hover:border-[#E6A532]/50 hover:bg-[#221914]'
                  }`}
                >
                  <HollywoodAvatar avatarKey={target.avatarKey} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-[#F5EFE2] truncate">{target.name}</span>
                      {isPriority && <Star size={14} className="text-[#F4BE57] shrink-0 fill-[#F4BE57]" />}
                    </div>
                    <p className="text-xs text-[#CBBDA4] truncate">
                      {isPriority ? 'Objetivo clave (+4 pts)' : 'Celebridad (+2 pts)'}
                      <span aria-hidden="true"> · </span>
                      {target.timesSnapped} {target.timesSnapped === 1 ? 'foto' : 'fotos'}
                    </p>
                  </div>
                  <Camera size={18} className="text-[#D95B38] shrink-0" />
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="rounded-2xl bg-[#1A130F] border border-[#E6A532]/30 p-5 flex flex-col gap-4">
          <div>
            <p className="text-xs font-mono-film text-[#F4BE57]">Defensa de estrella</p>
            <h2 className="font-display text-2xl font-bold text-[#F5EFE2] mt-0.5">
              ¿Viste a alguien tomarte fotos?
            </h2>
            <p className="text-sm text-[#CBBDA4] mt-1 leading-relaxed">
              Si acusas al paparazzi real lo expones frente a todos y sumas +3 puntos. Si fallas,
              pierdes una acusación.
            </p>
          </div>

          <button
            type="button"
            disabled={room.me.accusationsLeft <= 0}
            onClick={() => setAccuseOpen(true)}
            className="min-h-[54px] w-full rounded-xl bg-[#D95B38] hover:bg-[#E46B49] disabled:opacity-40 disabled:cursor-not-allowed text-[#F5EFE2] font-semibold text-base flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
          >
            <ShieldAlert size={20} />
            <span>
              {room.me.accusationsLeft > 0
                ? `Acusar sospechoso (${room.me.accusationsLeft} ${room.me.accusationsLeft === 1 ? 'restante' : 'restantes'})`
                : 'Sin acusaciones disponibles'}
            </span>
          </button>

          {room.me.secretMission && !room.me.missionCompleted && (
            <div className="pt-3 border-t border-[#F5EFE2]/10 flex flex-col gap-2">
              <p className="text-xs font-mono-film text-[#E6A532]">Reto secreto activo (+2 pts)</p>
              <p className="text-sm text-[#EBE2CE]">{room.me.secretMission}</p>
              <button
                type="button"
                onClick={onCompleteMission}
                className="min-h-[44px] self-start px-4 rounded-xl bg-[#271F16] hover:bg-[#33281C] border border-[#E6A532]/40 text-xs font-semibold text-[#F4BE57] cursor-pointer"
              >
                Completar reto
              </button>
            </div>
          )}
        </section>
      )}

      {/* Host Live Control Panel */}
      {isHost && (
        <section className="rounded-2xl bg-[#16100D] border border-[#F5EFE2]/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-mono-film text-[#CBBDA4]">Control de anfitrión</p>
            <p className="text-sm text-[#F5EFE2]">Mantén la tensión alta con un giro en vivo.</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onTriggerEvent}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#E6A532] hover:bg-[#F4BE57] text-[#120E0B] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Zap size={14} />
              <span>Boletín</span>
            </button>
            <button
              type="button"
              onClick={onEndGame}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#261D17] hover:bg-[#33261E] border border-[#F5EFE2]/15 text-[#F5EFE2] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Flag size={14} />
              <span>Cerrar</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );

  const renderFeedZone = () => (
    <div className="flex flex-col gap-5">
      {confirmedCaptures.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h3 className="font-display text-lg font-bold text-[#F5EFE2]">
            Flashes confirmados ({confirmedCaptures.length})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {confirmedCaptures.slice(0, 6).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setLightboxCapture(c)}
                className="polaroid-paper rounded-lg p-1.5 pb-3 text-left transition-transform active:scale-[0.98] cursor-pointer"
              >
                {c.photoDataUrl ? (
                  <img
                    src={c.photoDataUrl}
                    alt={`Foto de ${c.targetName}`}
                    className="w-full aspect-square object-cover rounded-sm"
                  />
                ) : (
                  <div className="w-full aspect-square rounded-sm bg-[#241B15] flex flex-col items-center justify-center text-[#E6A532] gap-1">
                    <Camera size={22} />
                    <span className="text-[10px] font-mono-film text-[#CBBDA4]">FLASH</span>
                  </div>
                )}
                <p className="text-xs font-semibold text-[#1A1410] mt-1.5 truncate">
                  {c.targetName}
                </p>
                <p className="text-[11px] text-[#665646] truncate">
                  {c.photographerName ? `Por ${c.photographerName}` : 'Autor anónimo'}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-2.5">
        <h3 className="font-display text-lg font-bold text-[#F5EFE2]">Gaceta en vivo</h3>
        <div className="rounded-2xl bg-[#1A130F] border border-[#F5EFE2]/10 divide-y divide-[#F5EFE2]/8 overflow-hidden">
          {room.feed.length === 0 ? (
            <p className="p-4 text-sm text-[#CBBDA4]">Todo está en calma por ahora...</p>
          ) : (
            room.feed.slice(0, 18).map((ev) => (
              <div key={ev.id} className="px-4 py-3 text-sm flex items-start justify-between gap-3">
                <p
                  className={
                    ev.highlight === 'gold'
                      ? 'text-[#F4BE57]'
                      : ev.highlight === 'red'
                        ? 'text-[#F5A087]'
                        : 'text-[#EBE2CE]/90'
                  }
                >
                  {ev.message}
                </p>
                <span className="text-[11px] font-mono-film text-[#CBBDA4]/65 shrink-0">
                  {new Date(ev.timestamp).toLocaleTimeString('es-MX', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );

  const renderPlayersZone = () => (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-bold text-[#F5EFE2]">Invitados en sala</h3>
        <span className="text-xs font-mono-film text-[#CBBDA4]">
          {room.players.filter((p) => p.connected).length} activos
        </span>
      </div>
      <div className="rounded-2xl bg-[#1A130F] border border-[#F5EFE2]/10 divide-y divide-[#F5EFE2]/8 overflow-hidden">
        {room.players.map((p) => {
          const isAlly = room.me.allyIds.includes(p.id);
          return (
            <div key={p.id} className="px-4 py-3 flex items-center gap-3">
              <HollywoodAvatar avatarKey={p.avatarKey} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#F5EFE2] truncate">
                  {p.name}
                  {p.id === room.me.id ? ' (tú)' : ''}
                </p>
                <p className="text-xs text-[#CBBDA4] truncate">
                  {p.caught
                    ? 'Paparazzi expuesto'
                    : isAlly
                      ? 'Cómplice paparazzi'
                      : p.connected
                        ? 'En la fiesta'
                        : 'Reconectando'}
                </p>
              </div>
              <span className="font-mono-film text-xs sm:text-sm font-bold text-[#F4BE57] shrink-0">
                {p.id === room.me.id || isAlly || p.caught
                  ? `${p.score} pts`
                  : p.timesSnapped > 0
                    ? `${p.timesSnapped} ${p.timesSnapped === 1 ? 'flash' : 'flashes'}`
                    : '—'}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#120E0B] pb-20 lg:pb-8">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-[#120E0B]/92 backdrop-blur-md border-b border-[#F5EFE2]/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-lg font-bold text-[#F5EFE2] whitespace-nowrap shrink-0">
              {room.code}
            </span>
            <span className="text-[#F5EFE2]/25" aria-hidden="true">|</span>
            <span
              className={`font-mono-film text-base font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                isUrgent ? 'text-[#F07A57]' : 'text-[#F4BE57]'
              }`}
            >
              <Clock size={14} />
              {formatTimer(remainingMs)}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="font-mono-film text-xs sm:text-sm text-[#EBE2CE] whitespace-nowrap">
              {me?.score ?? 0} pts
            </span>
            <button
              type="button"
              onClick={onToggleSound}
              className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[#CBBDA4] hover:text-[#F5EFE2] hover:bg-[#1E1612] cursor-pointer"
              aria-label={soundOn ? 'Silenciar efectos' : 'Activar efectos'}
            >
              {soundOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>
          </div>
        </div>
      </header>

      {/* Active Sunset Strip Bulletin Banner */}
      {activeEvent && (
        <div className="bg-[#E6A532] text-[#120E0B]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles size={16} className="shrink-0" />
              <p className="text-xs sm:text-sm font-semibold truncate">
                {activeEvent.title}: <span className="font-normal">{activeEvent.description}</span>
              </p>
            </div>
            <span className="font-mono-film text-xs font-bold shrink-0">
              {eventSecondsLeft}s
            </span>
          </div>
        </div>
      )}

      {/* Main Responsive Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 lg:py-7">
        {/* Desktop 2-column layout */}
        <div className="hidden lg:grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 flex flex-col gap-6">
            {renderRoleCard()}
            {renderActionZone()}
          </div>
          <div className="lg:col-span-5 flex flex-col gap-6">
            {renderFeedZone()}
            {renderPlayersZone()}
          </div>
        </div>

        {/* Mobile Tabbed View */}
        <div className="lg:hidden flex flex-col gap-5">
          {tab === 'action' && renderActionZone()}
          {tab === 'role' && renderRoleCard()}
          {tab === 'feed' && renderFeedZone()}
          {tab === 'players' && renderPlayersZone()}
        </div>
      </main>

      {/* Mobile Bottom Thumb Navigation Bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#140F0C]/95 backdrop-blur-md border-t border-[#F5EFE2]/12 pb-safe"
        aria-label="Navegación de la partida"
      >
        <div className="grid grid-cols-4 h-14">
          {[
            { id: 'action' as const, label: isPaparazzi ? 'Capturar' : 'Acción', Icon: isPaparazzi ? Camera : ShieldAlert },
            { id: 'role' as const, label: 'Mi rol', Icon: Eye },
            { id: 'feed' as const, label: 'Gaceta', Icon: Newspaper },
            { id: 'players' as const, label: 'Invitados', Icon: Users },
          ].map((item) => {
            const active = tab === item.id;
            const hasAlert = item.id === 'action' && pendingForMe.length > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  active ? 'text-[#F4BE57]' : 'text-[#CBBDA4]'
                }`}
              >
                <item.Icon size={19} />
                <span className="text-[11px] font-medium leading-none">{item.label}</span>
                {hasAlert && (
                  <span
                    className="absolute top-1.5 right-[28%] h-2 w-2 rounded-full bg-[#D95B38]"
                    aria-label="Alerta pendiente"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Capture Sheet Modal (Paparazzi) */}
      {selectedTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#1A130F] border border-[#F5EFE2]/15 p-5 pb-safe sm:pb-5 flex flex-col gap-4 animate-card-rise max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono-film text-[#F07A57]">Disparo discreto</p>
                <h3 className="font-display text-2xl font-bold text-[#F5EFE2]">
                  {selectedTarget.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTarget(null)}
                className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[#CBBDA4] hover:text-[#F5EFE2] cursor-pointer"
                aria-label="Cerrar"
              >
                <X size={20} />
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoFile}
              className="hidden"
            />

            {photoDataUrl ? (
              <div className="relative polaroid-paper rounded-lg p-2 pb-3 max-w-[260px] mx-auto w-full">
                <img
                  src={photoDataUrl}
                  alt="Vista previa de captura"
                  className="w-full aspect-square object-cover rounded-sm"
                />
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl(null)}
                  className="absolute top-3 right-3 h-8 w-8 rounded-full bg-[#120E0B]/85 text-[#F5EFE2] flex items-center justify-center cursor-pointer"
                  aria-label="Quitar foto"
                >
                  <X size={15} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={compressing}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[120px] rounded-xl border border-dashed border-[#E6A532]/50 bg-[#120E0B] hover:bg-[#19130E] flex flex-col items-center justify-center gap-2 p-4 text-center cursor-pointer"
              >
                <ImagePlus size={26} className="text-[#E6A532]" />
                <span className="text-sm font-semibold text-[#F5EFE2]">
                  {compressing ? 'Procesando carrete...' : 'Adjuntar foto (+1 pt extra)'}
                </span>
                <span className="text-xs text-[#CBBDA4]">
                  Abre tu cámara o elige una foto. También puedes enviar sin imagen.
                </span>
              </button>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="capture-note" className="text-xs text-[#CBBDA4]">
                Pista o nota breve (opcional)
              </label>
              <input
                id="capture-note"
                type="text"
                value={captureNote}
                onChange={(e) => setCaptureNote(e.target.value.slice(0, 80))}
                placeholder="Ej. junto a la mesa con tu copa"
                className="min-h-[46px] rounded-xl bg-[#120E0B] border border-[#F5EFE2]/15 px-3.5 text-sm text-[#F5EFE2] placeholder-[#CBBDA4]/40 focus:outline-none focus:border-[#E6A532]"
              />
            </div>

            <button
              type="button"
              onClick={handleSubmitCapture}
              disabled={compressing}
              className="min-h-[50px] w-full rounded-xl bg-[#D95B38] hover:bg-[#E46B49] text-[#F5EFE2] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Camera size={18} />
              <span>{photoDataUrl ? 'Enviar captura con foto' : 'Registrar captura rápida'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Accusation Suspect Modal (Celebrity) */}
      {accuseOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#1A130F] border border-[#F5EFE2]/15 p-5 pb-safe sm:pb-5 flex flex-col gap-4 animate-card-rise max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono-film text-[#F07A57]">
                  Acusación · {room.me.accusationsLeft} disponibles
                </p>
                <h3 className="font-display text-2xl font-bold text-[#F5EFE2]">
                  {pendingConfirmSuspect ? '¿Estás seguro?' : 'Señala al paparazzi'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPendingConfirmSuspect(null);
                  setAccuseOpen(false);
                }}
                className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[#CBBDA4] hover:text-[#F5EFE2] cursor-pointer"
                aria-label="Cerrar"
              >
                <X size={20} />
              </button>
            </div>

            {pendingConfirmSuspect ? (
              <div className="flex flex-col gap-4">
                <p className="text-sm text-[#EBE2CE] leading-relaxed">
                  Vas a acusar en vivo a{' '}
                  <span className="font-semibold text-[#F4BE57]">
                    {pendingConfirmSuspect.name}
                  </span>{' '}
                  frente a toda la sala. Si es inocente perderás una oportunidad.
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPendingConfirmSuspect(null)}
                    className="min-h-[48px] rounded-xl bg-[#261D17] text-sm font-medium text-[#F5EFE2] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmAccusation(pendingConfirmSuspect)}
                    className="min-h-[48px] rounded-xl bg-[#D95B38] hover:bg-[#E46B49] text-sm font-semibold text-[#F5EFE2] cursor-pointer"
                  >
                    Acusar ahora
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {accusationSuspects.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setPendingConfirmSuspect(s)}
                    className="min-h-[58px] rounded-xl bg-[#120E0B] hover:bg-[#241A15] border border-[#F5EFE2]/12 px-3.5 py-2 flex items-center gap-3 text-left cursor-pointer"
                  >
                    <HollywoodAvatar avatarKey={s.avatarKey} size="sm" />
                    <span className="font-semibold text-[#F5EFE2] flex-1 truncate">{s.name}</span>
                    <AlertTriangle size={16} className="text-[#D95B38] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dramatic Live Accusation Showdown Overlay */}
      {showAccusationOverlay && room.lastAccusation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 backdrop-blur-sm p-4"
          onClick={() => setDismissedAccId(room.lastAccusation!.id)}
        >
          <div
            className={`w-full max-w-sm rounded-2xl border p-6 text-center flex flex-col gap-3 animate-card-rise ${
              room.lastAccusation.hit
                ? 'bg-[#17281D] border-[#5E9C76]'
                : 'bg-[#2B1712] border-[#D95B38]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-mono-film text-[#F4BE57]">
              Alerta de Sunset Strip
            </p>
            <h2 className="font-display text-3xl font-bold text-[#F5EFE2]">
              {room.lastAccusation.hit ? '¡Paparazzi atrapado!' : '¡Falsa alarma!'}
            </h2>
            <p className="text-sm text-[#EBE2CE] leading-relaxed">
              {room.lastAccusation.accuserName} acusó a{' '}
              <span className="font-semibold">{room.lastAccusation.suspectName}</span>.{' '}
              {room.lastAccusation.hit
                ? '¡Era paparazzi y su cámara queda confiscada!'
                : 'Resultó ser una celebridad inocente.'}
            </p>
            <button
              type="button"
              onClick={() => setDismissedAccId(room.lastAccusation!.id)}
              className="mt-2 min-h-[44px] rounded-xl bg-[#F5EFE2] text-[#120E0B] text-sm font-semibold cursor-pointer"
            >
              Continuar
            </button>
          </div>
        </div>
      )}

      {/* Polaroid Lightbox */}
      {lightboxCapture && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
          onClick={() => setLightboxCapture(null)}
        >
          <div
            className="polaroid-paper rounded-xl p-3 pb-5 max-w-sm w-full flex flex-col gap-2 animate-card-rise"
            onClick={(e) => e.stopPropagation()}
          >
            {lightboxCapture.photoDataUrl ? (
              <img
                src={lightboxCapture.photoDataUrl}
                alt={`Captura de ${lightboxCapture.targetName}`}
                className="w-full rounded-sm object-cover max-h-[60vh]"
              />
            ) : (
              <div className="w-full aspect-square rounded-sm bg-[#241B15] flex items-center justify-center text-[#E6A532]">
                <Camera size={40} />
              </div>
            )}
            <div className="flex items-start justify-between gap-2 pt-1">
              <div>
                <p className="font-display text-lg font-bold text-[#1A1410]">
                  {lightboxCapture.targetName}
                </p>
                <p className="text-xs text-[#665646]">
                  {lightboxCapture.photographerName
                    ? `Por ${lightboxCapture.photographerName}`
                    : 'Paparazzi anónimo'}
                  {lightboxCapture.note ? ` · “${lightboxCapture.note}”` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxCapture(null)}
                className="min-h-[34px] min-w-[34px] rounded-lg bg-[#E7DCC7] text-[#1A1410] flex items-center justify-center cursor-pointer"
                aria-label="Cerrar foto"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
