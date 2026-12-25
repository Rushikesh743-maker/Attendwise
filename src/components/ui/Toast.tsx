import { RotateCcw, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  variant?: 'default' | 'success' | 'error';
  onUndo?: () => void | Promise<void>;
}

interface ToastViewportProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto z-50 flex flex-col gap-2 md:w-96 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs font-medium text-[var(--text-primary)] shadow-lg animate-page-enter"
        >
          <span className="leading-relaxed">{t.message}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {t.onUndo && (
              <button
                type="button"
                onClick={async () => {
                  await t.onUndo?.();
                  onDismiss(t.id);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
