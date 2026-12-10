/**
 * Toast pranesimai: grįžtamasis ryšys apie naudotojo veiksmus (vietoj alert()).
 *   const toast = useToast();
 *   toast.success("Išsaugota", "Serialas atnaujintas.");
 *   toast.error("Nepavyko", err.message);
 */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";

const ToastContext = createContext(null);
const ICONS = { success: CheckCircle2, error: XCircle, info: Info };
const DURATION = 4500;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    // pirma "išvažiavimo" animacija, tada pašalinam
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 250);
  }, []);

  const show = useCallback(
    (type, title, text) => {
      const id = ++idRef.current;
      setToasts((list) => [...list.slice(-3), { id, type, title, text }]); // daugiausiai 4
      setTimeout(() => dismiss(id), DURATION);
    },
    [dismiss]
  );

  const api = useMemo(
    () => ({
      success: (title, text) => show("success", title, text),
      error: (title, text) => show("error", title, text),
      info: (title, text) => show("info", title, text),
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* aria-live: ekrano skaitytuvai perskaito naujus pranesimus */}
      <div className="toasts" aria-live="polite" aria-atomic="false">
        {toasts.map(({ id, type, title, text, leaving }) => {
          const Icon = ICONS[type];
          return (
            <div key={id} className={`toast toast--${type} ${leaving ? "toast--leaving" : ""}`} role="status">
              <Icon size={20} className="toast__icon" aria-hidden="true" />
              <div className="toast__body">
                <div className="toast__title">{title}</div>
                {text && <div className="toast__text">{text}</div>}
              </div>
              <button type="button" className="toast__close" onClick={() => dismiss(id)} aria-label="Uždaryti pranešimą">
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
