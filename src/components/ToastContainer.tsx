import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useHub } from '../context/HubContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useHub();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:bottom-5 sm:right-5 z-[60] flex flex-col gap-2 sm:w-full sm:max-w-xs pb-[env(safe-area-inset-bottom)] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-2.5 bg-[#24344D] text-[#F7F3EA] px-4 py-3 rounded-lg shadow-lg border border-white/10"
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#A9C29F] shrink-0 mt-0.5" />
          ) : toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-[#E9B9C2] shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-[#E2DACB] shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold leading-snug">{toast.title}</p>
            {toast.description && (
              <p className="text-xs text-[#F7F3EA]/80 mt-0.5 leading-snug">{toast.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="text-[#F7F3EA]/60 hover:text-white transition-colors shrink-0 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
