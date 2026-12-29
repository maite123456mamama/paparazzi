import { useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  Share2,
  UserMinus,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RoomSettings, RoomSnapshot } from '../shared/types';
import { HollywoodAvatar } from './HollywoodAvatar';

export function LobbyScreen({
  room,
  soundOn,
  onToggleSound,
  onUpdateSettings,
  onKick,
  onStartGame,
  onLeave,
  onToggleReady,
  onCopySuccess,
}: {
  room: RoomSnapshot;
  soundOn: boolean;
  onToggleSound: () => void;
  onUpdateSettings: (settings: Partial<RoomSettings>) => void;
  onKick: (targetId: string) => void;
  onStartGame: () => void;
  onLeave: () => void;
  onToggleReady: (ready: boolean) => void;
  onCopySuccess: (msg: string) => void;
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const me = room.players.find((p) => p.id === room.me.id);
  const isHost = Boolean(me?.isHost);
  const maxPaparazzi = Math.max(1, room.players.length - 1);
  const connectedCount = room.players.filter((p) => p.connected).length;

  const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${room.code}`;

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(true);
      onCopySuccess(label);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      onCopySuccess(`Código: ${room.code}`);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Paparazzi · Sala ${room.code}`,
          text: `Únete a mi partida de Paparazzi (Hollywood 1969). Código: ${room.code}`,
          url: inviteUrl,
        });
        return;
      } catch {
        // User cancelled or unsupported — fall back to copy
      }
    }
    copyText(inviteUrl, 'Enlace de invitación copiado');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#120E0B] pb-24 lg:pb-10">
      <header className="sticky top-0 z-30 bg-[#120E0B]/90 backdrop-blur-md border-b border-[#F5EFE2]/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="font-display text-xl font-bold text-[#F5EFE2] whitespace-nowrap shrink-0">
            Paparazzi
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[#CBBDA4] hover:text-[#F5EFE2] hover:bg-[#1E1612] cursor-pointer"
              aria-label={soundOn ? 'Silenciar efectos' : 'Activar efectos'}
            >
              {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
            <button
              type="button"
              onClick={onLeave}
              className="min-h-[40px] px-3 rounded-lg text-xs font-medium text-[#CBBDA4] hover:text-[#F5EFE2] hover:bg-[#1E1612] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <LogOut size={15} />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 lg:py-8 grid lg:grid-cols-12 gap-6 lg:gap-8">
        {/* Left: Marquee room code + Roster */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <section className="rounded-2xl bg-[#1B1410] border border-[#E6A532]/30 overflow-hidden">
            <div className="film-sprockets opacity-70" aria-hidden="true" />
            <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div>
                <p className="text-xs font-mono-film text-[#E6A532] mb-1">
                  Sala de espera · {connectedCount}/{room.players.length} en línea
                </p>
                <div className="font-mono-film text-4xl sm:text-5xl font-bold tracking-[0.22em] text-[#F5EFE2]">
                  {room.code}
                </div>
                <p className="text-xs text-[#CBBDA4] mt-2">
                  Comparte el código o el enlace para que todos entren desde su móvil.
                </p>
              </div>
              <div className="flex sm:flex-col gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => copyText(room.code, `Código ${room.code} copiado`)}
                  className="min-h-[44px] flex-1 sm:flex-initial px-4 rounded-xl bg-[#271E18] hover:bg-[#32271F] border border-[#F5EFE2]/15 text-sm font-medium text-[#F5EFE2] inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  {copiedCode ? <Check size={16} className="text-[#82C99D]" /> : <Copy size={16} />}
                  <span>Copiar código</span>
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="min-h-[44px] flex-1 sm:flex-initial px-4 rounded-xl bg-[#E6A532] hover:bg-[#F4BE57] text-[#120E0B] text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Share2 size={16} />
                  <span>Invitar</span>
                </button>
              </div>
            </div>
            <div className="film-sprockets opacity-70" aria-hidden="true" />
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-[#F5EFE2] flex items-center gap-2">
                <Users size={18} className="text-[#E6A532]" />
                <span>Lista de invitados</span>
              </h2>
              <span className="text-xs font-mono-film text-[#CBBDA4]">
                {room.players.length} registrados · Nombres únicos
              </span>
            </div>

            <div className="divide-y divide-[#F5EFE2]/10 rounded-2xl bg-[#1A130F] border border-[#F5EFE2]/10 overflow-hidden">
              {room.players.map((p) => {
                const isMe = p.id === room.me.id;
                return (
                  <div
                    key={p.id}
                    className="px-4 py-3.5 min-h-[64px] flex items-center gap-3.5"
                  >
                    <HollywoodAvatar avatarKey={p.avatarKey} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#F5EFE2] truncate">{p.name}</span>
                        {isMe && <span className="text-xs text-[#E6A532] font-medium shrink-0">Tú</span>}
                        {p.isHost && (
                          <Crown size={14} className="text-[#E6A532] shrink-0" aria-label="Anfitrión" />
                        )}
                      </div>
                      <p className="text-xs text-[#CBBDA4] truncate">
                        {p.alias}
                        <span aria-hidden="true"> · </span>
                        {p.connected ? (p.ready ? 'Listo' : 'Esperando') : 'Reconectando'}
                      </p>
                    </div>
                    {isHost && !isMe && (
                      <button
                        type="button"
                        onClick={() => onKick(p.id)}
                        className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[#CBBDA4] hover:text-[#F07A57] hover:bg-[#2B1712] cursor-pointer"
                        aria-label={`Retirar a ${p.name}`}
                      >
                        <UserMinus size={16} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: Host Settings + Start Action */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <section className="rounded-2xl bg-[#1A130F] border border-[#F5EFE2]/10 p-5 sm:p-6 flex flex-col gap-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#F5EFE2]">
                Reglas de la ronda
              </h2>
              <p className="text-xs text-[#CBBDA4] mt-1">
                {isHost
                  ? 'Ajusta el equilibrio de roles antes de repartir los sobres.'
                  : 'El anfitrión está ajustando la partida.'}
              </p>
            </div>

            {/* Paparazzi count */}
            <div className="flex items-center justify-between gap-4 py-2 border-b border-[#F5EFE2]/10">
              <div>
                <p className="text-sm font-medium text-[#F5EFE2]">Paparazzis</p>
                <p className="text-xs text-[#CBBDA4]">
                  {Math.max(0, room.players.length - room.settings.paparazziCount)} celebridades aprox.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!isHost || room.settings.paparazziCount <= 1}
                  onClick={() =>
                    onUpdateSettings({ paparazziCount: room.settings.paparazziCount - 1 })
                  }
                  className="min-h-[40px] min-w-[40px] rounded-lg bg-[#271E18] text-[#F5EFE2] disabled:opacity-35 font-bold cursor-pointer"
                >
                  −
                </button>
                <span className="font-mono-film w-7 text-center text-base font-bold text-[#F4BE57]">
                  {Math.min(room.settings.paparazziCount, maxPaparazzi)}
                </span>
                <button
                  type="button"
                  disabled={!isHost || room.settings.paparazziCount >= maxPaparazzi}
                  onClick={() =>
                    onUpdateSettings({ paparazziCount: room.settings.paparazziCount + 1 })
                  }
                  className="min-h-[40px] min-w-[40px] rounded-lg bg-[#271E18] text-[#F5EFE2] disabled:opacity-35 font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* Duration */}
            <div className="flex flex-col gap-2 py-2 border-b border-[#F5EFE2]/10">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-[#F5EFE2]">Duración de la ronda</span>
                <span className="font-mono-film text-sm text-[#F4BE57]">{room.settings.durationMinutes} min</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[5, 10, 15, 20].map((m) => (
                  <button
                    key={m}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ durationMinutes: m })}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                      room.settings.durationMinutes === m
                        ? 'bg-[#E6A532] text-[#120E0B]'
                        : 'bg-[#120E0B] text-[#CBBDA4] border border-[#F5EFE2]/10 hover:text-[#F5EFE2]'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            {/* Accusations per celebrity */}
            <div className="flex items-center justify-between gap-4 py-2 border-b border-[#F5EFE2]/10">
              <div>
                <p className="text-sm font-medium text-[#F5EFE2]">Acusaciones por estrella</p>
                <p className="text-xs text-[#CBBDA4]">Límite para evitar adivinar al azar</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!isHost || room.settings.accusationsPerCelebrity <= 1}
                  onClick={() =>
                    onUpdateSettings({
                      accusationsPerCelebrity: room.settings.accusationsPerCelebrity - 1,
                    })
                  }
                  className="min-h-[40px] min-w-[40px] rounded-lg bg-[#271E18] text-[#F5EFE2] disabled:opacity-35 font-bold cursor-pointer"
                >
                  −
                </button>
                <span className="font-mono-film w-7 text-center text-base font-bold text-[#F4BE57]">
                  {room.settings.accusationsPerCelebrity}
                </span>
                <button
                  type="button"
                  disabled={!isHost || room.settings.accusationsPerCelebrity >= 5}
                  onClick={() =>
                    onUpdateSettings({
                      accusationsPerCelebrity: room.settings.accusationsPerCelebrity + 1,
                    })
                  }
                  className="min-h-[40px] min-w-[40px] rounded-lg bg-[#271E18] text-[#F5EFE2] disabled:opacity-35 font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* Toggles */}
            <div className="flex flex-col gap-3">
              {[
                {
                  key: 'paparazziKnowEachOther' as const,
                  title: 'Paparazzis se conocen',
                  desc: 'Los fotógrafos ven quién más está en su equipo',
                },
                {
                  key: 'requirePhotoConfirmation' as const,
                  title: 'Confirmación de celebridad',
                  desc: 'La estrella valida si aparece en la captura',
                },
                {
                  key: 'autoEvents' as const,
                  title: 'Boletines sorpresa automáticos',
                  desc: 'Activa Alfombra Roja, Apagón y otros giros',
                },
              ].map((t) => {
                const checked = room.settings[t.key];
                return (
                  <button
                    key={t.key}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ [t.key]: !checked })}
                    className="w-full min-h-[48px] flex items-center justify-between gap-4 text-left disabled:opacity-80 cursor-pointer disabled:cursor-default"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#F5EFE2]">{t.title}</p>
                      <p className="text-xs text-[#CBBDA4]">{t.desc}</p>
                    </div>
                    <span
                      className={`h-7 w-12 shrink-0 rounded-full p-1 transition-colors flex items-center ${
                        checked ? 'bg-[#E6A532] justify-end' : 'bg-[#2E241E] justify-start'
                      }`}
                    >
                      <span className="h-5 w-5 rounded-full bg-[#120E0B]" />
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Desktop start button */}
            <div className="hidden lg:block pt-2">
              {isHost ? (
                <button
                  type="button"
                  disabled={room.players.length < 2}
                  onClick={onStartGame}
                  className="min-h-[52px] w-full rounded-xl bg-[#D95B38] hover:bg-[#E46B49] disabled:opacity-45 disabled:cursor-not-allowed text-[#F5EFE2] font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
                >
                  <Play size={17} />
                  <span>Asignar roles y empezar</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleReady(!me?.ready)}
                  className={`min-h-[52px] w-full rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    me?.ready
                      ? 'bg-[#271E18] border border-[#5E9C76]/50 text-[#9AD4AE]'
                      : 'bg-[#E6A532] text-[#120E0B]'
                  }`}
                >
                  <Check size={17} />
                  <span>{me?.ready ? 'Listo para empezar' : 'Marcar como listo'}</span>
                </button>
              )}
              {room.players.length < 2 && (
                <p className="text-xs text-[#CBBDA4] text-center mt-2">
                  Esperando al menos 1 invitado más para repartir los roles.
                </p>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Mobile sticky bottom CTA */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 p-3 pb-safe bg-gradient-to-t from-[#120E0B] via-[#120E0B] to-transparent">
        {isHost ? (
          <button
            type="button"
            disabled={room.players.length < 2}
            onClick={onStartGame}
            className="min-h-[50px] w-full rounded-xl bg-[#D95B38] hover:bg-[#E46B49] disabled:opacity-45 text-[#F5EFE2] font-semibold text-sm flex items-center justify-center gap-2 shadow-xl active:scale-[0.99] cursor-pointer"
          >
            <Play size={17} />
            <span>
              {room.players.length < 2 ? 'Esperando más invitados...' : 'Asignar roles y empezar'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onToggleReady(!me?.ready)}
            className={`min-h-[50px] w-full rounded-xl font-semibold text-sm flex items-center justify-center gap-2 shadow-xl cursor-pointer ${
              me?.ready
                ? 'bg-[#1D2B22] border border-[#5E9C76]/60 text-[#9AD4AE]'
                : 'bg-[#E6A532] text-[#120E0B]'
            }`}
          >
            <Check size={17} />
            <span>{me?.ready ? 'Listo · Esperando inicio' : 'Estoy listo'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
