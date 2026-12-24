import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { create } from 'zustand';
import { SPRINGS } from '@/lib/motion';

interface Toast {
  id: number;
  message: string;
  actions: { label: string; onClick: () => void }[];
}

const useToasts = create<{ toast: Toast | null }>(() => ({ toast: null }));
let nextId = 0;

/** One message at a time: the newest is the only one that matters here. */
export function showToast(message: string, actions: Toast['actions'] = []): number {
  useToasts.setState({ toast: { id: ++nextId, message, actions } });
  return nextId;
}

/** With an id, only if that one is still there. */
export const hideToast = (id?: number) =>
  useToasts.setState(({ toast }) => (id === undefined || toast?.id === id ? { toast: null } : {}));

export const useToastUp = () => useToasts(({ toast }) => toast !== null);

export function Toaster() {
  const toast = useToasts((s) => s.toast);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => hideToast(toast.id), toast.actions.length ? 9000 : 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="toaster pointer-events-none fixed inset-x-0 z-60 flex justify-center px-4"
    >
      <AnimatePresence mode="popLayout">
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={SPRINGS.move}
            className="pointer-events-auto max-w-lg rounded-2xl bg-text px-5 py-3 text-[15px] font-medium text-bg"
          >
            <p className="text-pretty">{toast.message}</p>
            {toast.actions.length > 0 && (
              <div className="mt-1 flex gap-5">
                {toast.actions.map((action) => (
                  <button
                    key={action.label}
                    type="button"
                    className="py-1.5 font-bold underline decoration-2 underline-offset-4"
                    onClick={() => {
                      hideToast();
                      action.onClick();
                    }}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
