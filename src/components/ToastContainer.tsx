import React from 'react';
import { CheckCircle2, RotateCcw, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-22 lg:bottom-6 right-4 lg:right-6 z-50 flex flex-col gap-2 items-end pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto animate-modal flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#22221E] border border-white/[0.1] shadow-[0_12px_32px_rgba(0,0,0,0.45)] text-sm text-[#F3F1EC]"
        >
          {toast.tone === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-[#7BB896] shrink-0" strokeWidth={2} />
          )}
          <span>{toast.message}</span>
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                toast.onUndo?.();
                dismissToast(toast.id);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#E5A95C] hover:text-[#f0bc77] transition-colors cursor-pointer pl-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {toast.undoLabel ?? 'Geri Al'}
            </button>
          )}
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="text-[#66635B] hover:text-[#9C988E] transition-colors cursor-pointer"
            aria-label="Kapat"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
