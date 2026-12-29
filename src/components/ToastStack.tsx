import { AlertTriangle, Camera, CheckCircle2, Sparkles, X } from 'lucide-react';
import type { ToastPayload } from '../shared/types';

export function ToastStack({
  toasts,
  onDismiss,
  flashTrigger,
}: {
  toasts: ToastPayload[];
  onDismiss: (id: string) => void;
  flashTrigger: number;
}) {
  return (
    <>
      {/* Full-viewport subtle flashbulb burst on live camera capture */}
      {flashTrigger > 0 && (
        <div
          key={flashTrigger}
          className="pointer-events-none fixed inset-0 z-50 bg-[#FFF8E7] animate-shutter-flash"
          aria-hidden="true"
        />
      )}

      {/* Real-time notification stack */}
      <div
        className="pointer-events-none fixed top-3 left-0 right-0 z-50 flex flex-col items-center gap-2 px-3 sm:px-4"
        aria-live="polite"
        aria-atomic="false"
      >
        {toasts.map((toast) => {
          const palette =
            toast.tone === 'red'
              ? 'bg-[#2B1510]/95 border-[#D95B38]/60 text-[#F5EFE2]'
              : toast.tone === 'green'
                ? 'bg-[#142219]/95 border-[#5E9C76]/60 text-[#F5EFE2]'
                : toast.tone === 'gold'
                  ? 'bg-[#281F12]/95 border-[#E6A532]/65 text-[#F5EFE2]'
                  : 'bg-[#F5EFE2]/95 border-[#D5C7AE] text-[#1A1410]';

          const iconColor =
            toast.tone === 'red'
              ? 'text-[#F07A57]'
              : toast.tone === 'green'
                ? 'text-[#82C99D]'
                : toast.tone === 'gold'
                  ? 'text-[#F4BE57]'
                  : 'text-[#6A4A21]';

          const Icon =
            toast.sound === 'flash'
              ? Camera
              : toast.tone === 'green'
                ? CheckCircle2
                : toast.tone === 'red'
                  ? AlertTriangle
                  : Sparkles;

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto w-full max-w-md rounded-xl border px-4 py-3 backdrop-blur-md shadow-2xl flex items-start gap-3 animate-toast-in ${palette}`}
            >
              <Icon size={18} className={`mt-0.5 shrink-0 ${iconColor}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-snug">{toast.title}</p>
                <p className="text-xs opacity-85 mt-0.5 leading-snug">{toast.body}</p>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                className="shrink-0 min-h-[28px] min-w-[28px] flex items-center justify-center rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
                aria-label="Cerrar notificación"
              >
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
