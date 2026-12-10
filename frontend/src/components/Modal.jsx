import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/**
 * Modalinis langas (naudojamas kurimo, redagavimo ir trynimo formoms).
 *  - atvaizduojamas <body> gale (portal), virs viso turinio
 *  - Escape arba paspaudimas ant fono - uzdaro
 *  - fokusas perkeliamas i pirma lauka, Tab "neisbega" is lango, uzdarius grizta atgal
 *  - kol atidarytas, puslapis po juo nesislenka
 */
export default function Modal({ open, title, icon: Icon, danger = false, size = "md", onClose, children }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement;
    document.body.style.overflow = "hidden";

    const focusables = () =>
      dialogRef.current?.querySelectorAll('input, textarea, select, button, a[href], [tabindex]:not([tabindex="-1"])') ?? [];
    const first = [...focusables()].find((el) => !el.classList.contains("modal__close"));
    (first || dialogRef.current)?.focus();

    function onKey(e) {
      if (e.key === "Escape") onCloseRef.current();
      if (e.key === "Tab") {
        const els = [...focusables()].filter((el) => !el.disabled);
        if (!els.length) return;
        const [firstEl, lastEl] = [els[0], els[els.length - 1]];
        if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
        else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={dialogRef} className={`modal modal--${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="modal__header">
          {Icon && (
            <span className={`modal__icon ${danger ? "modal__icon--danger" : ""}`}>
              <Icon size={22} aria-hidden="true" />
            </span>
          )}
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Uždaryti">
            <X size={20} />
          </button>
        </div>
        <div className="modal__body">{children}</div>
      </div>
    </div>,
    document.body
  );
}
