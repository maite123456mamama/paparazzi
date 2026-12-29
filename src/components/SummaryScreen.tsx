import { useState } from 'react';
import { Award, Camera, RotateCcw, Users, X } from 'lucide-react';
import type { CaptureRecord, RoomSnapshot } from '../shared/types';
import { HollywoodAvatar } from './HollywoodAvatar';

const RED_CARPET_IMG = '/src/assets/images/event_red_carpet_1798504623793.jpg';

export function SummaryScreen({
  room,
  onPlayAgainRotate,
  onBackToLobby,
}: {
  room: RoomSnapshot;
  onPlayAgainRotate: () => void;
  onBackToLobby: () => void;
}) {
  const [lightbox, setLightbox] = useState<CaptureRecord | null>(null);
  const summary = room.summary;
  const me = room.players.find((p) => p.id === room.me.id);
  const isHost = Boolean(me?.isHost);

  const sortedPlayers = [...room.players].sort((a, b) => b.score - a.score);
  const confirmedCaptures = room.captures.filter((c) => c.status === 'confirmed');

  const headline =
    summary?.winnerTeam === 'paparazzi'
      ? 'Victoria de la prensa'
      : summary?.winnerTeam === 'celebrity'
        ? 'Triunfo de las estrellas'
        : 'Empate en Sunset Strip';

  return (
    <div className="min-h-screen bg-[#120E0B] pb-12">
      {/* Finale Hero Banner */}
      <section className="relative overflow-hidden border-b border-[#F5EFE2]/12">
        <img
          src={RED_CARPET_IMG}
          alt="Alfombra roja de estreno en Hollywood"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-45"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#120E0B] via-[#120E0B]/70 to-[#120E0B]/40"
          aria-hidden="true"
        />
        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col items-center text-center gap-3">
          <p className="text-xs font-mono-film text-[#F4BE57]">
            Fin de la ronda {room.roundNumber} · Revelación total
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#F5EFE2]">
            {headline}
          </h1>
          <p className="text-sm sm:text-base text-[#EBE2CE]/85 max-w-lg">
            {summary?.reason}
          </p>

          <div className="flex items-center gap-6 pt-3 text-sm">
            <div>
              <p className="font-mono-film text-2xl font-bold text-[#F07A57]">
                {summary?.paparazziScore ?? 0}
              </p>
              <p className="text-xs text-[#CBBDA4]">Paparazzis</p>
            </div>
            <span className="h-8 w-px bg-[#F5EFE2]/20" aria-hidden="true" />
            <div>
              <p className="font-mono-film text-2xl font-bold text-[#F4BE57]">
                {summary?.celebrityScore ?? 0}
              </p>
              <p className="text-xs text-[#CBBDA4]">Celebridades</p>
            </div>
            <span className="h-8 w-px bg-[#F5EFE2]/20" aria-hidden="true" />
            <div>
              <p className="font-mono-film text-2xl font-bold text-[#F5EFE2]">
                {summary?.confirmedPhotos ?? 0}
              </p>
              <p className="text-xs text-[#CBBDA4]">Fotos</p>
            </div>
          </div>

          {isHost && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
              <button
                type="button"
                onClick={onPlayAgainRotate}
                className="min-h-[48px] px-6 rounded-xl bg-[#D95B38] hover:bg-[#E46B49] text-[#F5EFE2] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw size={16} />
                <span>Nueva ronda (rotar roles)</span>
              </button>
              <button
                type="button"
                onClick={onBackToLobby}
                className="min-h-[48px] px-5 rounded-xl bg-[#241B15]/90 hover:bg-[#31251D] border border-[#F5EFE2]/20 text-[#F5EFE2] font-medium text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Users size={16} />
                <span>Volver al lobby</span>
              </button>
            </div>
          )}
        </div>
      </section>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-10">
        {/* Awards */}
        {summary && summary.awards.length > 0 && (
          <section className="flex flex-col gap-4">
            <h2 className="font-display text-2xl font-bold text-[#F5EFE2] flex items-center gap-2">
              <Award size={20} className="text-[#E6A532]" />
              <span>Premios de la noche</span>
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {summary.awards.map((award) => (
                <div
                  key={award.id}
                  className="rounded-xl bg-[#1A130F] border border-[#E6A532]/25 p-4 flex flex-col gap-1"
                >
                  <p className="text-xs font-mono-film text-[#F4BE57]">{award.title}</p>
                  <p className="font-display text-xl font-bold text-[#F5EFE2]">
                    {award.playerName}
                  </p>
                  <p className="text-xs text-[#CBBDA4]">
                    {award.subtitle} · {award.statLabel}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Polaroid Contact Sheet */}
        {confirmedCaptures.length > 0 && (
          <section className="flex flex-col gap-4">
            <h2 className="font-display text-2xl font-bold text-[#F5EFE2] flex items-center gap-2">
              <Camera size={20} className="text-[#D95B38]" />
              <span>Hoja de contactos</span>
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {confirmedCaptures.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setLightbox(c)}
                  className="polaroid-paper rounded-lg p-2 pb-4 text-left transition-transform hover:-translate-y-0.5 cursor-pointer"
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
                      <span className="text-[10px] font-mono-film text-[#CBBDA4]">CAPTURA</span>
                    </div>
                  )}
                  <p className="text-xs font-bold text-[#1A1410] mt-2 truncate">{c.targetName}</p>
                  <p className="text-[11px] text-[#665646] truncate">
                    Por {c.photographerName ?? 'Paparazzi'} · +{c.pointsAwarded} pts
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Full Role Reveal & Standings */}
        <section className="flex flex-col gap-4">
          <h2 className="font-display text-2xl font-bold text-[#F5EFE2]">
            Identidades reveladas
          </h2>
          <div className="rounded-2xl bg-[#1A130F] border border-[#F5EFE2]/10 divide-y divide-[#F5EFE2]/10 overflow-hidden">
            {sortedPlayers.map((p, idx) => (
              <div key={p.id} className="px-4 py-3.5 flex items-center gap-3.5">
                <span className="font-mono-film text-sm text-[#CBBDA4] w-5 shrink-0">
                  {idx + 1}.
                </span>
                <HollywoodAvatar avatarKey={p.avatarKey} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[#F5EFE2] truncate">{p.name}</p>
                  <p
                    className={`text-xs ${
                      p.revealedRole === 'paparazzi' ? 'text-[#F07A57]' : 'text-[#F4BE57]'
                    }`}
                  >
                    {p.revealedRole === 'paparazzi'
                      ? `Paparazzi${p.caught ? ' · Descubierto' : ' · Incógnito'}`
                      : 'Celebridad'}
                    <span className="text-[#CBBDA4]">
                      {p.revealedRole === 'paparazzi'
                        ? ` · ${p.capturesMade} capturas`
                        : ` · ${p.timesSnapped} flashes`}
                    </span>
                  </p>
                </div>
                <span className="font-mono-film text-base font-bold text-[#F5EFE2] shrink-0">
                  {p.score} pts
                </span>
              </div>
            ))}
          </div>
        </section>

        {!isHost && (
          <p className="text-center text-sm text-[#CBBDA4]">
            Esperando a que el anfitrión inicie la siguiente ronda...
          </p>
        )}
      </main>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="polaroid-paper rounded-xl p-3 pb-5 max-w-sm w-full flex flex-col gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            {lightbox.photoDataUrl ? (
              <img
                src={lightbox.photoDataUrl}
                alt={`Foto de ${lightbox.targetName}`}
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
                  {lightbox.targetName}
                </p>
                <p className="text-xs text-[#665646]">
                  Por {lightbox.photographerName ?? 'Paparazzi'}
                  {lightbox.note ? ` · “${lightbox.note}”` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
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
