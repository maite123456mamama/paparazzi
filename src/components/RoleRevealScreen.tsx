import { useEffect, useState } from 'react';
import { Eye, EyeOff, FastForward, Lock } from 'lucide-react';
import type { RoomSnapshot } from '../shared/types';
import { playAlertSound, triggerHaptic } from '../lib/audio';

const PAPARAZZI_IMG = '/src/assets/images/role_paparazzi_card_1798504622816.jpg';
const CELEBRITY_IMG = '/src/assets/images/role_celebrity_card_1798504623235.jpg';

export function RoleRevealScreen({
  room,
  clockOffsetMs,
  onSkipReveal,
}: {
  room: RoomSnapshot;
  clockOffsetMs: number;
  onSkipReveal: () => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const [hasPeeked, setHasPeeked] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(12);

  const me = room.players.find((p) => p.id === room.me.id);
  const isHost = Boolean(me?.isHost);
  const isPaparazzi = room.me.role === 'paparazzi';

  useEffect(() => {
    const update = () => {
      if (!room.revealEndsAt) return;
      const now = Date.now() + clockOffsetMs;
      setSecondsLeft(Math.max(0, Math.ceil((room.revealEndsAt - now) / 1000)));
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [room.revealEndsAt, clockOffsetMs]);

  const handleOpen = () => {
    if (!revealed) {
      playAlertSound();
      triggerHaptic([40, 20, 40]);
    }
    setRevealed(true);
    setHasPeeked(true);
  };

  const handleClose = () => {
    setRevealed(false);
  };

  const targetNames = room.me.targetIds
    .map((id) => room.players.find((p) => p.id === id)?.name)
    .filter(Boolean);

  const allyNames = room.me.allyIds
    .map((id) => room.players.find((p) => p.id === id)?.name)
    .filter(Boolean);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#120E0B] px-4 py-8">
      <div className="w-full max-w-md flex flex-col gap-5">
        <div className="text-center flex flex-col gap-1.5">
          <p className="text-xs font-mono-film text-[#E6A532]">
            Ronda {room.roundNumber} · La partida inicia en {secondsLeft}s
          </p>
          <h1 className="font-display text-3xl font-bold text-[#F5EFE2]">
            Sobre confidencial
          </h1>
          <p className="text-sm text-[#CBBDA4]">
            Asegúrate de que nadie mire tu pantalla antes de abrirlo.
          </p>
        </div>

        {/* Secret Card */}
        <div
          className="relative rounded-2xl overflow-hidden border border-[#E6A532]/35 bg-[#1B1410] shadow-2xl select-none"
          style={{ minHeight: '420px' }}
          onPointerDown={handleOpen}
          onPointerUp={handleClose}
          onPointerLeave={handleClose}
          onPointerCancel={handleClose}
        >
          {revealed ? (
            <div className="h-full flex flex-col animate-card-rise">
              <div className="relative h-52 overflow-hidden bg-[#261D17]">
                <img
                  src={isPaparazzi ? PAPARAZZI_IMG : CELEBRITY_IMG}
                  alt={isPaparazzi ? 'Rol Paparazzi' : 'Rol Celebridad'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1B1410] via-[#1B1410]/30 to-transparent" />
                <div className="absolute bottom-3 left-5 right-5 flex items-end justify-between">
                  <div>
                    <p
                      className={`text-xs font-mono-film ${
                        isPaparazzi ? 'text-[#F07A57]' : 'text-[#F4BE57]'
                      }`}
                    >
                      {isPaparazzi ? 'Pasaporte de prensa' : 'Pase VIP · Estrella'}
                    </p>
                    <h2 className="font-display text-3xl font-bold text-[#F5EFE2]">
                      {isPaparazzi ? 'Paparazzi' : 'Celebridad'}
                    </h2>
                  </div>
                  <Eye size={20} className="text-[#F5EFE2]/70 mb-1" />
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col gap-3 text-sm text-[#EBE2CE]">
                {isPaparazzi ? (
                  <>
                    <p className="leading-relaxed text-[#CBBDA4]">
                      Toma fotos discretas de las celebridades sin ser descubierto. Evita apuntar la
                      cámara de forma obvia.
                    </p>
                    {targetNames.length > 0 && (
                      <div className="rounded-xl bg-[#271C15] border border-[#D95B38]/35 p-3">
                        <p className="text-xs font-mono-film text-[#F07A57] mb-1">
                          Objetivos prioritarios (+2 pts extra)
                        </p>
                        <p className="font-semibold text-[#F5EFE2]">{targetNames.join(' · ')}</p>
                      </div>
                    )}
                    {allyNames.length > 0 && (
                      <div className="text-xs text-[#CBBDA4]">
                        Cómplices en la prensa: <span className="text-[#F4BE57] font-medium">{allyNames.join(', ')}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <p className="leading-relaxed text-[#CBBDA4]">
                      Disfruta la fiesta sin caer en el lente. Tienes{' '}
                      <span className="text-[#F4BE57] font-semibold">
                        {room.me.accusationsLeft} acusaciones
                      </span>{' '}
                      para exponer a los paparazzis.
                    </p>
                    {room.me.secretMission && (
                      <div className="rounded-xl bg-[#251E14] border border-[#E6A532]/35 p-3">
                        <p className="text-xs font-mono-film text-[#F4BE57] mb-1">
                          Reto secreto (+2 pts)
                        </p>
                        <p className="text-[#F5EFE2]">{room.me.secretMission}</p>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleOpen}
              className="w-full h-full min-h-[420px] flex flex-col items-center justify-center gap-4 p-6 text-center cursor-pointer bg-gradient-to-b from-[#211812] to-[#17110D]"
            >
              <div className="h-16 w-16 rounded-full bg-[#2E2118] border border-[#E6A532]/50 flex items-center justify-center text-[#F4BE57]">
                <Lock size={26} />
              </div>
              <div className="flex flex-col gap-1.5">
                <p className="font-display text-2xl font-bold text-[#F5EFE2]">
                  {hasPeeked ? 'Identidad oculta' : 'Mantén presionado'}
                </p>
                <p className="text-sm text-[#CBBDA4] max-w-[260px]">
                  {hasPeeked
                    ? 'Vuelve a presionar si quieres repasar tu rol antes de empezar.'
                    : 'Mantén pulsada esta tarjeta para revelar tu rol en secreto y suelta para ocultarlo.'}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-mono-film text-[#E6A532] pt-2">
                <EyeOff size={14} />
                Confidencial · Solo para {me?.name}
              </span>
            </button>
          )}
        </div>

        {/* Backup toggle for desktop / accessibility */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => (revealed ? handleClose() : handleOpen())}
            className="min-h-[44px] flex-1 rounded-xl bg-[#241B15] hover:bg-[#2E231C] border border-[#F5EFE2]/15 text-sm font-medium text-[#F5EFE2] cursor-pointer"
          >
            {revealed ? 'Ocultar rol' : 'Ver mi rol'}
          </button>

          {isHost && (
            <button
              type="button"
              onClick={onSkipReveal}
              className="min-h-[44px] px-4 rounded-xl bg-[#E6A532] hover:bg-[#F4BE57] text-[#120E0B] text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <span>Empezar ya</span>
              <FastForward size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
