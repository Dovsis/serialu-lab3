import { Link } from "react-router-dom";
import { ArrowRight, Film, MessageSquareText, Sparkles, Tv, UserPlus, Users } from "lucide-react";
import { useApi } from "../hooks/useApi.js";
import { useAuth } from "../context/AuthContext.jsx";
import Stars from "../components/Stars.jsx";
import { ErrorState, SkeletonList } from "../components/States.jsx";
import { formatDate } from "../constants.js";

/** Pagrindinis puslapis: GET /api/dashboard (serialai + epizodai + apžvalgos + naudotojai) */
export default function HomePage() {
  const { data, loading, error, reload } = useApi("/api/dashboard?limit=6");
  const { user } = useAuth();

  return (
    <>
      <section className="hero">
        <div>
          <span className="badge badge--accent hero__eyebrow"><Sparkles size={14} aria-hidden="true" />Serialų bendruomenė</span>
          <h1>Atrask, vertink ir <span>aptark</span> serialus</h1>
          <p>Naršyk serialus ir jų epizodus, skaityk kitų žiūrovų nuomones ir pasidalink savo įspūdžiais.</p>
          <div className="hero__actions">
            <Link to="/serialai" className="btn btn--primary btn--lg"><Tv size={18} aria-hidden="true" />Naršyti serialus</Link>
            {!user && <Link to="/registruotis" className="btn btn--secondary btn--lg"><UserPlus size={18} aria-hidden="true" />Registruotis</Link>}
          </div>
        </div>
        <img className="hero__image" src="/images/hero.webp" alt="Serialų plakatų koliažas" width="1200" height="800" />
      </section>

      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data && <SkeletonList rows={2} />}

      {data && (
        <>
          <section className="grid grid--4" aria-label="Statistika">
            {[
              { icon: Tv, value: data.totals.series, label: "serialai" },
              { icon: Film, value: data.totals.episodes, label: "epizodai" },
              { icon: MessageSquareText, value: data.totals.reviews, label: "apžvalgos" },
              { icon: Users, value: data.totals.users, label: "naudotojai" },
            ].map(({ icon: Icon, value, label }, i) => (
              <div key={label} className="card stat fade-in" style={{ animationDelay: `${i * 70}ms` }}>
                <span className="stat__icon"><Icon size={22} aria-hidden="true" /></span>
                <div><div className="stat__value">{value}</div><div className="stat__label">{label}</div></div>
              </div>
            ))}
          </section>

          <section className="section">
            <div className="section__header">
              <h2>Geriausiai įvertinti</h2>
              <Link to="/serialai" className="btn btn--ghost">Visi serialai <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
            <div className="list card">
              {data.top_rated_series.map((s, i) => (
                <Link key={s.id} to={`/serialai/${s.id}`} className="list__item fade-in" style={{ animationDelay: `${i * 60}ms`, color: "inherit" }}>
                  <span className="episode__code">#{i + 1}</span>
                  <div className="episode__main">
                    <div className="episode__title">{s.title}</div>
                    <div className="episode__meta"><span>{s.genre}</span><span>{s.review_count} apžvalgos</span></div>
                  </div>
                  <Stars value={s.average_rating} />
                </Link>
              ))}
            </div>
          </section>

          <section className="section">
            <div className="section__header"><h2>Naujausios apžvalgos</h2></div>
            <div className="grid grid--3">
              {data.latest_reviews.map((r, i) => (
                <article key={r.id} className="card card--hover review fade-in" style={{ animationDelay: `${i * 60}ms` }}>
                  <div className="review__head">
                    <div className="review__author">
                      <span className="avatar" aria-hidden="true">{r.author[0].toUpperCase()}</span>
                      <div><div className="review__name">{r.author}</div><div className="review__date">{formatDate(r.created_at)}</div></div>
                    </div>
                    <Stars value={r.rating} size={14} />
                  </div>
                  <Link className="review__context" to={r._links.episode.href.replace("/api/series/", "/serialai/").replace("/episodes/", "/epizodai/")}>
                    {r.series_title} · {r.episode_code} {r.episode_title}
                  </Link>
                  <p className="review__content">{r.content}</p>
                </article>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
