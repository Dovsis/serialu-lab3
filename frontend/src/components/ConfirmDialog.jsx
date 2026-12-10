import { useState } from "react";
import { Trash2 } from "lucide-react";
import Modal from "./Modal.jsx";

/** Trynimo patvirtinimas modaliniame lange (vietoj narsykles confirm()) */
export default function ConfirmDialog({ open, title, message, confirmLabel = "Ištrinti", onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title={title} icon={Trash2} danger size="sm" onClose={busy ? () => {} : onClose}>
      <p className="modal__text">{message}</p>
      <div className="modal__footer" style={{ marginTop: "var(--space-5)" }}>
        <button type="button" className="btn btn--secondary" onClick={onClose} disabled={busy}>Atšaukti</button>
        <button type="button" className="btn btn--danger" onClick={confirm} disabled={busy}>
          {busy ? <span className="spinner" aria-hidden="true" /> : <Trash2 size={16} aria-hidden="true" />}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
