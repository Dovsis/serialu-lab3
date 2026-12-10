import { useState } from "react";
import { Star } from "lucide-react";

/** Įvertinimo rodymas: 1–10 balų -> 5 žvaigždutės (užpildytos proporcingai) + skaičius */
export default function Stars({ value, size = 16, showValue = true }) {
  if (value == null) return <span className="muted">Dar neįvertinta</span>;
  const percent = Math.max(0, Math.min(100, (value / 10) * 100));
  const row = Array.from({ length: 5 }, (_, i) => <Star key={i} size={size} fill="currentColor" strokeWidth={0} />);
  return (
    <span className="stars" aria-label={`Įvertinimas ${value} iš 10`}>
      <span className="stars__track" aria-hidden="true">
        {row}
        <span className="stars__fill" style={{ width: `${percent}%` }}>{row}</span>
      </span>
      {showValue && <span className="stars__value">{Number(value).toFixed(value % 1 ? 1 : 0)}</span>}
    </span>
  );
}

/** Įvertinimo įvedimas: 10 radio mygtukų (veikia ir klaviatūra - rodyklėmis) */
export function StarRatingInput({ value, onChange, error }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value || 0;
  return (
    <fieldset className={`rating-input field ${error ? "field--invalid" : ""}`}>
      <legend className="field__label">Įvertinimas<span className="required" aria-hidden="true">*</span></legend>
      <div className="rating-input__stars" onMouseLeave={() => setHover(0)}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <label
            key={n}
            className={`rating-input__star ${n <= shown ? "rating-input__star--on" : ""}`}
            onMouseEnter={() => setHover(n)}
            title={`${n} iš 10`}
          >
            <input type="radio" name="rating" value={n} checked={value === n} onChange={() => onChange(n)} aria-label={`${n} iš 10`} />
            <Star size={26} fill="currentColor" strokeWidth={0} aria-hidden="true" />
          </label>
        ))}
        <span className="rating-input__value">{shown ? `${shown} / 10` : "—"}</span>
      </div>
      {error && <span className="field__error" role="alert">{error}</span>}
    </fieldset>
  );
}
