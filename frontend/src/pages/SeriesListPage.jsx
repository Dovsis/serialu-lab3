import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Search, SearchX, X } from "lucide-react";
import { useApi } from "../hooks/useApi.js";
import { qs } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import SeriesCard from "../components/SeriesCard.jsx";
import Pagination from "../components/Pagination.jsx";
import FormField from "../components/FormField.jsx";
import SeriesFormModal from "../components/forms/SeriesFormModal.jsx";
import { EmptyState, ErrorState, SkeletonGrid } from "../components/States.jsx";
import { GENRE_FILTERS, plural } from "../constants.js";

const PAGE_SIZE = 8;

/**
 * Serialų sąrašas: GET /api/series?page=&page_size=&title=&genre=&year_from=&year_to=
 * Filtrai laikomi URL'e (?genre=drama&page=2) - veikia "Atgal" mygtukas ir nuorodos.
 */
export default function SeriesListPage() {
  const [params, setParams] = useSearchParams();
  const { isAdmin } = useAuth();
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState(params.get("title") ?? "");

  const filters = {
    title: params.get("title") ?? "",
    genre: params.get("genre") ?? "",
    year_from: params.get("year_from") ?? "",
    year_to: params.get("year_to") ?? "",
  };
  const page = Number(params.get("page") ?? 1);
  const { data, loading, error, reload } = useApi(`/api/series${qs({ ...filters, page, page_size: PAGE_SIZE })}`);

  function setFilter(key, value) {
    const next = { ...filters, [key]: value };
    setParams(Object.fromEntries(Object.entries(next).filter(([, v]) => v !== "")));
  }

  // Paieška: užklausa siunčiama tik nustojus rašyti 350 ms (debounce)
  useEffect(() => {
    if (title === filters.title) return;
    const t = setTimeout(() => setFilter("title", title.trim()), 350);
    return () => clearTimeout(t);
  }, [title]); // eslint-disable-line react-hooks/exhaustive-deps

  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Serialai</h1>
          <p>{data ? plural(data.total_items, "serialas", "serialai", "serialų") : "Kraunama..."}</p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn--primary" onClick={() => setCreating(true)}>
            <Plus size={18} aria-hidden="true" />Pridėti serialą
          </button>
        )}
      </div>

      <form className="card filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="filters__search">
          <FormField label="Paieška">
            {(id) => (
              <div className="input-icon">
                <Search size={18} aria-hidden="true" />
                <input id={id} type="search" className="input" placeholder="Serialo pavadinimas..." value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
            )}
          </FormField>
        </div>
        <FormField label="Žanras">
          {(id) => (
            <select id={id} className="select" value={filters.genre} onChange={(e) => setFilter("genre", e.target.value)}>
              {GENRE_FILTERS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
            </select>
          )}
        </FormField>
        <FormField label="Metai nuo">
          {(id) => <input id={id} type="number" className="input" min={1900} max={2100} placeholder="1990" value={filters.year_from} onChange={(e) => setFilter("year_from", e.target.value)} />}
        </FormField>
        <FormField label="Metai iki">
          {(id) => <input id={id} type="number" className="input" min={1900} max={2100} placeholder="2025" value={filters.year_to} onChange={(e) => setFilter("year_to", e.target.value)} />}
        </FormField>
        <button type="button" className="btn btn--ghost" disabled={!hasFilters} onClick={() => { setTitle(""); setParams({}); }}>
          <X size={16} aria-hidden="true" />Išvalyti
        </button>
      </form>

      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data && <SkeletonGrid count={PAGE_SIZE} />}
      {data && data.items.length === 0 && (
        <EmptyState icon={SearchX} title="Nieko nerasta" text="Pabandykite pakeisti paieškos žodį ar filtrus." />
      )}
      {data && data.items.length > 0 && (
        <div className="grid grid--4" style={{ opacity: loading ? 0.6 : 1, transition: "opacity 200ms" }}>
          {data.items.map((s, i) => <SeriesCard key={s.id} series={s} style={{ animationDelay: `${i * 50}ms` }} />)}
        </div>
      )}
      {data && (
        <Pagination page={data.page} totalPages={data.total_pages} onChange={(p) => setParams({ ...Object.fromEntries(params), page: String(p) })} />
      )}

      <SeriesFormModal open={creating} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); reload(); }} />
    </>
  );
}
