import { useEffect, useState } from "react";
import { Search, Trash2, Users } from "lucide-react";
import { useApi } from "../hooks/useApi.js";
import { api, qs } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import Pagination from "../components/Pagination.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { EmptyState, ErrorState, SkeletonList } from "../components/States.jsx";
import { ROLE_LABELS, formatDate, plural } from "../constants.js";

const ROLE_FILTERS = [["", "Visi"], ["user", "Naudotojai"], ["moderator", "Moderatoriai"], ["admin", "Administratoriai"]];

/** Naudotojų valdymas (tik admin): GET /api/users, PUT /api/users/:id/role, DELETE /api/users/:id */
export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [role, setRole] = useState("");
  const [search, setSearch] = useState("");
  const [username, setUsername] = useState("");
  const [deleting, setDeleting] = useState(null);
  const users = useApi(`/api/users${qs({ page, page_size: 10, role, username })}`);

  useEffect(() => {
    const t = setTimeout(() => { setUsername(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  async function changeRole(u, newRole) {
    try {
      await api.put(`/api/users/${u.id}/role`, { role: newRole });
      toast.success("Rolė pakeista", `${u.username}: ${ROLE_LABELS[newRole]}. Įsigalios naudotojui atnaujinus sesiją.`);
      users.reload();
    } catch (err) {
      toast.error("Nepavyko pakeisti rolės", err.message);
    }
  }

  async function deleteUser() {
    try {
      await api.del(`/api/users/${deleting.id}`);
      toast.success("Naudotojas ištrintas", deleting.username);
      users.reload();
    } catch (err) {
      toast.error("Nepavyko ištrinti", err.message);
    }
    setDeleting(null);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Naudotojai</h1>
          <p>{users.data ? plural(users.data.total_items, "naudotojas", "naudotojai", "naudotojų") : "Kraunama..."}</p>
        </div>
        <div className="input-icon" style={{ minWidth: 240 }}>
          <Search size={18} aria-hidden="true" />
          <input type="search" className="input" placeholder="Ieškoti pagal vardą" aria-label="Ieškoti pagal vardą" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="pills" role="group" aria-label="Rolė" style={{ marginBottom: "var(--space-4)" }}>
        {ROLE_FILTERS.map(([value, label]) => (
          <button key={value} type="button" className={`pill ${role === value ? "pill--active" : ""}`} aria-pressed={role === value}
            onClick={() => { setRole(value); setPage(1); }}>{label}</button>
        ))}
      </div>

      {users.error && <ErrorState error={users.error} onRetry={users.reload} />}
      {users.loading && !users.data && <SkeletonList rows={3} />}
      {users.data?.items.length === 0 && <EmptyState icon={Users} title="Naudotojų nerasta" />}
      {users.data?.items.length > 0 && (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr><th>ID</th><th>Vardas</th><th>El. paštas</th><th>Rolė</th><th>Apžvalgos</th><th>Registruotas</th><th><span className="sr-only">Veiksmai</span></th></tr>
            </thead>
            <tbody>
              {users.data.items.map((u) => {
                const self = u.id === me.id;
                return (
                  <tr key={u.id}>
                    <td>{u.id}</td>
                    <td><strong>{u.username}</strong>{self && " (jūs)"}</td>
                    <td>{u.email}</td>
                    <td>
                      <select className="select" value={u.role} disabled={self} aria-label={`${u.username} rolė`}
                        title={self ? "Savo rolės keisti negalima" : undefined} onChange={(e) => changeRole(u, e.target.value)}>
                        {Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </td>
                    <td>{u.review_count}</td>
                    <td>{formatDate(u.created_at)}</td>
                    <td>
                      <button type="button" className="btn btn--ghost btn--icon" disabled={self} aria-label={`Ištrinti ${u.username}`}
                        title={self ? "Savo paskyros ištrinti negalima" : "Ištrinti"} onClick={() => setDeleting(u)}>
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {users.data && <Pagination page={users.data.page} totalPages={users.data.total_pages} onChange={setPage} />}

      <ConfirmDialog open={!!deleting} title="Ištrinti naudotoją?" onClose={() => setDeleting(null)} onConfirm={deleteUser}
        message={`Naudotojas „${deleting?.username}“ bus ištrintas kartu su visomis jo apžvalgomis (${deleting?.review_count}).`} />
    </>
  );
}
