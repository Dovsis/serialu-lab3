import { Link } from "react-router-dom";
import { SearchX } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="card empty-state">
      <SearchX size={48} aria-hidden="true" />
      <h2>Puslapis nerastas</h2>
      <p>Tokio adreso nėra. Galbūt nuoroda pasenusi arba įvesta su klaida.</p>
      <Link to="/" className="btn btn--primary">Į pagrindinį</Link>
    </div>
  );
}
