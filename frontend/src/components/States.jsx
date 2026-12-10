import { Link } from "react-router-dom";
import { AlertTriangle, SearchX } from "lucide-react";

/** Krovimo "griaučiai" (skeleton) kortelių tinkleliui */
export function SkeletonGrid({ count = 8, columns = 4 }) {
  return (
    <div className={`grid grid--${columns}`} aria-busy="true" aria-label="Kraunama">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card" style={{ padding: 0, overflow: "hidden" }}>
          <div className="skeleton" style={{ aspectRatio: "2 / 3", borderRadius: 0 }} />
          <div style={{ padding: "var(--space-3) var(--space-4)" }}>
            <div className="skeleton skeleton--text" style={{ width: "80%" }} />
            <div className="skeleton skeleton--text" style={{ width: "50%" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonList({ rows = 4 }) {
  return (
    <div className="stack" aria-busy="true" aria-label="Kraunama">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="card">
          <div className="skeleton skeleton--text" style={{ width: "35%" }} />
          <div className="skeleton skeleton--text" />
          <div className="skeleton skeleton--text" style={{ width: "70%" }} />
        </div>
      ))}
    </div>
  );
}

/** Klaida kraunant (404 - "nerasta", kitos - "nepavyko") */
export function ErrorState({ error, onRetry }) {
  const notFound = error?.status === 404;
  const Icon = notFound ? SearchX : AlertTriangle;
  return (
    <div className="card empty-state">
      <Icon size={48} aria-hidden="true" />
      <h2>{notFound ? "Nerasta" : "Nepavyko užkrauti"}</h2>
      <p>{error?.message}</p>
      {notFound ? (
        <Link to="/serialai" className="btn btn--primary">Į serialų sąrašą</Link>
      ) : (
        onRetry && <button type="button" className="btn btn--primary" onClick={onRetry}>Bandyti dar kartą</button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, children }) {
  return (
    <div className="card empty-state">
      {Icon && <Icon size={44} aria-hidden="true" />}
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}
