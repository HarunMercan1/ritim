import React, { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';

// Silme gibi geri alınması zor işlemlerden önce gösterilen onay penceresi.
// Telefonda alttan açılan sayfa, geniş ekranda ortada kutu olarak görünür.
export const ConfirmDialog: React.FC = () => {
  const { confirmRequest, resolveConfirm } = useApp();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!confirmRequest) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        resolveConfirm(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [confirmRequest, resolveConfirm]);

  if (!confirmRequest) return null;
  const { title, message, confirmLabel = 'Sil', tone = 'danger' } = confirmRequest;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade"
      onClick={() => resolveConfirm(false)}
      role="presentation"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={message ? 'confirm-message' : undefined}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-sm bg-[#1A1A17] border hairline rounded-t-3xl sm:rounded-2xl p-5 pb-safe sm:pb-5 shadow-[0_-12px_40px_rgba(0,0,0,0.5)] animate-modal"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/10 sm:hidden" />
        <div className="flex items-start gap-3.5">
          <span
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              tone === 'danger' ? 'bg-[#E07A68]/14 text-[#E07A68]' : 'bg-[#E5A95C]/14 text-[#E5A95C]'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </span>
          <div className="min-w-0 pt-0.5">
            <h2 id="confirm-title" className="text-base font-semibold text-[#F3F1EC] break-words">
              {title}
            </h2>
            {message && (
              <p id="confirm-message" className="mt-1 text-sm text-[#9C988E] break-words">
                {message}
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 pb-2 sm:pb-0">
          <button
            ref={cancelRef}
            type="button"
            onClick={() => resolveConfirm(false)}
            className="h-12 sm:h-10 rounded-xl bg-[#22221E] border hairline text-sm font-medium text-[#F3F1EC] hover:bg-[#272722] transition-colors cursor-pointer"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={() => resolveConfirm(true)}
            className={`h-12 sm:h-10 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
              tone === 'danger'
                ? 'bg-[#E07A68] text-[#121210] hover:bg-[#e88d7c]'
                : 'bg-[#E5A95C] text-[#121210] hover:bg-[#f0bc77]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
