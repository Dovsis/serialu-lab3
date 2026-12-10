import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";

/**
 * Maršrutų apsauga UI pusėje:
 *  - neprisijungęs -> nukreipiam į prisijungimą (po jo grįš atgal)
 *  - neturi rolės  -> rodom "Neturite teisių"
 * Tai tik patogumas: TIKRA apsauga yra backend'e (401/403), UI ją tik atspindi.
 */
export default function RequireAuth({ role }) {
  const { user, initializing } = useAuth();
  const location = useLocation();

  if (initializing) return <div className="page-loader"><span className="spinner" /></div>;
  if (!user) return <Navigate to="/prisijungti" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) {
    return (
      <div className="card empty-state">
        <ShieldAlert size={48} aria-hidden="true" />
        <h2>Neturite teisių</h2>
        <p>Šis puslapis skirtas tik administratoriams.</p>
        <Link to="/" className="btn btn--primary">Į pagrindinį</Link>
      </div>
    );
  }
  return <Outlet />;
}
