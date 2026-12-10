import { ChevronLeft, ChevronRight } from "lucide-react";

/** Puslapiavimas pagal API atsakymą (page, total_pages) */
export default function Pagination({ page, totalPages, onChange }) {
  if (!totalPages || totalPages <= 1) return null;

  // rodom: 1 … (page-1) page (page+1) … last
  const pages = [...new Set([1, page - 1, page, page + 1, totalPages])].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const items = [];
  pages.forEach((p, i) => {
    if (i > 0 && p - pages[i - 1] > 1) items.push(<span key={`gap-${p}`} className="pagination__info">…</span>);
    items.push(
      <button key={p} type="button" className="pagination__page" aria-current={p === page ? "page" : undefined} onClick={() => onChange(p)}>
        {p}
      </button>
    );
  });

  return (
    <nav className="pagination" aria-label="Puslapiai">
      <button type="button" className="pagination__page" onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Ankstesnis puslapis">
        <ChevronLeft size={18} />
      </button>
      {items}
      <button type="button" className="pagination__page" onClick={() => onChange(page + 1)} disabled={page >= totalPages} aria-label="Kitas puslapis">
        <ChevronRight size={18} />
      </button>
    </nav>
  );
}
