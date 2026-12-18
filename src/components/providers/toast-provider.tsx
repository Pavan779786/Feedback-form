"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

type ToastKind = "success" | "error" | "info" | "warning";

type ToastItem = { id: number; kind: ToastKind; title: string; description?: string };

type ToastApi = {
  toast: (title: string, opts?: { kind?: ToastKind; description?: string }) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

const ICONS: Record<ToastKind, typeof Info> = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
};

const STYLES: Record<ToastKind, { icon: string; bar: string; glow: string }> = {
  success: { icon: "text-emerald-300", bar: "from-emerald-400 to-cyan-400", glow: "shadow-[0_18px_50px_-18px_rgba(16,185,129,0.6)]" },
  error: { icon: "text-rose-300", bar: "from-rose-400 to-orange-400", glow: "shadow-[0_18px_50px_-18px_rgba(244,63,94,0.6)]" },
  info: { icon: "text-sky-300", bar: "from-sky-400 to-violet-400", glow: "shadow-[0_18px_50px_-18px_rgba(59,130,246,0.6)]" },
  warning: { icon: "text-amber-300", bar: "from-amber-400 to-orange-400", glow: "shadow-[0_18px_50px_-18px_rgba(245,158,11,0.6)]" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const idRef = useRef(1);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (title: string, opts?: { kind?: ToastKind; description?: string }) => {
      const id = idRef.current++;
      const item: ToastItem = { id, title, description: opts?.description, kind: opts?.kind ?? "info" };
      setItems((prev) => [...prev.slice(-3), item]);
      setTimeout(() => dismiss(id), 4600);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      toast: push,
      success: (title, description) => push(title, { kind: "success", description }),
      error: (title, description) => push(title, { kind: "error", description }),
      info: (title, description) => push(title, { kind: "info", description }),
      warning: (title, description) => push(title, { kind: "warning", description }),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[200] flex flex-col items-center gap-2.5 px-4 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:items-end sm:px-0" aria-live="polite">
        <AnimatePresence mode="popLayout">
          {items.map((item) => {
            const Icon = ICONS[item.kind];
            const style = STYLES[item.kind];
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 24, scale: 0.94, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: 40, scale: 0.92, transition: { duration: 0.2 } }}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className={`pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-2xl border border-white/10 bg-[#0b1022]/95 p-3.5 pr-9 backdrop-blur-xl ${style.glow}`}
                role="status"
              >
                <div className="flex items-start gap-3">
                  <span className={`mt-0.5 shrink-0 ${style.icon}`}>
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    {item.description ? <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{item.description}</p> : null}
                  </div>
                </div>
                <button
                  onClick={() => dismiss(item.id)}
                  className="absolute right-2.5 top-2.5 rounded-md p-1 text-slate-500 transition hover:bg-white/10 hover:text-white"
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                <motion.span
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: 4.6, ease: "linear" }}
                  className={`absolute bottom-0 left-0 h-[2px] w-full origin-left bg-gradient-to-r ${style.bar}`}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
