import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CalendarDays, ChevronRight, Clock, LogIn, MessageSquarePlus, MessageSquareText } from "lucide-react";
import { useApi } from "../hooks/useApi.js";
import { api, qs } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import Stars from "../components/Stars.jsx";
import ReviewCard from "../components/ReviewCard.jsx";
import Pagination from "../components/Pagination.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import ReviewFormModal from "../components/forms/ReviewFormModal.jsx";
import { EmptyState, ErrorState, SkeletonList } from "../components/States.jsx";
import { formatDate, plural } from "../constants.js";

const RATING_FILTERS = [
  { label: "Visi įvertinimai", value: "" },
  { label: "Teigiami (8–10)", value: "8-10" },
  { label: "Vidutiniai (5–7)", value: "5-7" },
  { label: "Neigiami (1–4)", value: "1-4" },
];

/** Epizodo puslapis: epizodas + jo apžvalgos (CRUD su modaliniais langais) */
export default function EpisodePage() {
  const { seriesId, episodeId } = useParams();
  const { user, reloadUser } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [ratingFilter, setRatingFilter] = useState("");
  const [modal, setModal] = useState(null); // { type: "review" | "delete", item }
  const close = () => setModal(null);

  const base = `/api/series/${seriesId}/episodes/${episodeId}`;
  const series = useApi(`/api/series/${seriesId}`);
  const episode = useApi(base);
  const [min_rating, max_rating] = ratingFilter ? ratingFilter.split("-") : [];
  const reviews = useApi(`${base}/reviews${qs({ page, page_size: 5, min_rating, max_rating })}`);
  const stats = useApi(`${base}/reviews?page_size=100`); // vidurkiui skaičiuoti

  if (episode.error) return <ErrorState error={episode.error} onRetry={episode.reload} />;
  if (!episode.data) return <SkeletonList rows={3} />;
  const ep = episode.data;
  const all = stats.data?.items ?? [];
  const average = all.length ? all.reduce((sum, r) => sum + r.rating, 0) / all.length : null;
  const myReview = all.find((r) => r.user.id === user?.id);

  function refresh() {
    reviews.reload();
    stats.reload();
    if (user) reloadUser(); // atnaujinam apžvalgų skaičių profilyje
  }

  async function deleteReview() {
    const r = modal.item;
    try {
      await api.del(`${base}/reviews/${r.id}`);
      toast.success("Apžvalga ištrinta", r.user.id === user?.id ? "Jūsų apžvalga pašalinta." : `Pašalinta ${r.user.username} apžvalga.`);
      refresh();
    } catch (err) {
      toast.error("Nepavyko ištrinti", err.message);
    }
    close();
  }

  return (
    <>
      <nav className="breadcrumbs" aria-label="Kelias">
        <Link to="/serialai">Serialai</Link><ChevronRight size={14} aria-hidden="true" />
        <Link to={`/serialai/${seriesId}`}>{series.data?.title ?? "…"}</Link><ChevronRight size={14} aria-hidden="true" />
        <span>S{String(ep.season_number).padStart(2, "0")}E{String(ep.episode_number).padStart(2, "0")}</span>
      </nav>

      <section className="card episode-hero">
        <div>
          <span className="badge badge--primary">{ep.season_number} sezonas · {ep.episode_number} epizodas</span>
          <h1 style={{ margin: "var(--space-2) 0" }}>{ep.title}</h1>
          <div className="episode__meta">
            {ep.air_date && <span><CalendarDays size={14} aria-hidden="true" />{formatDate(ep.air_date)}</span>}
            {ep.duration_minutes && <span><Clock size={14} aria-hidden="true" />{ep.duration_minutes} min</span>}
          </div>
          {ep.description && <p className="detail__description" style={{ marginTop: "var(--space-3)" }}>{ep.description}</p>}
        </div>
        <div className="score">
          <div className="score__value">{average ? average.toFixed(1) : "—"}</div>
          <Stars value={average} showValue={false} size={18} />
          <div className="score__label">{plural(all.length, "apžvalga", "apžvalgos", "apžvalgų")}</div>
        </div>
      </section>

      <section className="section">
        <div className="section__header">
          <h2>Apžvalgos</h2>
          <div className="actions" style={{ alignItems: "center" }}>
            <select className="select" style={{ width: "auto" }} aria-label="Filtruoti pagal įvertinimą" value={ratingFilter}
              onChange={(e) => { setRatingFilter(e.target.value); setPage(1); }}>
              {RATING_FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </select>
            {user ? (
              !myReview && (
                <button type="button" className="btn btn--primary" onClick={() => setModal({ type: "review" })}>
                  <MessageSquarePlus size={18} aria-hidden="true" />Rašyti apžvalgą
                </button>
              )
            ) : (
              <Link to="/prisijungti" state={{ from: `/serialai/${seriesId}/epizodai/${episodeId}` }} className="btn btn--secondary">
                <LogIn size={16} aria-hidden="true" />Prisijunkite, kad parašytumėte
              </Link>
            )}
          </div>
        </div>

        {reviews.loading && !reviews.data && <SkeletonList rows={2} />}
        {reviews.data?.items.length === 0 && (
          <EmptyState icon={MessageSquareText} title={ratingFilter ? "Tokių apžvalgų nėra" : "Apžvalgų dar nėra"}
            text={ratingFilter ? "Pabandykite kitą filtrą." : "Būkite pirmas, įvertinęs šį epizodą!"} />
        )}
        {reviews.data?.items.length > 0 && (
          <div className="stack">
            {reviews.data.items.map((r, i) => (
              <ReviewCard key={r.id} review={r} style={{ animationDelay: `${i * 50}ms` }}
                onEdit={(item) => setModal({ type: "review", item })} onDelete={(item) => setModal({ type: "delete", item })} />
            ))}
          </div>
        )}
        {reviews.data && <Pagination page={reviews.data.page} totalPages={reviews.data.total_pages} onChange={setPage} />}
      </section>

      <ReviewFormModal open={modal?.type === "review"} seriesId={seriesId} episodeId={episodeId} review={modal?.item}
        onClose={close} onSaved={() => { close(); refresh(); }} />
      <ConfirmDialog open={modal?.type === "delete"} title="Ištrinti apžvalgą?" onClose={close} onConfirm={deleteReview}
        message={modal?.item?.user.id === user?.id ? "Jūsų apžvalga bus ištrinta negrįžtamai." : `Bus ištrinta naudotojo ${modal?.item?.user.username} apžvalga (moderavimas).`} />
    </>
  );
}
