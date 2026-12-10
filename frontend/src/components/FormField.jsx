import { useId, useState } from "react";
import { AlertCircle, Eye, EyeOff } from "lucide-react";

/**
 * Vienodas formos lauko "rėmas": etiketė -> laukas -> pagalba arba klaida.
 * Visos formos naudoja ji, todel atrodo nuosekliai.
 *
 *   <FormField label="Pavadinimas" required error={errors.title}>
 *     {(id) => <input id={id} className="input" ... />}
 *   </FormField>
 */
export default function FormField({ label, required, hint, error, children }) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={`field ${error ? "field--invalid" : ""}`}>
      <label htmlFor={id} className="field__label">
        {label}
        {required && <span className="required" aria-hidden="true">*</span>}
      </label>
      {children(id, { "aria-invalid": !!error, "aria-describedby": describedBy })}
      {error ? (
        <span id={`${id}-error`} className="field__error" role="alert">
          <AlertCircle size={14} aria-hidden="true" />
          {error}
        </span>
      ) : (
        hint && <span id={`${id}-hint`} className="field__hint">{hint}</span>
      )}
    </div>
  );
}

/** Slaptažodžio laukas su mygtuku "rodyti / slėpti" */
export function PasswordInput({ id, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="input-group">
      <input id={id} type={visible ? "text" : "password"} className="input" {...props} />
      <button
        type="button"
        className="input-group__button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Slėpti slaptažodį" : "Rodyti slaptažodį"}
        aria-pressed={visible}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
