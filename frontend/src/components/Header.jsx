import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Home, LogIn, LogOut, Menu, MessageSquareText, ShieldCheck, Tv, UserPlus, X } from "lucide-react";
import Logo from "./Logo.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";

const ROLE_LABELS = { admin: "Administratorius", moderator: "Moderatorius", user: "Naudotojas" };

export default function Header() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, initializing, isAdmin, logout } = useAuth();
  const toast = useToast();

  // Meniu punktai su SVG ikonomis (lucide-react) - priklauso nuo rolės
  const links = [
    { to: "/", label: "Pagrindinis", icon: Home, end: true },
    { to: "/serialai", label: "Serialai", icon: Tv },
    ...(user ? [{ to: "/profilis", label: "Mano apžvalgos", icon: MessageSquareText }] : []),
    ...(isAdmin ? [{ to: "/admin/naudotojai", label: "Naudotojai", icon: ShieldCheck }] : []),
  ];

  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function onLogout() {
    await logout();
    toast.info("Atsijungėte", "Iki pasimatymo!");
    navigate("/");
  }

  return (
    <header className="header">
      <div className="container header__inner">
        <Link to="/" className="logo" aria-label="Serialai: pagrindinis puslapis">
          <Logo />
          <span>Serialai</span>
        </Link>

        <button
          type="button"
          className="hamburger"
          aria-label={open ? "Uždaryti meniu" : "Atidaryti meniu"}
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>

        <nav id="main-nav" className={`nav ${open ? "nav--open" : ""}`} aria-label="Pagrindinis meniu">
          <ul className="nav__links">
            {links.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} className="nav__link">
                  <Icon size={18} aria-hidden="true" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>

          {/* Kol tikrinama sesija - nieko nerodom (kad nemirgėtų "Prisijungti") */}
          {!initializing && (
            <div className="nav__actions">
              {user ? (
                <>
                  <Link to="/profilis" className="user-chip" title="Mano profilis">
                    <span className="avatar" aria-hidden="true">{user.username[0].toUpperCase()}</span>
                    <span className="user-chip__text">
                      <span className="user-chip__name">{user.username}</span>
                      <span className="user-chip__role">{ROLE_LABELS[user.role]}</span>
                    </span>
                  </Link>
                  <button type="button" className="btn btn--ghost" onClick={onLogout}>
                    <LogOut size={16} aria-hidden="true" />
                    Atsijungti
                  </button>
                </>
              ) : (
                <>
                  <Link to="/prisijungti" className="btn btn--secondary">
                    <LogIn size={16} aria-hidden="true" />
                    Prisijungti
                  </Link>
                  <Link to="/registruotis" className="btn btn--primary">
                    <UserPlus size={16} aria-hidden="true" />
                    Registruotis
                  </Link>
                </>
              )}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
