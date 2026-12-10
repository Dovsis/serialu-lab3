import { Link } from "react-router-dom";
import { BookOpen, FileCode2, Home, Tv } from "lucide-react";
import Logo from "./Logo.jsx";

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <Link to="/" className="logo">
              <Logo size={26} />
              <span>Serialai</span>
            </Link>
            <p className="footer__text">
              Platforma serialams atrasti, jų epizodams įvertinti ir apžvalgoms aptarti su kitais žiūrovais.
            </p>
          </div>

          <div>
            <h2 className="footer__heading">Naršyti</h2>
            <ul className="footer__links">
              <li><Link to="/"><Home size={15} aria-hidden="true" />Pagrindinis</Link></li>
              <li><Link to="/serialai"><Tv size={15} aria-hidden="true" />Serialai</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="footer__heading">Projektas</h2>
            <ul className="footer__links">
              <li><a href="/docs" target="_blank" rel="noreferrer"><BookOpen size={15} aria-hidden="true" />API dokumentacija</a></li>
              <li><a href="/openapi.json" target="_blank" rel="noreferrer"><FileCode2 size={15} aria-hidden="true" />OpenAPI specifikacija</a></li>
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <span>© {year} Serialų apžvalgos</span>
          <span>React · FastAPI · PostgreSQL</span>
        </div>
      </div>
    </footer>
  );
}
