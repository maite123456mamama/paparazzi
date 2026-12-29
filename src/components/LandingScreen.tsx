import { useEffect, useState } from 'react';
import { ArrowRight, Camera, ShieldAlert, Sparkles, Users } from 'lucide-react';
import type { AvatarKey } from '../shared/types';
import { AvatarPicker } from './HollywoodAvatar';
import { loadStoredProfile } from '../lib/socket';

const HERO_IMG = '/src/assets/images/hero_hollywood_sunset_1798504622952.jpg';

export function LandingScreen({
  connected,
  connecting,
  error,
  onClearError,
  onCreateRoom,
  onJoinRoom,
  initialRoomCode,
}: {
  connected: boolean;
  connecting: boolean;
  error: string | null;
  onClearError: () => void;
  onCreateRoom: (name: string, avatarKey: AvatarKey) => void;
  onJoinRoom: (code: string, name: string, avatarKey: AvatarKey) => void;
  initialRoomCode: string;
}) {
  const stored = loadStoredProfile();
  const [mode, setMode] = useState<'join' | 'create'>(initialRoomCode ? 'join' : 'create');
  const [name, setName] = useState(stored.name);
  const [code, setCode] = useState(initialRoomCode);
  const [avatarKey, setAvatarKey] = useState<AvatarKey>(stored.avatarKey);
  const [heroError, setHeroError] = useState(false);

  useEffect(() => {
    if (initialRoomCode) {
      setCode(initialRoomCode);
      setMode('join');
    }
  }, [initialRoomCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    if (mode === 'create') {
      onCreateRoom(name, avatarKey);
    } else {
      onJoinRoom(code, name, avatarKey);
    }
  };

  const canSubmit = connected && name.trim().length >= 2 && (mode === 'create' || code.trim().length >= 3);

  return (
    <div className="min-h-screen flex flex-col bg-[#120E0B]">
      {/* Top Bar Contract: single wordmark, concise links, 1 primary action */}
      <header className="sticky top-0 z-30 bg-[#120E0B]/88 backdrop-blur-md border-b border-[#F5EFE2]/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-6">
          <a
            href="#inicio"
            className="font-display text-xl font-bold tracking-tight text-[#F5EFE2] whitespace-nowrap shrink-0"
          >
            Paparazzi
          </a>
          <nav className="hidden md:flex items-center gap-6 text-sm text-[#CBBDA4]">
            <a href="#como-funciona" className="hover:text-[#F5EFE2] transition-colors whitespace-nowrap shrink-0">
              Cómo jugar
            </a>
            <a href="#roles" className="hover:text-[#F5EFE2] transition-colors whitespace-nowrap shrink-0">
              Roles
            </a>
            <a href="#giros" className="hover:text-[#F5EFE2] transition-colors whitespace-nowrap shrink-0">
              Boletines
            </a>
          </nav>
          <button
            type="button"
            onClick={() => {
              setMode('join');
              document.getElementById('acceso-sala')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#E6A532] text-[#120E0B] hover:bg-[#F4BE57] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Unirse a sala
          </button>
        </div>
      </header>

      <main id="inicio" className="flex-1">
        {/* Cinematic Split Hero */}
        <section className="relative overflow-hidden border-b border-[#F5EFE2]/10">
          {!heroError ? (
            <img
              src={HERO_IMG}
              alt="Sunset Strip en Hollywood al atardecer de 1969"
              referrerPolicy="no-referrer"
              onError={() => setHeroError(true)}
              className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
            />
          ) : (
            <div
              className="absolute inset-0 bg-gradient-to-br from-[#3A2416] via-[#1C1410] to-[#120E0B]"
              aria-hidden="true"
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#120E0B] via-[#120E0B]/75 to-[#120E0B]/45"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-10 lg:py-16 grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Editorial Copy Column */}
            <div className="lg:col-span-7 flex flex-col justify-center gap-5">
              <p className="text-xs font-mono-film text-[#F4BE57] tracking-wider">
                Hollywood 1969 · Multijugador en vivo · Sin repetir roles
              </p>
              <h1
                className="font-display font-bold text-[#F5EFE2] leading-[1.06] tracking-tight"
                style={{ fontSize: 'clamp(2.4rem, 5.2vw, 4.1rem)', textWrap: 'balance' }}
              >
                Dispara la foto perfecta antes de que te descubran
              </h1>
              <p className="text-base sm:text-lg text-[#EBE2CE]/85 max-w-xl leading-relaxed">
                Cada invitado recibe en su móvil un rol secreto: paparazzi o celebridad.
                Conecta a todo tu grupo en tiempo real, envía alertas de flash al instante y
                revive la noche en una hoja de contactos polaroid.
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#CBBDA4] pt-1">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Users size={15} className="text-[#E6A532]" />
                  2 a 24 jugadores
                </span>
                <span aria-hidden="true" className="text-[#F5EFE2]/25">·</span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Camera size={15} className="text-[#D95B38]" />
                  Cámara real opcional
                </span>
                <span aria-hidden="true" className="text-[#F5EFE2]/25">·</span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Sparkles size={15} className="text-[#E6A532]" />
                  Alertas en tiempo real
                </span>
              </div>
            </div>

            {/* Room Create / Join Panel */}
            <div id="acceso-sala" className="lg:col-span-5 flex flex-col justify-center">
              <form
                onSubmit={handleSubmit}
                className="rounded-2xl bg-[#1A130F]/94 backdrop-blur-md border border-[#F5EFE2]/15 p-5 sm:p-6 shadow-2xl flex flex-col gap-5 animate-card-rise"
              >
                {/* Segmented interactive mode switch */}
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#120E0B] border border-[#F5EFE2]/10">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('create');
                      onClearError();
                    }}
                    className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      mode === 'create'
                        ? 'bg-[#E6A532] text-[#120E0B]'
                        : 'text-[#CBBDA4] hover:text-[#F5EFE2]'
                    }`}
                  >
                    Crear sala
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('join');
                      onClearError();
                    }}
                    className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      mode === 'join'
                        ? 'bg-[#E6A532] text-[#120E0B]'
                        : 'text-[#CBBDA4] hover:text-[#F5EFE2]'
                    }`}
                  >
                    Unirse
                  </button>
                </div>

                {mode === 'join' && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="room-code" className="text-xs font-medium text-[#CBBDA4]">
                      Código de la sala
                    </label>
                    <input
                      id="room-code"
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                      placeholder="Ej. CINE"
                      autoComplete="off"
                      className="min-h-[48px] w-full rounded-xl bg-[#120E0B] border border-[#F5EFE2]/15 px-4 text-[#F5EFE2] placeholder-[#CBBDA4]/40 font-mono-film text-lg tracking-[0.22em] uppercase focus:outline-none focus:border-[#E6A532]"
                    />
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="player-name" className="text-xs font-medium text-[#CBBDA4]">
                    Tu nombre (único en la sala)
                  </label>
                  <input
                    id="player-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value.slice(0, 20))}
                    placeholder="Ej. Valeria, Marco, Leo..."
                    autoComplete="nickname"
                    className="min-h-[48px] w-full rounded-xl bg-[#120E0B] border border-[#F5EFE2]/15 px-4 text-[#F5EFE2] placeholder-[#CBBDA4]/40 focus:outline-none focus:border-[#E6A532]"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-[#CBBDA4]">Elige tu emblema</span>
                  <AvatarPicker value={avatarKey} onChange={setAvatarKey} />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#2E1711] border border-[#D95B38]/60 px-3.5 py-2.5 text-sm text-[#F8C4B4] flex items-start gap-2"
                  >
                    <ShieldAlert size={16} className="shrink-0 mt-0.5 text-[#D95B38]" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="min-h-[50px] w-full rounded-xl bg-[#D95B38] hover:bg-[#E46B49] disabled:opacity-45 disabled:cursor-not-allowed text-[#F5EFE2] font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
                >
                  <span>
                    {connecting
                      ? 'Conectando...'
                      : mode === 'create'
                        ? 'Abrir nueva sala'
                        : 'Entrar a la premiere'}
                  </span>
                  {connected && <ArrowRight size={17} />}
                </button>
              </form>
            </div>
          </div>
        </section>

        {/* How it works — clean editorial 3-column rhythm */}
        <section id="como-funciona" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="flex flex-col gap-2 mb-8">
            <p className="text-xs font-mono-film text-[#E6A532]">01. Dinámica de la noche</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5EFE2]">
              Tres actos, pura tensión
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
            <div className="pt-5 border-t border-[#F5EFE2]/15 flex flex-col gap-2">
              <span className="font-mono-film text-xs text-[#CBBDA4]">Acto I</span>
              <h3 className="font-display text-xl font-semibold text-[#F5EFE2]">Reparto secreto único</h3>
              <p className="text-sm text-[#CBBDA4] leading-relaxed">
                Nadie puede repetir nombre ni recibir doble rol. El servidor baraja y entrega cada sobre
                confidencial directamente en su teléfono.
              </p>
            </div>

            <div className="pt-5 border-t border-[#F5EFE2]/15 flex flex-col gap-2">
              <span className="font-mono-film text-xs text-[#CBBDA4]">Acto II</span>
              <h3 className="font-display text-xl font-semibold text-[#F5EFE2]">Capturas y acusaciones</h3>
              <p className="text-sm text-[#CBBDA4] leading-relaxed">
                Los paparazzis fotografían celebridades en secreto; las estrellas pueden lanzar una acusación
                y exponerlos frente a todo el grupo.
              </p>
            </div>

            <div className="pt-5 border-t border-[#F5EFE2]/15 flex flex-col gap-2">
              <span className="font-mono-film text-xs text-[#CBBDA4]">Acto III</span>
              <h3 className="font-display text-xl font-semibold text-[#F5EFE2]">Premiere y revelación</h3>
              <p className="text-sm text-[#CBBDA4] leading-relaxed">
                Al caer el telón se desvelan todas las identidades, se entregan los premios de la noche y
                se muestra la hoja de contactos completa.
              </p>
            </div>
          </div>
        </section>

        {/* Roles & Live Twists Preview */}
        <section id="roles" className="border-t border-[#F5EFE2]/10 bg-[#17110D]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid lg:grid-cols-2 gap-8 items-stretch">
            <div className="rounded-2xl overflow-hidden bg-[#1D1612] border border-[#F5EFE2]/10 grid sm:grid-cols-5">
              <div className="sm:col-span-2 aspect-[4/3] sm:aspect-auto bg-[#261D17] overflow-hidden">
                <img
                  src="/src/assets/images/role_paparazzi_card_1798504622816.jpg"
                  alt="Cámara Leica clásica sobre mesa de café"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-3 p-5 sm:p-6 flex flex-col justify-center gap-2">
                <span className="text-xs font-mono-film text-[#D95B38]">Rol secreto</span>
                <h3 className="font-display text-2xl font-bold text-[#F5EFE2]">Paparazzi</h3>
                <p className="text-sm text-[#CBBDA4] leading-relaxed">
                  Capta fotos discretas de las celebridades, especialmente de tus objetivos prioritarios.
                  Evita levantar sospechas o te confiscarán la cámara.
                </p>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden bg-[#1D1612] border border-[#F5EFE2]/10 grid sm:grid-cols-5">
              <div className="sm:col-span-2 aspect-[4/3] sm:aspect-auto bg-[#261D17] overflow-hidden">
                <img
                  src="/src/assets/images/role_celebrity_card_1798504623235.jpg"
                  alt="Gafas de sol y copa de cóctel bajo luz dorada"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-3 p-5 sm:p-6 flex flex-col justify-center gap-2">
                <span className="text-xs font-mono-film text-[#E6A532]">Rol secreto</span>
                <h3 className="font-display text-2xl font-bold text-[#F5EFE2]">Celebridad</h3>
                <p className="text-sm text-[#CBBDA4] leading-relaxed">
                  Disfruta la fiesta sin caer en el lente. Cumple tu reto secreto y usa tus acusaciones
                  limitadas para desenmascarar a la prensa oculta.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="giros" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="flex flex-col gap-2 mb-8">
            <p className="text-xs font-mono-film text-[#E6A532]">02. Boletines de Sunset Strip</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5EFE2]">
              Giros sorpresa en tiempo real
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { title: 'Alfombra Roja', desc: 'Durante 60 segundos, cada foto confirmada suma el doble de puntos.' },
              { title: 'Apagón en el Teatro', desc: 'Cero espera entre disparos y alertas silenciosas para acechar mejor.' },
              { title: 'Escándalo de Portada', desc: 'Las fotos con imagen real adjunta ganan +2 puntos adicionales.' },
              { title: 'Línea Caliente', desc: 'Las celebridades obtienen una oportunidad extra para acusar.' },
            ].map((item) => (
              <div key={item.title} className="rounded-xl bg-[#1A130F] border border-[#F5EFE2]/10 p-4 flex flex-col gap-1.5">
                <h3 className="font-display text-lg font-semibold text-[#F4BE57]">{item.title}</h3>
                <p className="text-sm text-[#CBBDA4] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#F5EFE2]/10 py-6 text-center text-xs text-[#CBBDA4]/70">
        Paparazzi · Edición Hollywood 1969
      </footer>
    </div>
  );
}
