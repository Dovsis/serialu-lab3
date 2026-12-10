import { Link } from "react-router-dom";
import { Construction } from "lucide-react";

// LAIKINAS puslapis - kiekvienas bus realizuotas L3-5 žingsnyje
export default function Placeholder({ title }) {
  return (
    <div className="card empty-state">
      <Construction size={48} aria-hidden="true" />
      <h2>{title}</h2>
      <p>Šis puslapis bus sukurtas kitame žingsnyje.</p>
      <Link to="/" className="btn btn--primary">Į pagrindinį</Link>
    </div>
  );
}
