import { create } from 'zustand';
import type { ToastItem } from '@/components/ui/Toast';

interface ToastStore {
  toasts: ToastItem[];
  showToast: (
    message: string,
    options?: { variant?: ToastItem['variant']; onUndo?: () => void | Promise<void> }
  ) => void;
  dismissToast: (id: string) => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  showToast: (message, options) => {
    const id = crypto.randomUUID();
    set((state) => ({
      toasts: [
        ...state.toasts.slice(-2),
        { id, message, variant: options?.variant ?? 'default', onUndo: options?.onUndo },
      ],
    }));
    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, 4500);
  },
  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));
