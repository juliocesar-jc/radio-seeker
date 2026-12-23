import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { create } from 'zustand';

interface Toast {
  id: number;
  message: string;
  actions: { label: string; onClick: () => void }[];
}

const useToasts = create<{ toast: Toast | null }>(() => ({ toast: null }));
let nextId = 0;

/** One message at a time: the newest is the only one that matters here. */
export const showToast = (message: string, actions: Toast['actions'] = []) =>
  useToasts.setState({ toast: { id: ++nextId, message, actions } });

export const hideToast = () => useToasts.setState({ toast: null });

export function Toaster() {
  const toast = useToasts((s) => s.toast);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(hideToast, toast.actions.length ? 9000 : 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-60 flex justify-center px-4"
      style={{ bottom: 'calc(var(--dock-height, 6rem) + env(safe-area-inset-bottom) + 1.75rem)' }}
    >
      <AnimatePresence mode="popLayout">
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ type: 'spring', bounce: 0.25, duration: 0.5 }}
            className="pointer-events-auto flex max-w-lg flex-wrap items-center gap-x-4 gap-y-1 rounded-3xl bg-text px-5 py-3 text-[15px] font-medium text-bg shadow-float"
          >
            <span className="min-w-0 flex-1 text-pretty">{toast.message}</span>
            {toast.actions.map((action) => (
              <button
                key={action.label}
                type="button"
                className="py-1 font-bold underline decoration-2 underline-offset-4"
                onClick={() => {
                  hideToast();
                  action.onClick();
                }}
              >
                {action.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
