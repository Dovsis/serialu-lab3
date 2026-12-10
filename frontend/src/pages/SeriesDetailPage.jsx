import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CalendarDays, ChevronRight, Clock, Film, Pencil, Plus, Trash2 } from "lucide-react";
import { useApi } from "../hooks/useApi.js";
import { api } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import Poster from "../components/Poster.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import SeriesFormModal from "../components/forms/SeriesFormModal.jsx";
import EpisodeFormModal from "../components/forms/EpisodeFormModal.jsx";
import { EmptyState, ErrorState, SkeletonList } from "../components/States.jsx";
import { formatDate, plural } from "../constants.js";

/** Serialo puslapis: GET /api/series/:id + GET /api/series/:id/episodes */
export default function SeriesDetailPage() {
  const { seriesId } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const toast = useToast();

  const series = useApi(`/api/series/${seriesId}`);
  const episodes = useApi(`/api/series/${seriesId}/episodes?page_size=100`);
  const [season, setSeason] = useState(null);
  // modaliniai langai: { type: "editSeries" | "deleteSeries" | "episode" | "deleteEpisode", item }
  const [modal, setModal] = useState(null);
  const close = () => setModal(null);

  const allEpisodes = episodes.data?.items ?? [];
  const seasons = useMemo(() => [...new Set(allEpisodes.map((e) => e.season_number))], [allEpisodes]);
  const shown = season ? allEpisodes.filter((e) => e.season_number === season) : allEpisodes;
  const last = allEpisodes[allEpisodes.length - 1];
  // useMemo: tas pats objektas tarp atvaizdavimų, kitaip atidaryta epizodo forma persikrautų
  const nextSeason = last ? last.season_number : 1;
  const nextEpisode = last ? last.episode_number + 1 : 1;
  const nextNumbers = useMemo(() => ({ season: nextSeason, episode: nextEpisode }), [nextSeason, nextEpisode]);

  if (series.error) return <ErrorState error={series.error} onRetry={series.reload} />;
  if (!series.data) return <SkeletonList rows={3} />;
  const s = series.data;

  async function deleteSeries() {
    try {
      await api.del(`/api/series/${s.id}`);
      toast.success("Serialas ištrintas", s.title);
      navigate("/serialai");
    } catch (err) {
      toast.error("Nepavyko ištrinti", err.message);
      close();
    }
  }

  async function deleteEpisode() {
    const ep = modal.item;
    try {
      await api.del(`/api/series/${s.id}/episodes/${ep.id}`);
      toast.success("Epizodas ištrintas", ep.title);
      episodes.reload();
    } catch (err) {
      toast.error("Nepavyko ištrinti", err.message);
    }
    close();
  }

  return (
    <>
      <nav className="breadcrumbs" aria-label="Kelias">
        <Link to="/serialai">Serialai</Link><ChevronRight size={14} aria-hidden="true" /><span>{s.title}</span>
      </nav>

      <section className="detail">
        <Poster series={s} className="detail__poster" eager />
        <div>
          <div className="detail__head">
            <h1>{s.title}</h1>
            {isAdmin && (
              <div className="actions">
                <button type="button" className="btn btn--secondary btn--sm" onClick={() => setModal({ type: "editSeries" })}>
                  <Pencil size={14} aria-hidden="true" /><span className="btn__label">Redaguoti</span>
                </button>
                <button type="button" className="btn btn--secondary btn--sm" onClick={() => setModal({ type: "deleteSeries" })}>
                  <Trash2 size={14} aria-hidden="true" /><span className="btn__label">Ištrinti</span>
                </button>
              </div>
            )}
          </div>
          <div className="detail__badges">
            {s.genre && <span className="badge badge--primary">{s.genre}</span>}
            {s.release_year && <span className="badge"><CalendarDays size={13} aria-hidden="true" />{s.release_year}</span>}
            {episodes.data && <span className="badge"><Film size={13} aria-hidden="true" />{plural(episodes.data.total_items, "epizodas", "epizodai", "epizodų")}</span>}
          </div>
          {s.description && <p className="detail__description">{s.description}</p>}
        </div>
      </section>

      <section className="section">
        <div className="section__header">
          <h2>Epizodai</h2>
          {isAdmin && (
            <button type="button" className="btn btn--primary btn--sm" onClick={() => setModal({ type: "episode" })}>
              <Plus size={16} aria-hidden="true" />Pridėti epizodą
            </button>
          )}
        </div>

        {seasons.length > 1 && (
          <div className="pills" role="group" aria-label="Sezonas" style={{ marginBottom: "var(--space-4)" }}>
            <button type="button" className={`pill ${season === null ? "pill--active" : ""}`} aria-pressed={season === null} onClick={() => setSeason(null)}>Visi</button>
            {seasons.map((n) => (
              <button key={n} type="button" className={`pill ${season === n ? "pill--active" : ""}`} aria-pressed={season === n} onClick={() => setSeason(n)}>
                {n} sezonas
              </button>
            ))}
          </div>
        )}

        {episodes.loading && !episodes.data && <SkeletonList rows={3} />}
        {episodes.data && shown.length === 0 && <EmptyState icon={Film} title="Epizodų dar nėra" text="Šiam serialui epizodai dar nepridėti." />}
        {shown.length > 0 && (
          <div className="card list">
            {shown.map((ep, i) => (
              <div key={ep.id} className="list__item fade-in" style={{ animationDelay: `${i * 40}ms` }}>
                <span className="episode__code">S{String(ep.season_number).padStart(2, "0")}E{String(ep.episode_number).padStart(2, "0")}</span>
                <Link to={`/serialai/${s.id}/epizodai/${ep.id}`} className="episode__main">
                  <div className="episode__title">{ep.title}</div>
                  <div className="episode__meta">
                    {ep.air_date && <span><CalendarDays size={13} aria-hidden="true" />{formatDate(ep.air_date)}</span>}
                    {ep.duration_minutes && <span><Clock size={13} aria-hidden="true" />{ep.duration_minutes} min</span>}
                  </div>
                </Link>
                {isAdmin && (
                  <div className="actions">
                    <button type="button" className="btn btn--ghost btn--icon" aria-label={`Redaguoti ${ep.title}`} onClick={() => setModal({ type: "episode", item: ep })}><Pencil size={16} /></button>
                    <button type="button" className="btn btn--ghost btn--icon" aria-label={`Ištrinti ${ep.title}`} onClick={() => setModal({ type: "deleteEpisode", item: ep })}><Trash2 size={16} /></button>
                  </div>
                )}
                <ChevronRight size={18} aria-hidden="true" style={{ color: "var(--color-text-muted)", flex: "none" }} />
              </div>
            ))}
          </div>
        )}
      </section>

      <SeriesFormModal open={modal?.type === "editSeries"} series={s} onClose={close} onSaved={() => { close(); series.reload(); }} />
      <EpisodeFormModal open={modal?.type === "episode"} seriesId={s.id} episode={modal?.item} nextNumbers={nextNumbers}
        onClose={close} onSaved={() => { close(); episodes.reload(); }} />
      <ConfirmDialog open={modal?.type === "deleteSeries"} title="Ištrinti serialą?" onClose={close} onConfirm={deleteSeries}
        message={`„${s.title}“ bus ištrintas kartu su visais epizodais ir jų apžvalgomis. Šio veiksmo atšaukti negalima.`} />
      <ConfirmDialog open={modal?.type === "deleteEpisode"} title="Ištrinti epizodą?" onClose={close} onConfirm={deleteEpisode}
        message={`Epizodas „${modal?.item?.title}“ bus ištrintas kartu su jo apžvalgomis.`} />
    </>
  );
}
