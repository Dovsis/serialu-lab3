import { useState } from "react";

/**
 * Serialo plakatas. Paveikslėlis užpildo konteinerį (object-fit: cover) ir mažėja kartu su juo.
 * Jei paveikslėlio nėra arba jo nepavyko užkrauti - spalvotas fonas su pirma raide.
 */
export default function Poster({ series, className = "", eager = false }) {
  const [failed, setFailed] = useState(false);
  if (!series.image_url || failed) {
    return (
      <div className={`poster poster--fallback ${className}`} aria-hidden="true">
        {series.title?.[0]?.toUpperCase()}
      </div>
    );
  }
  return (
    <div className={`poster ${className}`}>
      <img
        src={series.image_url}
        alt={`${series.title} plakatas`}
        width="600"
        height="900"
        loading={eager ? "eager" : "lazy"}
        onError={() => setFailed(true)}
      />
    </div>
  );
}
