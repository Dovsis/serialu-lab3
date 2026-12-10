import { Link } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import Poster from "./Poster.jsx";
import Stars from "./Stars.jsx";

export default function SeriesCard({ series, rating, style }) {
  return (
    <Link to={`/serialai/${series.id}`} className="card card--hover series-card fade-in" style={style}>
      <Poster series={series} />
      <div className="series-card__body">
        <h3 className="series-card__title">{series.title}</h3>
        <div className="series-card__meta">
          {series.genre && <span className="badge badge--primary">{series.genre}</span>}
          {series.release_year && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <CalendarDays size={14} aria-hidden="true" />
              {series.release_year}
            </span>
          )}
        </div>
        {rating != null && <Stars value={rating} size={14} />}
      </div>
    </Link>
  );
}
