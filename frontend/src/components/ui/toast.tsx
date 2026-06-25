import { createContext, useContext, useMemo, useState } from "react";

type Toast = { id: number; message: string; tone?: "success" | "error" | "neutral" };
type ToastContextValue = { toast: (message: string, tone?: Toast["tone"]) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);

  const value = useMemo(
    () => ({
      toast(message: string, tone: Toast["tone"] = "neutral") {
        const id = Date.now();
        setItems((current) => [...current, { id, message, tone }]);
        window.setTimeout(() => {
          setItems((current) => current.filter((item) => item.id !== id));
        }, 3500);
      }
    }),
    []
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed right-4 top-4 z-50 grid gap-2">
        {items.map((item) => (
          <div
            key={item.id}
            className={`rounded-lg border px-4 py-3 text-sm shadow-lg ${
              item.tone === "error"
                ? "border-rose-500/30 bg-rose-500 text-white"
                : item.tone === "success"
                  ? "border-emerald-500/30 bg-emerald-500 text-white"
                  : "glass-card"
            }`}
          >
            {item.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return value;
}
