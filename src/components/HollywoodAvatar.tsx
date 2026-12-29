import {
  Camera,
  Car,
  Clapperboard,
  Disc3,
  Glasses,
  Wine,
} from 'lucide-react';
import type { AvatarKey } from '../shared/types';

export const AVATAR_OPTIONS: Array<{
  key: AvatarKey;
  label: string;
  bg: string;
  fg: string;
}> = [
  { key: 'shades', label: 'Estrella', bg: 'bg-[#2C2119]', fg: 'text-[#F4BE57]' },
  { key: 'camera', label: 'Lente', bg: 'bg-[#2A1D18]', fg: 'text-[#D95B38]' },
  { key: 'clapper', label: 'Director', bg: 'bg-[#23201C]', fg: 'text-[#F5EFE2]' },
  { key: 'martini', label: 'Lounge', bg: 'bg-[#2A1F1A]', fg: 'text-[#E6A532]' },
  { key: 'vinyl', label: 'Vinilo', bg: 'bg-[#1F2421]', fg: 'text-[#9BC1A6]' },
  { key: 'car', label: 'Sunset', bg: 'bg-[#2C1C16]', fg: 'text-[#EC7B58]' },
];

export function HollywoodAvatar({
  avatarKey,
  size = 'md',
  className = '',
}: {
  avatarKey: AvatarKey;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const option = AVATAR_OPTIONS.find((a) => a.key === avatarKey) ?? AVATAR_OPTIONS[0];
  const dims =
    size === 'sm'
      ? 'h-9 w-9'
      : size === 'lg'
        ? 'h-14 w-14'
        : 'h-11 w-11';
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 24 : 19;

  const renderIcon = () => {
    switch (avatarKey) {
      case 'camera':
        return <Camera size={iconSize} strokeWidth={1.75} />;
      case 'clapper':
        return <Clapperboard size={iconSize} strokeWidth={1.75} />;
      case 'martini':
        return <Wine size={iconSize} strokeWidth={1.75} />;
      case 'vinyl':
        return <Disc3 size={iconSize} strokeWidth={1.75} />;
      case 'car':
        return <Car size={iconSize} strokeWidth={1.75} />;
      case 'shades':
      default:
        return <Glasses size={iconSize} strokeWidth={1.75} />;
    }
  };

  return (
    <div
      className={`${dims} ${option.bg} ${option.fg} shrink-0 rounded-full flex items-center justify-center border border-[#F5EFE2]/15 ${className}`}
      aria-hidden="true"
    >
      {renderIcon()}
    </div>
  );
}

export function AvatarPicker({
  value,
  onChange,
}: {
  value: AvatarKey;
  onChange: (next: AvatarKey) => void;
}) {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2" role="radiogroup" aria-label="Elige tu emblema">
      {AVATAR_OPTIONS.map((opt) => {
        const active = value === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.key)}
            className={`min-h-[56px] rounded-xl flex flex-col items-center justify-center gap-1 py-2 px-1 transition-all duration-150 cursor-pointer border ${
              active
                ? 'bg-[#2E2219] border-[#E6A532] text-[#F5EFE2]'
                : 'bg-[#17110D] border-[#F5EFE2]/10 text-[#CBBDA4] hover:border-[#F5EFE2]/25 hover:text-[#F5EFE2]'
            }`}
          >
            <span className={opt.fg}>
              <HollywoodAvatar avatarKey={opt.key} size="sm" className="h-7 w-7 border-0 bg-transparent" />
            </span>
            <span className="text-[11px] font-medium leading-none whitespace-nowrap">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
