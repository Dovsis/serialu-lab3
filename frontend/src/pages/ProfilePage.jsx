import { useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquareText, Tv } from "lucide-react";
import { useApi } from "../hooks/useApi.js";
import { api } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import ReviewCard from "../components/ReviewCard.jsx";
import Pagination from "../components/Pagination.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import ReviewFormModal from "../components/forms/ReviewFormModal.jsx";
import { EmptyState, ErrorState, SkeletonList } from "../components/States.jsx";
import { ROLE_LABELS, formatDate, plural } from "../constants.js";

/** Mano apžvalgos: GET /api/auth/me + GET /api/auth/me/reviews */
export default function ProfilePage() {
  const { user, reloadUser } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(null);
  const close = () => setModal(null);
  const reviews = useApi(`/api/auth/me/reviews?page=${page}&page_size=5`);

  function refresh() {
    reviews.reload();
    reloadUser();
  }

  async function deleteReview() {
    const r = modal.item;
    try {
      await api.del(r._links.self.href);
      toast.success("Apžvalga ištrinta", `${r.series_title} · ${r.episode_code}`);
      if (reviews.data?.items.length === 1 && page > 1) setPage(page - 1);
      refresh();
    } catch (err) {
      toast.error("Nepavyko ištrinti", err.message);
    }
    close();
  }

  return (
    <>
      <section className="card profile" style={{ marginBottom: "var(--space-6)" }}>
        <span className="avatar" aria-hidden="true">{user.username[0].toUpperCase()}</span>
        <div className="profile__main">
          <h1>{user.username}</h1>
          <div className="profile__meta">{user.email} · narys nuo {formatDate(user.created_at)}</div>
        </div>
        <div className="score">
          <div className="score__value">{user.review_count}</div>
          <div className="score__label">{plural(user.review_count, "apžvalga", "apžvalgos", "apžvalgų").replace(/^\d+ /, "")}</div>
        </div>
        <span className="badge badge--primary">{ROLE_LABELS[user.role]}</span>
      </section>

      <h2 style={{ marginBottom: "var(--space-4)" }}>Mano apžvalgos</h2>
      {reviews.error && <ErrorState error={reviews.error} onRetry={reviews.reload} />}
      {reviews.loading && !reviews.data && <SkeletonList rows={3} />}
      {reviews.data?.items.length === 0 && (
        <EmptyState icon={MessageSquareText} title="Dar neparašėte apžvalgų" text="Išsirinkite serialą, atsidarykite epizodą ir pasidalinkite nuomone.">
          <Link to="/serialai" className="btn btn--primary"><Tv size={16} aria-hidden="true" />Naršyti serialus</Link>
        </EmptyState>
      )}
      {reviews.data?.items.length > 0 && (
        <div className="stack">
          {reviews.data.items.map((r, i) => (
            <ReviewCard key={r.id} review={r} showContext style={{ animationDelay: `${i * 50}ms` }}
              onEdit={(item) => setModal({ type: "edit", item })} onDelete={(item) => setModal({ type: "delete", item })} />
          ))}
        </div>
      )}
      {reviews.data && <Pagination page={reviews.data.page} totalPages={reviews.data.total_pages} onChange={setPage} />}

      <ReviewFormModal open={modal?.type === "edit"} review={modal?.item} onClose={close} onSaved={() => { close(); refresh(); }} />
      <ConfirmDialog open={modal?.type === "delete"} title="Ištrinti apžvalgą?" onClose={close} onConfirm={deleteReview}
        message={`Apžvalga apie „${modal?.item?.series_title} · ${modal?.item?.episode_code}“ bus ištrinta negrįžtamai.`} />
    </>
  );
}
