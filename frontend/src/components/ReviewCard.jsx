import { Link } from "react-router-dom";
import { Pencil, Trash2 } from "lucide-react";
import Stars from "./Stars.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { formatDate } from "../constants.js";

/**
 * Apžvalgos kortelė. Mygtukai rodomi pagal teises (tas pačias, kurias tikrina serveris):
 *  - Redaguoti: tik autorius
 *  - Ištrinti:  autorius, moderatorius, admin
 */
export default function ReviewCard({ review, showContext = false, onEdit, onDelete, style }) {
  const { user, canModerate } = useAuth();
  const own = user?.id === review.user.id;
  const canDelete = own || canModerate;
  const edited = review.updated_at && review.updated_at !== review.created_at;

  return (
    <article className={`card review ${own ? "review--own" : ""}`} style={style}>
      <div className="review__head">
        <div className="review__author">
          <span className="avatar" aria-hidden="true">{review.user.username[0].toUpperCase()}</span>
          <div>
            <div className="review__name">{review.user.username}{own && " (jūs)"}</div>
            <div className="review__date">{formatDate(review.created_at)}{edited && " · redaguota"}</div>
          </div>
        </div>
        <div className="actions" style={{ alignItems: "center" }}>
          <Stars value={review.rating} />
          {own && onEdit && (
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => onEdit(review)} aria-label="Redaguoti apžvalgą">
              <Pencil size={14} aria-hidden="true" /><span className="btn__label">Redaguoti</span>
            </button>
          )}
          {canDelete && onDelete && (
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => onDelete(review)} aria-label="Ištrinti apžvalgą"
              title={own ? "Ištrinti savo apžvalgą" : "Moderavimas: ištrinti apžvalgą"}>
              <Trash2 size={14} aria-hidden="true" /><span className="btn__label">Ištrinti</span>
            </button>
          )}
        </div>
      </div>
      {showContext && (
        <Link className="review__context" to={`/serialai/${review.series_id}/epizodai/${review.episode_id}`}>
          {review.series_title} · {review.episode_code} {review.episode_title}
        </Link>
      )}
      <p className="review__content">{review.content}</p>
    </article>
  );
}
